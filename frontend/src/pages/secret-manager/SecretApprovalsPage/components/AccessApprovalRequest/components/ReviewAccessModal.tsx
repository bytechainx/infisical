import { Fragment, useCallback, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  BanIcon,
  CheckIcon,
  FilterIcon,
  FolderTreeIcon,
  HourglassIcon,
  InfoIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  TimerIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon
} from "lucide-react";
import ms from "ms";
import picomatch from "picomatch";
import { twMerge } from "tailwind-merge";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  Checkbox,
  CopyButton,
  Detail,
  DetailLabel,
  DetailValue,
  Field,
  FieldLabel,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProjectIcon,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useUser
} from "@app/context";
import {
  PermissionConditionOperators,
  ProjectPermissionApprovalRequestActions
} from "@app/context/ProjectPermissionContext/types";
import { usePopUp } from "@app/hooks";
import {
  useCancelAccessRequest,
  useListWorkspaceGroups,
  useRetryDelegatedApprovalDispatch,
  useReviewAccessRequest,
  useRevokeAccessRequest
} from "@app/hooks/api";
import { useIsDelegatedDispatchRetrying } from "@app/hooks/api/accessApproval/retrying-delegated-dispatch";
import {
  Approver,
  ApproverType,
  TAccessApprovalPolicy,
  TAccessApprovalRequest
} from "@app/hooks/api/accessApproval/types";
import {
  DelegatedApprovalRequestStatus,
  useDelegatedApprovalOptions
} from "@app/hooks/api/delegatedApprovals";
import { EnforcementLevel } from "@app/hooks/api/policies/enums";
import { ApprovalStatus, TWorkspaceUser } from "@app/hooks/api/types";
import { groupBy } from "@app/lib/fn/array";
import {
  canModifyByGrantConditions,
  getMemberAssignPrivilegesConditions
} from "@app/lib/fn/permission";
import {
  getActionLabelsForSubject,
  PROJECT_PERMISSION_OBJECT
} from "@app/pages/project/RoleDetailsBySlugPage/components/ProjectRoleModifySection.utils";

import {
  ENTIRE_SCOPE_PATH,
  getAccessDurationLabel,
  getRequestedSecretPath
} from "../AccessApprovalRequest.utils";
import { AccessRequestScope } from "./AccessRequestScope";

// The four basic CRUD actions render with clean labels rather than the role editor's
// granular secret labels (e.g. "read" maps to "Read (legacy)" there), so existing
// secret requests keep reading naturally.
const ACTION_LABEL_OVERRIDES: Record<string, string> = {
  read: "Read",
  create: "Create",
  edit: "Edit",
  delete: "Delete"
};

const humanizeSlug = (slug: string) =>
  slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const getSubjectLabel = (subject: string) => {
  if (subject === "all") return "All Resources";
  return PROJECT_PERMISSION_OBJECT[subject as ProjectPermissionSub]?.title ?? humanizeSlug(subject);
};

const getActionLabel = (subject: string, action: string) => {
  if (ACTION_LABEL_OVERRIDES[action]) return ACTION_LABEL_OVERRIDES[action];
  return getActionLabelsForSubject(subject as ProjectPermissionSub)[action] ?? humanizeSlug(action);
};

const CONDITION_FIELD_LABELS: Record<string, string> = {
  environment: "Environment",
  secretPath: "Secret Path",
  secretName: "Secret Name",
  secretTags: "Secret Tags",
  identityId: "Identity",
  metadata: "Metadata"
};

const CONDITION_OPERATOR_LABELS: Record<string, string> = {
  [PermissionConditionOperators.$EQ]: "is",
  [PermissionConditionOperators.$NEQ]: "is not",
  [PermissionConditionOperators.$IN]: "is any of",
  [PermissionConditionOperators.$ALL]: "includes all of",
  [PermissionConditionOperators.$GLOB]: "matches",
  [PermissionConditionOperators.$REGEX]: "matches regex",
  [PermissionConditionOperators.$ELEMENTMATCH]: "has element matching"
};

type FormattedCondition = { field: string; operator: string; value: string };

const formatConditionValue = (value: unknown) =>
  Array.isArray(value) ? value.join(", ") : String(value);

// Flatten a CASL conditions object into readable "field operator value" rows. A plain
// value is treated as equality; an operator object ({ $glob, $in, ... }) expands per operator.
const formatConditions = (conditions: Record<string, unknown>): FormattedCondition[] =>
  Object.entries(conditions).flatMap(([field, raw]) => {
    const fieldLabel = CONDITION_FIELD_LABELS[field] ?? humanizeSlug(field);

    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      return [{ field: fieldLabel, operator: "is", value: formatConditionValue(raw) }];
    }

    return Object.entries(raw as Record<string, unknown>).map(([operator, value]) => ({
      field: fieldLabel,
      operator: CONDITION_OPERATOR_LABELS[operator] ?? operator,
      value: formatConditionValue(value)
    }));
  });

const DELEGATED_STATUS_MESSAGES: Record<
  DelegatedApprovalRequestStatus,
  (delegatedApprovalName: string) => string
> = {
  [DelegatedApprovalRequestStatus.PendingDispatch]: (name) => `Sending this request to ${name}.`,
  [DelegatedApprovalRequestStatus.WaitingApproval]: (name) => `Awaiting review in ${name}.`,
  [DelegatedApprovalRequestStatus.FailedDispatch]: (name) => `This request did not reach ${name}.`,
  [DelegatedApprovalRequestStatus.Approved]: (name) => `Approved in ${name}.`,
  [DelegatedApprovalRequestStatus.Rejected]: (name) => `Rejected in ${name}.`,
  [DelegatedApprovalRequestStatus.Failed]: (name) =>
    `This request could not be completed in ${name}.`
};

const getRetryingDelegatedStatusMessage = (name: string) => `Retrying the submission to ${name}.`;

export const ReviewAccessRequestModal = ({
  isOpen,
  onOpenChange,
  request,
  projectSlug,
  canBypass,
  policies = [],
  members = []
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  request: TAccessApprovalRequest & {
    user: { firstName?: string | null; lastName?: string | null; email?: string | null } | null;
    isRequestedByCurrentUser: boolean;
    isSelfApproveAllowed: boolean;
    isApprover: boolean;
  };
  projectSlug: string;
  canBypass: boolean;
  policies: TAccessApprovalPolicy[];
  members: TWorkspaceUser[];
}) => {
  const [isLoading, setIsLoading] = useState<"approved" | "rejected" | "revoked" | null>(null);
  const [bypassApproval, setBypassApproval] = useState(false);

  const [bypassReason, setBypassReason] = useState("");
  const [revokeConfirmText, setRevokeConfirmText] = useState("");
  const { currentProject } = useProject();
  const { data: groupMemberships = [] } = useListWorkspaceGroups(currentProject?.id || "");
  const { user } = useUser();
  const { permission } = useProjectPermission();

  const { popUp, handlePopUpToggle, handlePopUpOpen } = usePopUp(["revokeConfirm"] as const);

  const isSoftEnforcement = request.policy.enforcementLevel === EnforcementLevel.Soft;

  const isDelegatedRequest = Boolean(request.delegatedApproval);
  const { data: delegatedApprovalOptions } = useDelegatedApprovalOptions({
    enabled: isDelegatedRequest
  });
  const delegatedApprovalName =
    delegatedApprovalOptions?.find(
      (option) => option.type === request.policy.delegatedApproval?.type
    )?.name ?? "the external approval system";
  const isRetryingDelegatedDispatch = useIsDelegatedDispatchRetrying(request.id);
  let delegatedStatusMessage: ((delegatedApprovalName: string) => string) | undefined;
  if (isRetryingDelegatedDispatch) {
    delegatedStatusMessage = getRetryingDelegatedStatusMessage;
  } else if (request.delegatedApproval) {
    delegatedStatusMessage = DELEGATED_STATUS_MESSAGES[request.delegatedApproval.status];
  }

  const assignPrivilegesConditions = useMemo(
    () => getMemberAssignPrivilegesConditions(permission),
    [permission]
  );

  const canRevokeAccess = useMemo(() => {
    if (request.isApprover) return true;

    const hasBasePermission = permission.can(
      ProjectPermissionMemberActions.AssignAdditionalPrivileges,
      ProjectPermissionSub.Member
    );
    if (!hasBasePermission) return false;

    const targetEmail = request.user?.email;
    if (!targetEmail) return false;

    return canModifyByGrantConditions({
      targetValue: targetEmail,
      allowed: assignPrivilegesConditions?.emails,
      forbidden: assignPrivilegesConditions?.forbiddenEmails,
      isMatch: (value, pattern) => picomatch.isMatch(value, pattern, { nocase: true })
    });
  }, [permission, assignPrivilegesConditions, request.user?.email, request.isApprover]);

  const accessDetails = {
    env:
      currentProject?.environments.find((env) => env.slug === request.environmentName)?.name ??
      request.environmentName,
    // secret path will be inside $glob operator
    secretPath: getRequestedSecretPath(request),
    temporaryAccess: {
      isTemporary: request.isTemporary,
      temporaryRange: request.temporaryRange
    }
  };

  // Collapse the details grid to a single column when the environment name or policy
  // is long enough that side-by-side columns would feel cramped.
  const DETAILS_COLLAPSE_THRESHOLD = 30;
  const shouldCollapseDetails =
    (accessDetails.env?.length ?? 0) > DETAILS_COLLAPSE_THRESHOLD ||
    request.policy.name.length + (request.policy.secretPath?.length ?? 0) >
      DETAILS_COLLAPSE_THRESHOLD;
  const isEntireScope = accessDetails.secretPath === ENTIRE_SCOPE_PATH;

  const permissionGroups = useMemo(() => {
    // Group rules by subject + effect (allow/deny) + conditions: rules that differ only in
    // action collapse into one row, while a different scope or effect stays on its own row.
    // Every rule is surfaced (including deny rules and unknown subjects) so nothing a request
    // carries can be hidden from the reviewer.
    const groups = new Map<
      string,
      {
        key: string;
        subject: string;
        inverted: boolean;
        conditions?: Record<string, unknown>;
        actions: Set<string>;
      }
    >();

    (request.permissions ?? []).forEach((rule) => {
      const subjects = Array.isArray(rule.subject) ? rule.subject : [rule.subject];
      const actions = Array.isArray(rule.action) ? rule.action : [rule.action];
      const inverted = Boolean(rule.inverted);
      const conditions =
        rule.conditions && Object.keys(rule.conditions).length ? rule.conditions : undefined;
      const conditionKey = conditions ? JSON.stringify(conditions) : "";

      subjects.forEach((rawSubject) => {
        const subject = rawSubject || "all";
        const key = `${subject}::${inverted ? "deny" : "allow"}::${conditionKey}`;
        let group = groups.get(key);
        if (!group) {
          group = { key, subject, inverted, conditions, actions: new Set<string>() };
          groups.set(key, group);
        }
        actions.forEach((action) => action && group.actions.add(action));
      });
    });

    return Array.from(groups.values()).map((group) => ({
      key: group.key,
      label: getSubjectLabel(group.subject),
      inverted: group.inverted,
      actions: Array.from(group.actions).map((action) => ({
        value: action,
        label: getActionLabel(group.subject, action)
      })),
      conditions: group.conditions ? formatConditions(group.conditions) : []
    }));
  }, [request.permissions]);

  const reviewAccessRequest = useReviewAccessRequest();
  const revokeAccessRequest = useRevokeAccessRequest();
  const retryDelegatedApprovalDispatch = useRetryDelegatedApprovalDispatch();
  const cancelAccessRequest = useCancelAccessRequest();

  const handleRetryDispatch = useCallback(async () => {
    try {
      await retryDelegatedApprovalDispatch.mutateAsync({ requestId: request.id, projectSlug });
    } catch {
      return;
    }
    createNotification({
      text: `已再次向 ${delegatedApprovalName} 发送请求`,
      type: "success"
    });
    onOpenChange(false);
  }, [
    retryDelegatedApprovalDispatch,
    request.id,
    projectSlug,
    delegatedApprovalName,
    onOpenChange
  ]);

  const handleCancelRequest = useCallback(async () => {
    try {
      await cancelAccessRequest.mutateAsync({ requestId: request.id, projectSlug });
    } catch {
      return;
    }
    createNotification({
      text: "请求已取消",
      type: "success"
    });
    onOpenChange(false);
  }, [cancelAccessRequest, request.id, projectSlug, onOpenChange]);

  const handleReview = useCallback(
    async (status: "approved" | "rejected") => {
      if (bypassApproval && bypassReason.length < 10) {
        createNotification({
          title: "绕过审批失败",
          text: "原因长度必须不少于 10 个字符",
          type: "error"
        });
        return;
      }

      setIsLoading(status);
      try {
        await reviewAccessRequest.mutateAsync({
          requestId: request.id,
          status,
          projectSlug,
          bypassReason: bypassApproval ? bypassReason : undefined
        });

        createNotification({
          title: `请求 ${status}`,
          text: `该请求已 ${status}`,
          type: status === "approved" ? "success" : "info"
        });
      } catch {
        setIsLoading(null);
        return;
      }

      setIsLoading(null);
      onOpenChange(false);
    },
    [bypassApproval, bypassReason, reviewAccessRequest, request, onOpenChange]
  );

  const handleRevoke = useCallback(async () => {
    setIsLoading("revoked");
    try {
      await revokeAccessRequest.mutateAsync({
        requestId: request.id,
        projectSlug
      });
      createNotification({
        title: "访问权限已撤销",
        text: "访问权限已成功吊销",
        type: "success"
      });
    } catch {
      setIsLoading(null);
      return;
    }
    setIsLoading(null);
    onOpenChange(false);
  }, [revokeAccessRequest, request, projectSlug, onOpenChange]);

  const approverSequence = useMemo(() => {
    const policy = policies.find((el) => el.id === request.policy.id);
    const reviewesGroupById = groupBy(request.reviewers, (i) => i.userId);
    const membersGroupById = groupBy(members, (i) => i.user.id);
    const projectGroupsGroupById = groupBy(groupMemberships, (i) => i.group.id);
    const approversBySequence = policy?.approvers?.reduce(
      (acc, curr) => {
        if (acc.length && acc[acc.length - 1].sequence === curr.sequence) {
          acc[acc.length - 1][curr.type]?.push(curr);

          return acc;
        }

        const approvals = curr.approvalsRequired || policy.approvals;
        const sequence = curr.sequence || 1;

        acc.push(
          curr.type === ApproverType.User
            ? { user: [curr], group: [], sequence, approvals }
            : { group: [curr], user: [], sequence, approvals }
        );

        return acc;
      },
      [] as {
        user: Approver[];
        group: Approver[];
        sequence?: number;
        approvals?: number;
      }[]
    );

    const approvers = approversBySequence?.map((approverChain) => {
      const reviewers = request.policy.approvers
        .filter((el) => (el.sequence || 1) === approverChain.sequence)
        .map((el) => ({
          ...el,
          status: reviewesGroupById?.[el.userId]?.[0]?.status
        }));
      const hasApproved =
        reviewers.filter((el) => el.status === "approved").length >=
        (approverChain?.approvals || 1);

      const hasRejected = reviewers.filter((el) => el.status === ApprovalStatus.REJECTED).length;
      return { ...approverChain, reviewers, hasApproved, hasRejected };
    });
    const currentSequenceApprover = approvers?.find((el) => !el.hasApproved);
    const currentSequence =
      currentSequenceApprover?.sequence ?? (approvers?.[approvers.length - 1]?.sequence ?? 1) + 1;
    const isMyReviewInThisSequence = currentSequenceApprover?.reviewers.find(
      (i) => i.userId === user.id
    );

    return {
      approvers,
      membersGroupById,
      projectGroupsGroupById,
      currentSequence,
      isMyReviewInThisSequence
    };
  }, [request, policies, members, groupMemberships, user]);

  const hasRejected = request.status === ApprovalStatus.REJECTED;
  const hasApproved = request.status === ApprovalStatus.APPROVED;
  const hasRevoked = request.status === ApprovalStatus.REVOKED;
  const hasExpired =
    !hasApproved &&
    !hasRejected &&
    !hasRevoked &&
    request.expiresAt &&
    new Date(request.expiresAt) < new Date();
  const hasAccessExpired =
    request.privilege &&
    request.isApproved &&
    new Date() > new Date(request.privilege.temporaryAccessEndTime || ("" as string));
  const isReviewedByMe = request.reviewers.find((i) => i.userId === user.id);
  const isDelegatedOpen =
    isDelegatedRequest && request.status === ApprovalStatus.PENDING && !request.policy.deletedAt;
  const isDelegatedPending = isDelegatedOpen && !hasExpired;

  const canRetryDispatch =
    !isRetryingDelegatedDispatch &&
    isDelegatedPending &&
    request.delegatedApproval?.status === DelegatedApprovalRequestStatus.FailedDispatch &&
    (request.isRequestedByCurrentUser ||
      permission.can(
        ProjectPermissionApprovalRequestActions.Read,
        ProjectPermissionSub.ApprovalRequests
      ));

  const canCancelDelegatedRequest =
    isDelegatedOpen &&
    (request.isRequestedByCurrentUser ||
      permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.SecretApproval));

  const shouldBlockRequestActions =
    isDelegatedRequest ||
    hasRejected ||
    hasApproved ||
    hasRevoked ||
    hasExpired ||
    isReviewedByMe ||
    (!approverSequence?.isMyReviewInThisSequence && !canBypass);

  const renderCompletedMessages = () => {
    if (hasExpired) return "This request has expired.";
    if (hasRejected) return "This request has been rejected.";
    if (hasRevoked) {
      const revokedByEmail = request.revokedByUser?.email;
      return `This access has been revoked${revokedByEmail ? ` by ${revokedByEmail}` : ""}.`;
    }
    if (hasAccessExpired) return "This request's access has expired.";
    if (hasApproved && request.bypassReason) return "This request was approved via bypass.";
    if (hasApproved) return "This request has been approved.";
    if (isReviewedByMe) return "You have reviewed this request.";
    return "You are not the reviewer in this step.";
  };

  const renderCompletedDescription = () => {
    if (hasExpired && request.expiresAt)
      return `Expired on ${format(new Date(request.expiresAt), "MMM d, yyyy h:mm aa")}`;
    if (hasRejected)
      return `Rejected on ${format(new Date(request.updatedAt), "MMM d, yyyy h:mm aa")}`;
    if (hasRevoked) {
      const timestamps = [
        request.approvedAt &&
          `Approved on ${format(new Date(request.approvedAt), "MMM d, yyyy h:mm aa")}`,
        request.revokedAt &&
          `Revoked on ${format(new Date(request.revokedAt), "MMM d, yyyy h:mm aa")}`
      ].filter(Boolean);
      return timestamps.length ? timestamps.join(" · ") : null;
    }
    if (hasAccessExpired) {
      const approvedAt = format(
        new Date(request.approvedAt || request.updatedAt),
        "MMM d, yyyy h:mm aa"
      );
      const endTime = request.privilege?.temporaryAccessEndTime;
      const expiredAt = endTime ? format(new Date(endTime), "MMM d, yyyy h:mm aa") : null;
      return expiredAt
        ? `Approved on ${approvedAt} · Expired on ${expiredAt}`
        : `Approved on ${approvedAt}`;
    }
    if (hasApproved) {
      const approvedAt = format(
        new Date(request.approvedAt || request.updatedAt),
        "MMM d, yyyy h:mm aa"
      );
      return `Approved on ${approvedAt}`;
    }
    return null;
  };

  const getBannerVariant = () => {
    if (hasRejected || hasRevoked || hasExpired || hasAccessExpired) return "danger";
    if (hasApproved) return request.bypassReason ? "warning" : "success";
    return "info";
  };
  const completedMessageVariant = getBannerVariant();
  const completedDescription = renderCompletedDescription();

  const renderBannerIcon = () => {
    if (hasExpired || hasAccessExpired) return <TimerIcon />;
    if (hasApproved && request.bypassReason) return <ShieldAlertIcon />;
    if (completedMessageVariant === "danger") return <TriangleAlertIcon />;
    if (completedMessageVariant === "success") return <CheckIcon />;
    return <InfoIcon />;
  };

  // users can always reject (cancel) their own request; approvers can reject others'
  // requests regardless of the self-approval setting (that only governs your own request)
  const isRejectionDisabled = request.isRequestedByCurrentUser
    ? false
    : !request.isApprover && !bypassApproval;

  const requesterFullName = [request.user?.firstName, request.user?.lastName]
    .filter(Boolean)
    .join(" ");
  const requesterDisplay =
    requesterFullName && request.user?.email
      ? `${requesterFullName} (${request.user.email})`
      : null;

  // The status banner moved to the top of the sheet, so the footer only renders when there
  // are actions to take: Approve/Reject when unblocked, Cancel on a pending delegated request,
  // or Revoke on an approved request.
  const showFooter =
    !shouldBlockRequestActions || canCancelDelegatedRequest || (hasApproved && canRevokeAccess);

  type ApproverChain = NonNullable<typeof approverSequence.approvers>[number];

  const approvers = approverSequence?.approvers ?? [];

  const getStatusBadge = (approver: ApproverChain) => {
    if (approver.hasRejected)
      return (
        <Badge variant="danger">
          <BanIcon />
          已拒绝
        </Badge>
      );
    if (approver.hasApproved)
      return (
        <Badge variant="success">
          <CheckIcon />
          已批准
        </Badge>
      );
    if (approverSequence?.currentSequence === approver.sequence && !hasExpired)
      return (
        <Badge variant="warning">
          <HourglassIcon />
          待处理
        </Badge>
      );
    return null;
  };

  const getReviewerStatusBadge = (status?: ApprovalStatus) => {
    if (status === ApprovalStatus.APPROVED)
      return (
        <Badge variant="success">
          <CheckIcon />
          已批准
        </Badge>
      );
    if (status === ApprovalStatus.REJECTED)
      return (
        <Badge variant="danger">
          <BanIcon />
          已拒绝
        </Badge>
      );
    return (
      <Badge variant="warning">
        <HourglassIcon />
        待处理
      </Badge>
    );
  };

  const renderReviewerProgress = (approver: ApproverChain, badge: React.ReactNode) => {
    if (!badge) return null;

    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`查看审批步骤 ${approver.sequence ?? 1} 的审核进度`}
          >
            {badge}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="max-h-64 thin-scrollbar w-72 overflow-y-auto px-3 py-2.5"
          aria-label={`审批步骤 ${approver.sequence ?? 1} 的审核进度`}
        >
          <div className="mb-2 text-sm font-medium text-foreground">审核人进度</div>
          <ul className="flex flex-col divide-y divide-border">
            {approver.reviewers.map((reviewer, index) => {
              const reviewerName =
                reviewer.userId === user.id
                  ? "You"
                  : reviewer.username || reviewer.email || reviewer.userId || "Unknown reviewer";

              return (
                <li
                  key={reviewer.userId ?? `reviewer-${index + 1}`}
                  className={twMerge(
                    "flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0",
                    !reviewer.isOrgMembershipActive && "opacity-50"
                  )}
                >
                  <span className="min-w-0 truncate text-foreground">{reviewerName}</span>
                  {getReviewerStatusBadge(reviewer.status as ApprovalStatus | undefined)}
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>
    );
  };

  const canReadMembers = permission.can(
    ProjectPermissionMemberActions.Read,
    ProjectPermissionSub.Member
  );

  const renderApproverMembers = (approver: ApproverChain) => {
    const users = [...approver.user].sort(
      (first, second) => Number(second.id === user.id) - Number(first.id === user.id)
    );

    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {users.map((el) => {
          if (el.id === user.id) {
            return (
              <span className="flex items-center gap-1.5 font-medium text-warning" key={el.id}>
                <UserIcon className="size-3.5 shrink-0" />
                您
              </span>
            );
          }

          const member = approverSequence?.membersGroupById?.[el.id]?.[0];

          if (!member) {
            const policyApprover = request.policy.approvers.find((a) => a.userId === el.id);
            const approverName = policyApprover?.email || policyApprover?.username || el.id;

            // We can only assert an approver was removed when we can read project members.
            // A viewer without member:read (e.g. a NoAccess requester viewing their own
            // request) gets an empty members list, so absence here means "not visible to me",
            // not "removed". Fall back to the identity carried on the request and surface only
            // org-level status, which the request payload does include.
            if (!canReadMembers) {
              if (policyApprover && !policyApprover.isOrgMembershipActive) {
                return (
                  <span className="flex items-center gap-1.5 opacity-40" key={el.id}>
                    <UserIcon className="size-3.5 shrink-0 text-muted" />
                    {approverName}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge variant="neutral">
                          <BanIcon />
                          未启用
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        该用户已被停用，不再拥有有效的组织成员身份。
                      </TooltipContent>
                    </Tooltip>
                  </span>
                );
              }

              return (
                <span className="flex items-center gap-1.5" key={el.id}>
                  <UserIcon className="size-3.5 shrink-0 text-muted" />
                  {approverName}
                </span>
              );
            }

            return (
              <span className="flex items-center gap-1.5 opacity-40" key={el.id}>
                <UserIcon className="size-3.5 shrink-0 text-muted" />
                {approverName}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="neutral">
                      <BanIcon />
                      已移除
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>此用户已从项目中移除。</TooltipContent>
                </Tooltip>
              </span>
            );
          }

          return member.user.isOrgMembershipActive ? (
            <span className="flex items-center gap-1.5" key={member.user.id}>
              <UserIcon className="size-3.5 shrink-0 text-muted" />
              {member.user.username}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 opacity-40" key={member.user.id}>
              <UserIcon className="size-3.5 shrink-0 text-muted" />
              {member.user.username}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="neutral">
                    <BanIcon />
                    未启用
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  该用户已被停用，不再拥有有效的组织成员身份。
                </TooltipContent>
              </Tooltip>
            </span>
          );
        })}
        {approver.group.map((el) => (
          <span className="flex items-center gap-1.5" key={el.id}>
            <UsersIcon className="size-3.5 shrink-0 text-muted" />
            {approverSequence?.projectGroupsGroupById?.[el.id]?.[0]?.group?.name ?? el.id}
          </span>
        ))}
      </div>
    );
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent
          className="flex h-full flex-col gap-y-0 overflow-hidden sm:max-w-2xl"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <SheetHeader className="border-b">
            <SheetTitle>审核请求</SheetTitle>
            <SheetDescription>
              {isDelegatedRequest
                ? "查看此访问请求的详情。"
                : "审核请求并批准或拒绝访问。"}
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
            {shouldBlockRequestActions && !isDelegatedPending && (
              <Alert variant={completedMessageVariant}>
                {renderBannerIcon()}
                <AlertTitle>{renderCompletedMessages()}</AlertTitle>
                {completedDescription && (
                  <AlertDescription>{completedDescription}</AlertDescription>
                )}
                {hasApproved && request.bypassReason && (
                  <AlertDescription className="mt-2 break-words">
                    <span className="font-medium text-warning">原因：</span> {request.bypassReason}
                  </AlertDescription>
                )}
              </Alert>
            )}
            <div className="flex flex-col gap-3 rounded-lg bg-container p-3 text-foreground">
              <div className="flex items-start gap-2 text-sm text-accent">
                <ProjectIcon className="mt-0.5 size-4 shrink-0 text-project" />
                <p>
                  {requesterDisplay ? (
                    <span className="font-medium text-foreground">{requesterDisplay}</span>
                  ) : (
                    "用户"
                  )}{" "}
                  请求访问以下资源：
                </p>
              </div>
              <div
                className={twMerge(
                  "flex gap-x-8 gap-y-4",
                  shouldCollapseDetails ? "flex-col" : "flex-wrap"
                )}
              >
                <Detail className={shouldCollapseDetails ? undefined : "min-w-36 flex-[1_1_0]"}>
                  <DetailLabel>环境</DetailLabel>
                  <DetailValue className="break-words">{accessDetails.env}</DetailValue>
                </Detail>
                <Detail className={shouldCollapseDetails ? undefined : "min-w-36 flex-[1_1_0]"}>
                  <DetailLabel>策略</DetailLabel>
                  <DetailValue className="break-words">
                    {request.policy.name}{" "}
                    <code className="font-mono text-xs text-muted">
                      {request.policy.secretPath}
                    </code>
                  </DetailValue>
                </Detail>
                <Detail className={shouldCollapseDetails ? undefined : "min-w-36 flex-[1_1_0]"}>
                  <DetailLabel>访问时长</DetailLabel>
                  <DetailValue>
                    <div className="flex min-w-0 items-center gap-1">
                      {getAccessDurationLabel(
                        accessDetails.temporaryAccess.isTemporary,
                        accessDetails.temporaryAccess.temporaryRange
                      )}
                    </div>
                  </DetailValue>
                </Detail>
                {request.note && (
                  <Detail className="w-full flex-none">
                    <DetailLabel>理由</DetailLabel>
                    <DetailValue>{request.note}</DetailValue>
                  </Detail>
                )}
                {request.expiresAt &&
                  request.status === ApprovalStatus.PENDING &&
                  new Date(request.expiresAt) > new Date() && (
                    <Detail className={shouldCollapseDetails ? undefined : "min-w-36 flex-[1_1_0]"}>
                      <DetailLabel>请求过期时间</DetailLabel>
                      <DetailValue>
                        <span>
                          在{" "}
                          {ms(new Date(request.expiresAt).getTime() - Date.now(), {
                            long: true
                          })}
                        </span>
                      </DetailValue>
                    </Detail>
                  )}
              </div>
            </div>

            <section className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-normal text-foreground">请求的范围</h3>
                {isEntireScope && (
                  <Badge variant="warning">
                    <TriangleAlertIcon />
                    整个范围
                  </Badge>
                )}
              </div>
              {isEntireScope && (
                <Alert variant="warning">
                  <FolderTreeIcon />
                  <AlertDescription>
                    <code className="font-mono">{ENTIRE_SCOPE_PATH}</code> 授予以下位置的所有文件夹：{" "}
                    {accessDetails.env}，包括之后创建的文件夹。
                  </AlertDescription>
                </Alert>
              )}
              <AccessRequestScope
                secretPath={accessDetails.secretPath}
                environment={request.environmentName}
              />
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-normal text-foreground">请求的权限</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>资源</TableHead>
                    <TableHead>权限</TableHead>
                    <TableHead>条件</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permissionGroups.length ? (
                    permissionGroups.map((group) => (
                      <TableRow key={group.key}>
                        <TableCell className="py-2 align-middle font-medium text-foreground">
                          <div className="flex items-center gap-2">
                            {group.label}
                            {group.inverted && (
                              <Badge variant="danger">
                                <BanIcon />
                                拒绝
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-2 align-middle whitespace-normal">
                          <div className="flex flex-wrap gap-1.5">
                            {group.actions.map((action) => (
                              <Badge key={action.value} variant="neutral">
                                {action.label}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="py-2 align-middle">
                          {group.conditions.length ? (
                            <HoverCard openDelay={100} closeDelay={100}>
                              <HoverCardTrigger asChild>
                                <button
                                  type="button"
                                  className="flex items-center gap-1 text-xs text-accent transition-colors hover:text-foreground"
                                >
                                  <FilterIcon className="size-3.5 shrink-0" />
                                  {group.conditions.length}{" "}
                                  {group.conditions.length === 1 ? "条件" : "条件"}
                                </button>
                              </HoverCardTrigger>
                              <HoverCardContent align="end" className="w-auto max-w-xs">
                                <div className="mb-1.5 text-xs font-medium text-foreground">
                                  条件
                                </div>
                                <div className="flex flex-col gap-1">
                                  {group.conditions.map((condition, idx) => (
                                    <div
                                      key={`${group.key}-condition-${idx + 1}`}
                                      className="text-xs text-foreground"
                                    >
                                      <span className="text-muted">{condition.field}</span>{" "}
                                      {condition.operator}{" "}
                                      <span className="font-medium text-foreground">
                                        {condition.value}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </HoverCardContent>
                            </HoverCard>
                          ) : (
                            <span className="text-xs text-muted">无</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="text-muted">
                        未指定权限
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </section>

            {isDelegatedRequest ? (
              <>
                {isDelegatedPending && (
                  <section className="flex flex-col gap-3">
                    <h3 className="text-sm font-normal text-foreground">审批</h3>
                    <Alert variant="info">
                      <InfoIcon />
                      <AlertTitle>此请求将在以下位置进行审批： {delegatedApprovalName}.</AlertTitle>
                      <AlertDescription>
                        此处无法审批。Infisical 将在{" "}
                        {delegatedApprovalName} 批准。
                      </AlertDescription>
                    </Alert>
                  </section>
                )}
                {delegatedStatusMessage && (
                  <section className="flex flex-col gap-3">
                    <h3 className="text-sm font-normal text-foreground">状态</h3>
                    <Item variant="outline">
                      <ItemContent>
                        <span className="text-sm text-foreground">
                          {delegatedStatusMessage(delegatedApprovalName)}
                        </span>
                        {request.delegatedApproval?.provider?.recordNumber && (
                          <span className="flex items-center gap-1 text-xs text-muted">
                            {delegatedApprovalName} 请求{" "}
                            <span className="font-mono text-foreground">
                              {request.delegatedApproval.provider.recordNumber}
                            </span>
                            <CopyButton
                              value={request.delegatedApproval.provider.recordNumber}
                              ariaLabel={`Copy ${delegatedApprovalName} request number`}
                              variant="ghost-muted"
                              size="xs"
                            />
                          </span>
                        )}
                        {!isRetryingDelegatedDispatch &&
                          request.delegatedApproval?.statusReason && (
                            <span className="text-xs break-words text-muted">
                              {request.delegatedApproval.statusReason}
                            </span>
                          )}
                      </ItemContent>
                      <ItemActions>
                        <span className="text-xs whitespace-nowrap text-muted">
                          已请求 {format(new Date(request.createdAt), "MMM d, yyyy h:mm aa")}
                        </span>
                        {canRetryDispatch && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isPending={retryDelegatedApprovalDispatch.isPending}
                            onClick={handleRetryDispatch}
                          >
                            <RefreshCwIcon />
                            重试
                          </Button>
                        )}
                      </ItemActions>
                    </Item>
                  </section>
                )}
              </>
            ) : (
              <section className="flex flex-col gap-3">
                <h3 className="text-sm font-normal text-foreground">审批人</h3>
                {approvers.length === 1 ? (
                  <ItemGroup className="gap-0 rounded-lg border border-border bg-container">
                    <Item className="flex-nowrap items-start rounded-none border-0">
                      <ItemContent className="min-w-0 gap-1.5">
                        {renderApproverMembers(approvers[0])}
                      </ItemContent>
                      <ItemActions className="shrink-0">
                        {renderReviewerProgress(approvers[0], getStatusBadge(approvers[0]))}
                        <span className="text-xs whitespace-nowrap text-muted">
                          {approvers[0].approvals ?? 1} 审批
                          {(approvers[0].approvals ?? 1) === 1 ? "" : "s"} 必填
                        </span>
                      </ItemActions>
                    </Item>
                  </ItemGroup>
                ) : (
                  <ItemGroup className="gap-0 rounded-lg border border-border bg-container">
                    {approvers.map((approver, index) => {
                      const isInactive =
                        approverSequence?.currentSequence < (approver.sequence ?? approvers.length);
                      const badge = getStatusBadge(approver);

                      return (
                        <Fragment key={`approval-list-${index + 1}`}>
                          {index > 0 && <ItemSeparator className="m-0" />}
                          <Item
                            className={twMerge(
                              "flex-nowrap items-start rounded-none border-0",
                              isInactive && "opacity-50"
                            )}
                          >
                            <ItemMedia>
                              <Badge variant="neutral">步骤 {index + 1}</Badge>
                            </ItemMedia>
                            <ItemContent className="min-w-0 gap-1.5">
                              {renderApproverMembers(approver)}
                            </ItemContent>
                            <ItemActions className="shrink-0">
                              {renderReviewerProgress(approver, badge)}
                              <span className="text-xs whitespace-nowrap text-muted">
                                {approver.approvals ?? 1} 审批
                                {(approver.approvals ?? 1) === 1 ? "" : "s"} 必填
                              </span>
                            </ItemActions>
                          </Item>
                        </Fragment>
                      );
                    })}
                  </ItemGroup>
                )}
              </section>
            )}
          </div>
          <SheetFooter className={twMerge("flex-col border-t", !showFooter && "hidden")}>
            {!shouldBlockRequestActions && (
              <>
                {isSoftEnforcement && request.isRequestedByCurrentUser && canBypass && (
                  <div className="mb-2 flex flex-col space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        onCheckedChange={(checked) => setBypassApproval(checked === true)}
                        isChecked={bypassApproval}
                        id="byPassApproval"
                        variant="warning"
                      />
                      <Label htmlFor="byPassApproval" className="text-xs font-normal text-warning">
                        无需等待条件满足即批准（绕过策略保护）
                      </Label>
                    </div>
                    {bypassApproval && (
                      <Field className="mt-2">
                        <FieldLabel htmlFor="bypassReason">
                          绕过原因
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <TriangleAlertIcon className="text-warning" />
                            </TooltipTrigger>
                            <TooltipContent>输入绕过该策略的原因</TooltipContent>
                          </Tooltip>
                        </FieldLabel>
                        <TextArea
                          id="bypassReason"
                          value={bypassReason}
                          onChange={(e) => setBypassReason(e.currentTarget.value)}
                          placeholder="请输入绕过原因（至少 10 个字符）"
                        />
                      </Field>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    isPending={isLoading === "rejected"}
                    isDisabled={!!isLoading || isRejectionDisabled}
                    onClick={() => handleReview("rejected")}
                    size="sm"
                    variant="danger"
                  >
                    <BanIcon />
                    拒绝请求
                  </Button>
                  <Button
                    isPending={isLoading === "approved"}
                    isDisabled={
                      Boolean(isLoading) ||
                      (!(
                        request.isApprover &&
                        (!request.isRequestedByCurrentUser || request.isSelfApproveAllowed)
                      ) &&
                        !bypassApproval)
                    }
                    onClick={() => handleReview("approved")}
                    size="sm"
                    variant={!request.isApprover && isSoftEnforcement ? "danger" : "project"}
                  >
                    <CheckIcon />
                    批准请求
                  </Button>
                </div>
              </>
            )}
            {canCancelDelegatedRequest && (
              <div>
                <Button
                  isPending={cancelAccessRequest.isPending}
                  isDisabled={cancelAccessRequest.isPending}
                  onClick={handleCancelRequest}
                  size="sm"
                  variant="danger"
                >
                  <BanIcon />
                  取消请求
                </Button>
              </div>
            )}
            {hasApproved && canRevokeAccess && (
              <div className="flex justify-end">
                <Button
                  isDisabled={Boolean(isLoading)}
                  onClick={() => handlePopUpOpen("revokeConfirm")}
                  size="sm"
                  variant="danger"
                >
                  撤销访问
                </Button>
              </div>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <AlertDialog
        open={popUp.revokeConfirm.isOpen}
        onOpenChange={(open) => {
          handlePopUpToggle("revokeConfirm", open);
          if (!open) setRevokeConfirmText("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>吊销访问权限？</AlertDialogTitle>
            <AlertDialogDescription>
              这将立即移除此访问请求授予的权限。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="revoke-confirm">
              类型 <span className="font-semibold text-foreground">确认</span> 以吊销
            </Label>
            <Input
              id="revoke-confirm"
              value={revokeConfirmText}
              onChange={(e) => setRevokeConfirmText(e.target.value)}
              placeholder="确认"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRevokeConfirmText("")}>取消</AlertDialogCancel>
            <Button
              variant="danger"
              isPending={isLoading === "revoked"}
              isDisabled={revokeConfirmText !== "confirm" || isLoading === "revoked"}
              onClick={handleRevoke}
            >
              撤销访问
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

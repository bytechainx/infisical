/* eslint-disable no-nested-ternary */
import { Fragment, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import {
  BanIcon,
  CheckIcon,
  ChevronDownIcon,
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestIcon,
  HourglassIcon,
  InfoIcon,
  KeyRoundIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  UserXIcon,
  ZapIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertTitle,
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldLabel,
  IconButton,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { useOrganization, useProject, useUser } from "@app/context";
import {
  useGetSecretApprovalRequestDetails,
  useGetSecretImports,
  usePerformSecretApprovalRequestMerge,
  useSubmitSecretApprovalAutoApproval,
  useUpdateSecretApprovalReviewStatus
} from "@app/hooks/api";
import { ApprovalStatus, CommitType } from "@app/hooks/api/types";
import { analytics, AnalyticsEvent } from "@app/lib/analytics";
import { formatReservedPaths, parsePathFromReplicatedPath } from "@app/lib/fn/string";
import {
  AutoApprovalRequestInputs,
  getInputKey,
  toAutoApprovalInputValues
} from "@app/pages/pam/components/auto-approval/AutoApprovalRequestInputs";
import { AutoApprovalResults } from "@app/pages/pam/components/auto-approval/AutoApprovalResults";

import { SecretApprovalRequestAction } from "./SecretApprovalRequestAction";
import { SecretApprovalRequestChangeItem } from "./SecretApprovalRequestChangeItem";

export const generateCommitText = (
  commits: { op: CommitType }[] = [],
  isReplicated = false,
  showChangeRequestIcon = false
) => {
  if (isReplicated) {
    return (
      <span className="flex items-center">
        <Badge variant="info" iconPosition={showChangeRequestIcon ? "left" : undefined}>
          {showChangeRequestIcon && <GitPullRequestIcon />}
          {commits.length} 密钥{commits.length > 1 ? "s" : ""} 待导入
        </Badge>
      </span>
    );
  }

  const score: Record<string, number> = {};
  commits.forEach(({ op }) => {
    score[op] = (score?.[op] || 0) + 1;
  });

  const changeBadges = (
    [
      { count: score[CommitType.CREATE] ?? 0, label: "添加", variant: "success" },
      { count: score[CommitType.UPDATE] ?? 0, label: "更新", variant: "warning" },
      { count: score[CommitType.DELETE] ?? 0, label: "删除", variant: "danger" }
    ] as const
  ).filter(({ count }) => count > 0);

  return (
    <span className="flex items-center gap-1.5">
      {changeBadges.map(({ label, count, variant }, index) => (
        <Badge
          key={label}
          variant={variant}
          iconPosition={showChangeRequestIcon && index === 0 ? "left" : undefined}
        >
          {showChangeRequestIcon && index === 0 && <GitPullRequestIcon />}
          {label} {count}
        </Badge>
      ))}
    </span>
  );
};

const getReviewStatusBadge = (status?: ApprovalStatus) => {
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

const TruncatedSecretPath = ({ value }: { value: string }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        const el = ref.current;
        const isTruncated = !!el && el.scrollWidth > el.clientWidth;
        setOpen(next && isTruncated);
      }}
    >
      <TooltipTrigger asChild>
        <div ref={ref} className="truncate text-sm text-foreground">
          {value}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs break-words">{value}</TooltipContent>
    </Tooltip>
  );
};

type Props = {
  approvalRequestId: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  focusAutoApproval?: boolean;
};

export const SecretApprovalRequestChanges = ({
  approvalRequestId,
  isOpen,
  onOpenChange,
  focusAutoApproval = false
}: Props) => {
  const { user: userSession } = useUser();
  const { currentOrg } = useOrganization();
  const { currentProject, projectId } = useProject();
  const [comment, setComment] = useState("");
  const [willMerge, setWillMerge] = useState(false);
  const [isReviewPopoverOpen, setIsReviewPopoverOpen] = useState(false);
  const [autoApprovalValues, setAutoApprovalValues] = useState<Record<string, string>>({});

  // Reset the review draft whenever the request changes (or the sheet closes, which
  // sets approvalRequestId to "") so state never carries over to a different request.
  useEffect(() => {
    setComment("");
    setIsReviewPopoverOpen(false);
    setAutoApprovalValues({});
  }, [approvalRequestId]);

  const { data: secretApprovalRequestDetails, isPending: isLoading } =
    useGetSecretApprovalRequestDetails({
      id: approvalRequestId,
      options: { enabled: isOpen }
    });

  const approvalSecretPath = parsePathFromReplicatedPath(
    secretApprovalRequestDetails?.secretPath || ""
  );
  const { data: secretImports } = useGetSecretImports({
    environment: secretApprovalRequestDetails?.environment || "",
    projectId,
    path: approvalSecretPath,
    options: { enabled: isOpen && Boolean(secretApprovalRequestDetails?.environment) }
  });

  const replicatedImport = secretApprovalRequestDetails?.isReplicated
    ? secretImports?.find(
        (el) => secretApprovalRequestDetails?.secretPath?.includes(el.id) && el.isReplication
      )
    : undefined;

  const {
    mutateAsync: updateSecretApprovalRequestStatus,
    isPending: isUpdatingRequestStatus,
    variables
  } = useUpdateSecretApprovalReviewStatus();

  const { mutateAsync: performSecretApprovalMerge } = usePerformSecretApprovalRequestMerge();

  const { mutate: submitAutoApproval, isPending: isSubmittingAutoApproval } =
    useSubmitSecretApprovalAutoApproval();

  const handleSubmitAutoApproval = () => {
    if (!secretApprovalRequestDetails) return;
    submitAutoApproval(
      {
        id: approvalRequestId,
        projectId,
        autoApprovalInputs: toAutoApprovalInputValues(
          secretApprovalRequestDetails.autoApprovalInputs,
          autoApprovalValues
        )
      },
      {
        onSuccess: ({ autoApprovedAt }) => {
          setAutoApprovalValues({});
          if (autoApprovedAt) {
            createNotification({ type: "success", text: "变更请求已自动审批。" });
            return;
          }
          createNotification({
            type: "info",
            text: "没有自动审批规则批准该变更请求。需要由其审批人进行审核。"
          });
        }
      }
    );
  };

  const handleReview = async (
    status: ApprovalStatus,
    { notify = true, mergeRequested = false }: { notify?: boolean; mergeRequested?: boolean } = {}
  ) => {
    if (!secretApprovalRequestDetails) return;
    analytics.captureForOrganization(AnalyticsEvent.SecretApprovalReviewSubmitted, currentOrg.id, {
      projectId,
      mode: "single",
      decision: status === ApprovalStatus.REJECTED ? "rejected" : "approved",
      requestCount: 1,
      entryPoint: "request-detail",
      mergeRequested
    });
    await updateSecretApprovalRequestStatus({
      id: approvalRequestId,
      status,
      comment,
      projectId
    });
    if (notify) {
      createNotification({
        type: "success",
        text: `已成功 ${status} 请求`
      });
    }
    setComment("");
    setIsReviewPopoverOpen(false);
  };

  const handleApproveAndMerge = async () => {
    if (!secretApprovalRequestDetails) return;
    try {
      setWillMerge(true);
      await handleReview(ApprovalStatus.APPROVED, { notify: false, mergeRequested: true });
      await performSecretApprovalMerge({
        projectId,
        id: secretApprovalRequestDetails.id,
        environment: secretApprovalRequestDetails.environment,
        secretPath: secretApprovalRequestDetails.secretPath
      });
      createNotification({
        type: "success",
        text: "成功合并请求"
      });
    } catch {
      // Approval or merge failed, error already shown via mutation
    } finally {
      setWillMerge(false);
    }
  };

  const reviewedUsers = secretApprovalRequestDetails?.reviewers?.reduce<
    Record<
      string,
      { status: ApprovalStatus; comment: string; isOrgMembershipActive: boolean; createdAt: Date }
    >
  >(
    (prev, curr) => ({
      ...prev,
      [curr.userId]: {
        status: curr.status,
        comment: curr.comment,
        isOrgMembershipActive: curr.isOrgMembershipActive,
        createdAt: curr.createdAt
      }
    }),
    {}
  );

  const isCommitter = secretApprovalRequestDetails?.committerUserId === userSession.id;
  const shouldBlockSelfReview =
    secretApprovalRequestDetails?.policy?.allowedSelfApprovals === false && isCommitter;
  const canApprove = secretApprovalRequestDetails?.policy?.approvers?.some(
    ({ userId }) => userId === userSession.id
  );
  const isBypasser =
    !secretApprovalRequestDetails?.policy?.bypassers ||
    !secretApprovalRequestDetails.policy.bypassers.length ||
    secretApprovalRequestDetails.policy.bypassers.some(({ userId }) => userId === userSession.id);

  const hasMerged = secretApprovalRequestDetails?.hasMerged;
  const approvalsRequired = secretApprovalRequestDetails?.policy?.approvals ?? 0;
  const autoApproval = secretApprovalRequestDetails?.autoApproval;
  const isAutoApproved = Boolean(autoApproval?.approvedAt);
  const autoApprovalInputs = secretApprovalRequestDetails?.autoApprovalInputs ?? [];
  const canSubmitAutoApproval = Boolean(secretApprovalRequestDetails?.canSubmitAutoApproval);
  const hasFailedAutoApproval = Boolean(secretApprovalRequestDetails?.hasFailedAutoApproval);
  const isAutoApprovalInputRequired = Boolean(
    secretApprovalRequestDetails?.policy?.isAutoApprovalInputRequired
  );
  const autoApprovalCardRef = useRef<HTMLDivElement>(null);
  const focusedAutoApprovalRequestId = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      focusedAutoApprovalRequestId.current = null;
      return undefined;
    }
    if (!focusAutoApproval || !canSubmitAutoApproval) return undefined;
    if (focusedAutoApprovalRequestId.current === approvalRequestId) return undefined;
    // Deferred a frame so it runs after the sheet moves focus into itself on open.
    const frame = requestAnimationFrame(() => {
      const card = autoApprovalCardRef.current;
      if (!card) return;
      focusedAutoApprovalRequestId.current = approvalRequestId;
      card.scrollIntoView({ block: "nearest" });
      card.querySelector<HTMLElement>("input, button:not(:disabled)")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, focusAutoApproval, canSubmitAutoApproval, approvalRequestId]);
  const autoApprovalInputsRequiredTogether = Boolean(
    secretApprovalRequestDetails?.policy?.autoApprovalInputsRequiredTogether
  );
  const autoApprovalInputLabels = [
    ...new Set(autoApprovalInputs.map((input) => `a ${input.label}`))
  ].join(autoApprovalInputsRequiredTogether ? " and " : " or ");
  const hasAutoApprovalInputValue = (input: (typeof autoApprovalInputs)[number]) =>
    Boolean(autoApprovalValues[getInputKey(input)]?.trim());
  const canSubmitAutoApprovalInputs =
    !isAutoApprovalInputRequired ||
    (autoApprovalInputsRequiredTogether
      ? autoApprovalInputs.every(hasAutoApprovalInputValue)
      : autoApprovalInputs.some(hasAutoApprovalInputValue));
  const isMergable =
    isAutoApproved ||
    approvalsRequired <=
      (secretApprovalRequestDetails?.policy?.approvers?.filter(
        ({ userId }) => reviewedUsers?.[userId]?.status === ApprovalStatus.APPROVED
      ).length ?? 0);
  const isMergableUponApprove =
    approvalsRequired <=
    (secretApprovalRequestDetails?.policy?.approvers?.filter(
      ({ userId }) =>
        userId === userSession.id || reviewedUsers?.[userId]?.status === ApprovalStatus.APPROVED
    ).length ?? 0);

  const isApproving = variables?.status === ApprovalStatus.APPROVED && isUpdatingRequestStatus;
  const isRejecting = variables?.status === ApprovalStatus.REJECTED && isUpdatingRequestStatus;
  const actionInFlight = isUpdatingRequestStatus || willMerge;

  const myReview = reviewedUsers?.[userSession.id];

  // Opening the review popover (via the "Review changes" / "Update review" trigger) seeds the
  // draft with any existing review comment so editing starts from the current value.
  const handleReviewPopoverOpenChange = (open: boolean) => {
    if (open) setComment(myReview?.comment ?? "");
    setIsReviewPopoverOpen(open);
  };

  const canReview = Boolean(
    secretApprovalRequestDetails &&
    !hasMerged &&
    secretApprovalRequestDetails.status === "open" &&
    !shouldBlockSelfReview &&
    canApprove
  );

  const importSource = `${replicatedImport?.importEnv?.slug ?? ""} ${
    replicatedImport?.importPath ?? ""
  }`.trim();
  const isReplicated = secretApprovalRequestDetails?.isReplicated;
  const getChangesStatusAlert = () => {
    if (hasMerged) {
      return {
        variant: "success" as const,
        icon: <CheckIcon />,
        title: isReplicated
          ? `这些变更已获批准，并已添加到来自 ${importSource} 的密钥导入中。`
          : "这些密钥更改已获批准，并已应用到目标环境和路径。"
      };
    }

    if (secretApprovalRequestDetails?.status === "close") {
      return {
        variant: "danger" as const,
        icon: <GitPullRequestClosedIcon />,
        title: isReplicated
          ? "此变更请求已关闭。这些变更未添加到密钥导入中。"
          : "此变更请求已关闭。这些密钥变更未应用到目标环境和路径。"
      };
    }

    return null;
  };
  const changesStatusAlert = getChangesStatusAlert();

  const committerUser = secretApprovalRequestDetails?.committerUser;
  const committerIdentity = secretApprovalRequestDetails?.committerIdentity;
  const environmentName = secretApprovalRequestDetails
    ? (currentProject?.environments.find(
        (env) => env.slug === secretApprovalRequestDetails.environment
      )?.name ?? secretApprovalRequestDetails.environment)
    : "";

  // Build the reviewer list: required approvers first, then any extra reviewers.
  const reviewerRows = secretApprovalRequestDetails
    ? [
        ...secretApprovalRequestDetails.policy.approvers
          .filter((approver) => !(shouldBlockSelfReview && approver.userId === userSession.id))
          .map((approver) => ({
            userId: approver.userId,
            firstName: approver.firstName,
            lastName: approver.lastName,
            email: approver.email,
            isOrgMembershipActive: approver.isOrgMembershipActive,
            isRequired: true
          })),
        ...secretApprovalRequestDetails.reviewers
          .filter(
            (reviewer) =>
              !secretApprovalRequestDetails.policy.approvers.some(
                ({ userId }) => userId === reviewer.userId
              )
          )
          .map((reviewer) => ({
            userId: reviewer.userId,
            firstName: reviewer.firstName,
            lastName: reviewer.lastName,
            email: reviewer.email,
            isOrgMembershipActive: reviewer.isOrgMembershipActive,
            isRequired: false
          }))
      ]
    : [];

  const reviewForm = (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-medium text-foreground">
        {myReview ? "更新您的审核" : "完成您的审核"}
      </span>
      <Field>
        <FieldLabel htmlFor="review-comment">备注（可选）</FieldLabel>
        <TextArea
          id="review-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="添加评论..."
          rows={3}
        />
      </Field>
      <div className="flex gap-2">
        <ButtonGroup>
          {isMergableUponApprove ? (
            <>
              <Button
                variant="project"
                size="sm"
                isPending={willMerge}
                isDisabled={actionInFlight}
                onClick={handleApproveAndMerge}
              >
                <GitMergeIcon />
                批准并合并
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    variant="project"
                    size="sm"
                    aria-label="更多审批选项"
                    isDisabled={actionInFlight}
                  >
                    <ChevronDownIcon />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="z-[80]">
                  <DropdownMenuItem onClick={() => handleReview(ApprovalStatus.APPROVED)}>
                    <CheckIcon />
                    批准
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Button
              variant="project"
              size="sm"
              isPending={isApproving && !willMerge}
              isDisabled={actionInFlight}
              onClick={() => handleReview(ApprovalStatus.APPROVED)}
            >
              <CheckIcon />
              批准
            </Button>
          )}
        </ButtonGroup>
        <Button
          variant="danger"
          size="sm"
          isPending={isRejecting}
          isDisabled={actionInFlight}
          onClick={() => handleReview(ApprovalStatus.REJECTED)}
        >
          <BanIcon />
          拒绝
        </Button>
      </div>
    </div>
  );

  // GitHub-style review entry point that opens the review form in a popover. When the user has
  // already reviewed, the "Update Review" button sits top-right of the "Your review" section
  // header; otherwise the "Review Changes" button sits below the prompt.
  const reviewPopover = canReview ? (
    <Popover open={isReviewPopoverOpen} onOpenChange={handleReviewPopoverOpenChange}>
      <PopoverTrigger asChild>
        <Button variant={myReview ? "outline" : "project"} size="sm" className="shrink-0">
          <GitPullRequestIcon />
          {myReview ? "更新审核" : "审核更改"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align={myReview ? "end" : "start"} className="w-96">
        {reviewForm}
      </PopoverContent>
    </Popover>
  ) : null;

  const reviewControls = canReview ? (
    <div className="-mx-4 mt-auto flex shrink-0 flex-col gap-3 border-t border-border px-4 pt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">您的审核</span>
        {myReview && reviewPopover}
      </div>
      {myReview ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            {getReviewStatusBadge(myReview.status)}
            {myReview.createdAt && (
              <span className="text-xs text-muted">
                {format(new Date(myReview.createdAt), "MMM d, yyyy h:mm aa")}
              </span>
            )}
          </div>
          {myReview.comment && (
            <p className="text-sm whitespace-pre-wrap text-foreground/75">{myReview.comment}</p>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">您尚未审核这些更改。</p>
          <div className="flex">{reviewPopover}</div>
        </>
      )}
    </div>
  ) : null;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="@container flex h-full w-full flex-col gap-0 overflow-hidden sm:max-w-8xl">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2 pr-8">
            变更请求
            {secretApprovalRequestDetails && (
              <span className="text-sm font-normal text-muted">
                #{secretApprovalRequestDetails.slug}
              </span>
            )}
          </SheetTitle>
          {secretApprovalRequestDetails && (
            <div className="flex flex-wrap items-center gap-2">
              {generateCommitText(
                secretApprovalRequestDetails.commits,
                secretApprovalRequestDetails.isReplicated
              )}
              <SheetDescription>
                发起人{" "}
                {committerUser ? (
                  <>
                    {committerUser.firstName} ({committerUser.email})
                  </>
                ) : committerIdentity ? (
                  <>{committerIdentity.name} （机器身份）</>
                ) : (
                  "已删除用户"
                )}
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        {isLoading ? (
          <div className="flex thin-scrollbar flex-1 flex-col gap-4 overflow-y-auto p-4">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !secretApprovalRequestDetails ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>加载变更请求失败</EmptyTitle>
                <EmptyDescription>请关闭此面板并重试。</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto @4xl:flex-row @4xl:overflow-hidden">
            <div className="flex thin-scrollbar w-full shrink-0 flex-col gap-6 border-b border-border p-4 @4xl:w-96 @4xl:overflow-y-auto @4xl:border-r @4xl:border-b-0">
              <DetailGroup className="shrink-0">
                <Detail>
                  <DetailLabel>状态</DetailLabel>
                  <DetailValue>
                    {" "}
                    {hasMerged ? (
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="success">
                          <GitMergeIcon />
                          已合并
                        </Badge>
                        {secretApprovalRequestDetails.bypassReason && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <Badge variant="warning">
                                  <ShieldAlertIcon />
                                  已绕过
                                </Badge>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>未经所需审批即已合并。</TooltipContent>
                          </Tooltip>
                        )}
                      </span>
                    ) : secretApprovalRequestDetails.status === "close" ? (
                      <Badge variant="danger">
                        <GitPullRequestClosedIcon />
                        已关闭
                      </Badge>
                    ) : (
                      <Badge variant="info">
                        <GitPullRequestIcon />
                        开启
                      </Badge>
                    )}
                  </DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>环境</DetailLabel>
                  <DetailValue>{environmentName}</DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>密钥路径</DetailLabel>
                  <TruncatedSecretPath
                    value={
                      secretApprovalRequestDetails.isReplicated
                        ? approvalSecretPath
                        : formatReservedPaths(secretApprovalRequestDetails.secretPath)
                    }
                  />
                </Detail>
                {secretApprovalRequestDetails.commitMessage && (
                  <Detail>
                    <DetailLabel>消息</DetailLabel>
                    <DetailValue className="break-words whitespace-pre-wrap">
                      {secretApprovalRequestDetails.commitMessage}
                    </DetailValue>
                  </Detail>
                )}
                {(isAutoApproved || hasFailedAutoApproval) && (
                  <Detail>
                    <DetailLabel>自动审批</DetailLabel>
                    <DetailValue>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            {isAutoApproved ? (
                              <Badge variant="success">
                                <ZapIcon />
                                已批准
                              </Badge>
                            ) : (
                              <Badge variant="danger">
                                <BanIcon />
                                未批准
                              </Badge>
                            )}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs break-words">
                          {isAutoApproved
                            ? "自动审批规则已批准此请求。"
                            : "没有自动审批规则批准此请求。需要由其审批人进行审核。"}
                        </TooltipContent>
                      </Tooltip>
                    </DetailValue>
                  </Detail>
                )}
              </DetailGroup>

              {canSubmitAutoApproval && (
                <Card ref={autoApprovalCardRef} className="shrink-0">
                  <CardHeader>
                    <CardTitle>
                      <ZapIcon className="size-4 text-warning" />
                      自动审批
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          请求仅检查一次。它必须满足策略中某条自动审批规则的所有要求，否则需要由审批人进行审核。
                        </TooltipContent>
                      </Tooltip>
                    </CardTitle>
                    <CardDescription>
                      {isAutoApprovalInputRequired &&
                        `此请求可自动审批。提供 ${autoApprovalInputLabels} 即可跳过审核。`}
                      {!isAutoApprovalInputRequired &&
                        autoApprovalInputs.length > 0 &&
                        `此请求可自动审批。如果您有 ${autoApprovalInputsRequiredTogether ? "them" : "one"}，请提供 ${autoApprovalInputLabels}，然后检查策略规则。`}
                      {!isAutoApprovalInputRequired &&
                        autoApprovalInputs.length === 0 &&
                        "此请求可自动批准。请检查策略规则以跳过审批。"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {autoApprovalInputs.length > 0 && (
                      <AutoApprovalRequestInputs
                        inputs={autoApprovalInputs}
                        values={autoApprovalValues}
                        onChange={setAutoApprovalValues}
                        description={null}
                        isOptional={
                          !isAutoApprovalInputRequired || !autoApprovalInputsRequiredTogether
                        }
                      />
                    )}
                    <Button
                      variant="project"
                      isFullWidth
                      isPending={isSubmittingAutoApproval}
                      isDisabled={!canSubmitAutoApprovalInputs}
                      onClick={handleSubmitAutoApproval}
                    >
                      自动审批
                    </Button>
                  </CardContent>
                </Card>
              )}

              {autoApproval && (
                <div className="flex shrink-0 flex-col gap-2">
                  <span className="text-sm font-medium text-foreground">自动审批状态</span>
                  <AutoApprovalResults outcome={autoApproval} />
                </div>
              )}

              {reviewerRows.length > 0 && (
                <div className="flex shrink-0 flex-col gap-2">
                  <span className="text-sm font-medium text-foreground">审核人</span>
                  <ItemGroup className="gap-0 rounded-lg border border-border bg-container">
                    {reviewerRows.map((row, index) => {
                      const reviewer = reviewedUsers?.[row.userId];
                      const displayName =
                        [row.firstName, row.lastName].filter(Boolean).join(" ") || row.email;
                      return (
                        <Fragment key={`reviewer-${row.userId}`}>
                          {index > 0 && <ItemSeparator className="m-0" />}
                          <Item className="rounded-none border-0">
                            <ItemContent className="min-w-0">
                              <div
                                className={cn(
                                  "flex items-center gap-1.5 text-sm",
                                  !row.isOrgMembershipActive && "opacity-50"
                                )}
                              >
                                <span className="truncate text-foreground">{displayName}</span>
                                {row.isRequired && <span className="text-danger">*</span>}
                                {!row.isOrgMembershipActive && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <UserXIcon className="size-3.5 shrink-0 text-muted" />
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      该用户已被停用，不再拥有有效的组织成员身份。
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </ItemContent>
                            <ItemActions>
                              {reviewer?.comment && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <MessageSquareIcon className="size-3.5 text-muted" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-sm break-words">
                                    {reviewer.comment}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {reviewer ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span>{getReviewStatusBadge(reviewer.status)}</span>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    已审核{" "}
                                    {format(new Date(reviewer.createdAt), "MMM d, yyyy h:mm aa")}
                                  </TooltipContent>
                                </Tooltip>
                              ) : isAutoApproved ? (
                                <Badge variant="neutral">不需要</Badge>
                              ) : (
                                getReviewStatusBadge(undefined)
                              )}
                            </ItemActions>
                          </Item>
                        </Fragment>
                      );
                    })}
                  </ItemGroup>
                </div>
              )}
              {reviewControls}
            </div>

            <div className="flex thin-scrollbar flex-none flex-col gap-4 overflow-visible p-4 @4xl:min-h-0 @4xl:flex-1 @4xl:overflow-y-auto">
              {changesStatusAlert && (
                <Alert variant={changesStatusAlert.variant}>
                  {changesStatusAlert.icon}
                  <AlertTitle>{changesStatusAlert.title}</AlertTitle>
                </Alert>
              )}

              <div>
                <div className="mb-3 flex items-center gap-2 border-b border-border pb-2">
                  <KeyRoundIcon className="size-4 text-accent" />
                  <span className="flex-1 text-xs font-semibold tracking-wider text-accent uppercase">
                    密钥
                  </span>
                  <Badge variant="neutral">{secretApprovalRequestDetails.commits.length}</Badge>
                </div>
                <div className="space-y-2">
                  {secretApprovalRequestDetails.commits.map(
                    ({ op, secretVersion, secret, ...newVersion }, index) => (
                      <SecretApprovalRequestChangeItem
                        op={op}
                        conflicts={secretApprovalRequestDetails.conflicts}
                        hasMerged={hasMerged}
                        secretVersion={secretVersion}
                        presentSecretVersionNumber={secret?.version || 0}
                        newVersion={newVersion}
                        key={`${op}-${index + 1}-${secretVersion?.id}`}
                      />
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {secretApprovalRequestDetails && (
          <SheetFooter className="flex-col border-t">
            <SecretApprovalRequestAction
              canApprove={canApprove}
              isCommitter={isCommitter}
              isBypasser={isBypasser}
              approvalRequestId={secretApprovalRequestDetails.id}
              hasMerged={hasMerged}
              approvals={secretApprovalRequestDetails.policy.approvals || 0}
              status={secretApprovalRequestDetails.status}
              isMergable={isMergable}
              isAutoApproved={isAutoApproved}
              statusChangeByEmail={secretApprovalRequestDetails.statusChangedByUser?.email}
              enforcementLevel={secretApprovalRequestDetails.policy.enforcementLevel}
              bypassReason={secretApprovalRequestDetails.bypassReason}
              environment={secretApprovalRequestDetails.environment}
              secretPath={secretApprovalRequestDetails.secretPath}
            />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
};

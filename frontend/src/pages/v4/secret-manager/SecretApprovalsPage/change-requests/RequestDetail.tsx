import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { DetailLayout, Inline, InlineItem, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format, formatDistanceToNowStrict } from "date-fns";

import { EnforcementLevel } from "@app/hooks/api/policies/enums";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import { ApprovalStatus } from "@app/hooks/api/secretApprovalRequest/types";
import { parsePathFromReplicatedPath } from "@app/lib/fn/string";

import { AutoApprovalOutcome } from "../../../components/auto-approval-outcome";
import { useV4Adapter } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import { useGo } from "../../../links";
import { PageLoader } from "../../../shell/project-gate";
import { AutoApproveCard } from "./AutoApproveCard";
import { ChangeItem } from "./ChangeItem";
import { ChangeSummary } from "./ChangeSummary";
import { MergeButtons, ReopenButton } from "./MergeButtons";
import {
  approvedCount,
  type ChangeRequest,
  changeTitle,
  pathOf,
  personName,
  plural,
  reviewStatus
} from "./parts";
import { ReviewPopover } from "./ReviewPopover";

const stamp = (value: string | Date) => format(new Date(value), "MMM d, yyyy h:mm aa");

type ReviewerRow = {
  userId: string;
  name: string;
  isRequired: boolean;
  isActive: boolean;
  review?: ChangeRequest["reviewers"][number];
};

export const RequestDetail = ({
  projectId,
  requestId,
  focusAutoApproval,
  environmentName,
  listHref
}: {
  projectId: string;
  requestId: string;
  focusAutoApproval: boolean;
  environmentName: (slug: string) => string;
  listHref: string;
}) => {
  const secrets = useV4Adapter("secrets");
  const { user } = useV4Session();
  const { data: access } = useV4Adapter("access").useProjectPermission({ projectId });
  const { data: request, isPending, error } = secrets.useApprovalRequestDetails({ id: requestId });
  const { data: imports } = secrets.useSecretImports({
    projectId,
    environment: request?.environment ?? "",
    path: parsePathFromReplicatedPath(request?.secretPath ?? ""),
    enabled: Boolean(request?.isReplicated)
  });

  const go = useGo();
  const breadcrumb = [{ label: "变更请求", link: go.link(listHref) }];
  if (isPending && !error) return <PageLoader label="正在加载变更请求" />;
  if (!request)
    return (
      <Stack gap={24}>
        <PageHeader size="md" breadcrumb={breadcrumb} title="变更请求" />
        <EmptyState
          icon="alert"
          title="无法加载变更请求"
          description="它可能已被删除，或你没有访问权限。"
        />
      </Stack>
    );

  const { policy } = request;
  const environment = environmentName(request.environment);
  const isOpen = request.status === "open" && !request.hasMerged;
  const isCommitter = request.committerUserId === user.id;
  const blocksSelfReview = policy.allowedSelfApprovals === false && isCommitter;
  const isApprover = policy.approvers.some(({ userId }) => userId === user.id);
  const isBypasser =
    !policy.bypassers?.length || policy.bypassers.some(({ userId }) => userId === user.id);
  const isAdmin = Boolean(
    access?.memberships?.some((membership) =>
      membership.roles.some(({ role }) => role === ProjectMembershipRole.Admin)
    )
  );
  const approvals = approvedCount(request);
  const isAutoApproved = Boolean(request.autoApproval?.approvedAt);
  const isMergeable = isAutoApproved || policy.approvals <= approvals;
  const mergesOnApprove =
    policy.approvals <=
    policy.approvers.filter(
      ({ userId }) =>
        userId === user.id ||
        request.reviewers.some(
          (reviewer) => reviewer.userId === userId && reviewer.status === ApprovalStatus.APPROVED
        )
    ).length;
  const myReview = request.reviewers.find(({ userId }) => userId === user.id);
  const isSoft = policy.enforcementLevel === EnforcementLevel.Soft;
  const canMerge = isApprover || isCommitter || isAdmin;
  const mergeRoleReason = "Only approvers, the request author, or project admins can merge";

  let reviewBlocked: string | undefined;
  if (!isApprover) reviewBlocked = "You are not an approver on this policy";
  else if (blocksSelfReview)
    reviewBlocked = "This policy does not allow you to review your own changes";

  const missing = policy.approvals - approvals;
  const bypass = isSoft && !isMergeable && isBypasser;
  let mergeBlocked: string | undefined;
  if (!canMerge && !isSoft) mergeBlocked = mergeRoleReason;
  else if (!isMergeable && !isSoft) mergeBlocked = `Needs ${plural(missing, "more approval")}`;
  else if (!isMergeable && !isBypasser)
    mergeBlocked = "Only policy bypassers can merge without approval";
  else if (isMergeable && !canMerge) mergeBlocked = mergeRoleReason;

  const importSource = (() => {
    const found = request.isReplicated
      ? imports?.find((entry) => request.secretPath.includes(entry.id) && entry.isReplication)
      : undefined;
    return `${found?.importEnv?.slug ?? ""} ${found?.importPath ?? ""}`.trim();
  })();

  const changedBy = request.statusChangedByUser?.email;
  let outcome = (
    <Alert
      tone={isMergeable ? "ok" : "warn"}
      title={isMergeable ? "可以合并" : "合并已被阻止"}
    >
      {isMergeable && isAutoApproved && "已自动批准。无需等待。"}
      {!isMergeable &&
        `至少需要 ${plural(policy.approvals, "approving review")} 位符合条件的审阅者。${changedBy ? ` Reopened by ${changedBy}.` : ""}`}
    </Alert>
  );
  if (request.hasMerged && request.bypassReason)
    outcome = (
      <Alert tone="warn" title="未经所需审批即已合并">
        {`${changedBy ? `Merged by ${changedBy}. ` : ""}原因：${request.bypassReason}`}
      </Alert>
    );
  else if (request.hasMerged)
    outcome = (
      <Alert tone="ok" title="变更请求已合并">
        {[
          changedBy && `Merged by ${changedBy}.`,
          request.isReplicated
            ? `These changes were added to the secret import from ${importSource || "its source"}.`
            : "These secret changes were applied to the target environment and path."
        ]
          .filter(Boolean)
          .join(" ")}
      </Alert>
    );
  else if (request.status === "close")
    outcome = (
      <Alert
        tone="bad"
        title="变更请求已关闭"
        actions={<ReopenButton request={request} projectId={projectId} />}
      >
        {[
          changedBy && `Closed by ${changedBy}.`,
          request.isReplicated
            ? "These changes were not added to the secret import."
            : "These secret changes were not applied to the target environment and path."
        ]
          .filter(Boolean)
          .join(" ")}
      </Alert>
    );

  const reviewers: ReviewerRow[] = [
    ...policy.approvers
      .filter((approver) => !(blocksSelfReview && approver.userId === user.id))
      .map((approver) => ({
        userId: approver.userId,
        name: personName(approver),
        isRequired: true,
        isActive: approver.isOrgMembershipActive,
        review: request.reviewers.find(({ userId }) => userId === approver.userId)
      })),
    ...request.reviewers
      .filter((reviewer) => !policy.approvers.some(({ userId }) => userId === reviewer.userId))
      .map((reviewer) => ({
        userId: reviewer.userId,
        name: personName(reviewer),
        isRequired: false,
        isActive: reviewer.isOrgMembershipActive,
        review: reviewer
      }))
  ];
  const reviewerColumns: DataTableColumn<ReviewerRow>[] = [
    {
      id: "reviewer",
      header: "审核人",
      width: 240,
      text: (row) => row.name,
      render: (row) => (
        <Inline gap={8} align="center" wrap={false}>
          <InlineItem truncate>{row.name}</InlineItem>
          {row.userId === user.id && (
            <InlineItem shrink={false}>
              <Badge tone="soft">您</Badge>
            </InlineItem>
          )}
          {!row.isRequired && (
            <InlineItem shrink={false}>
              <Badge tone="outline">可选</Badge>
            </InlineItem>
          )}
          {!row.isActive && (
            <InlineItem shrink={false}>
              <Badge
                reason="This user no longer has an active organization membership."
                tone="soft"
              >
                已停用
              </Badge>
            </InlineItem>
          )}
        </Inline>
      )
    },
    {
      id: "review",
      header: "审核",
      width: 136,
      render: (row) => {
        if (!row.review && isAutoApproved) return <Badge tone="outline">不需要</Badge>;
        const state = reviewStatus[row.review?.status ?? ApprovalStatus.PENDING];
        const badge = <Badge tone={state.tone}>{state.label}</Badge>;
        return row.review ? (
          <Tooltip content={`已审核 ${stamp(row.review.createdAt)}`}>{badge}</Tooltip>
        ) : (
          badge
        );
      }
    },
    {
      id: "comment",
      header: "评论",
      grow: true,
      text: (row) => row.review?.comment ?? "",
      render: (row) => (row.review?.comment ? <span>{row.review.comment}</span> : null)
    }
  ];

  let committer = "a deleted user";
  if (request.committerUser)
    committer = `${personName(request.committerUser)} (${request.committerUser.email})`;
  else if (request.committerIdentity)
    committer = `${request.committerIdentity.name} (machine identity)`;

  let status = (
    <StatusText tone="warn" icon="clock">
      开启
    </StatusText>
  );
  if (request.hasMerged)
    status = (
      <StatusText tone="ok" icon="check-c">
        已合并
      </StatusText>
    );
  else if (request.status === "close")
    status = (
      <StatusText tone="bad" icon="x">
        已关闭
      </StatusText>
    );

  return (
    <Stack gap={24}>
      <PageHeader
        size="md"
        breadcrumb={breadcrumb}
        title={`${environment} 中的 ${changeTitle(request)}`}
        description={`由 ${committer} 打开（${formatDistanceToNowStrict(new Date(request.createdAt), { addSuffix: true })}）`}
        badges={
          <>
            {status}
            {request.bypassReason && (
              <Badge reason="Merged without the required approvals." tone="warn">
                已绕过
              </Badge>
            )}
          </>
        }
        actions={
          isOpen ? (
            <>
              <ReviewPopover
                request={request}
                projectId={projectId}
                myReview={myReview}
                mergesOnApprove={mergesOnApprove && canMerge}
                disabledReason={reviewBlocked}
                emphasis={!myReview && !reviewBlocked && Boolean(mergeBlocked)}
              />
              <MergeButtons
                request={request}
                projectId={projectId}
                closeBlocked={canMerge || isSoft ? undefined : mergeRoleReason}
                mergeBlocked={mergeBlocked}
                bypass={bypass}
              />
            </>
          ) : undefined
        }
      />
      <DetailLayout
        asideLabel="Change request details"
        aside={
          <Card variant="framed" title="详情">
            <DataList
              variant="props"
              density="compact"
              items={[
                ["Request", <Meta key="slug">{`#${request.slug}`}</Meta>, { span: "half" }],
                [
                  "Changes",
                  <ChangeSummary
                    key="changes"
                    commits={request.commits}
                    isReplicated={request.isReplicated}
                  />,
                  { span: "half" }
                ],
                ["Environment", environment, { span: "half" }],
                ["Secret path", <code key="path">{pathOf(request)}</code>, { span: "half" }],
                ...(policy.name ? [["Policy", policy.name, { span: "half" }] as const] : []),
                ["Approvals", `${approvals} of ${policy.approvals} required`, { span: "half" }],
                ...(isAutoApproved || request.hasFailedAutoApproval
                  ? [
                      [
                        "Auto-approval",
                        isAutoApproved ? (
                          <StatusText key="auto" tone="ok" icon="check-c">
                            已批准
                          </StatusText>
                        ) : (
                          <StatusText key="auto" tone="bad" icon="x">
                            未批准
                          </StatusText>
                        ),
                        { span: "half" }
                      ] as const
                    ]
                  : []),
                ["Enforcement", isSoft ? "Soft, can be bypassed" : "Hard", { span: "half" }],
                ["Opened", stamp(request.createdAt), { span: "half" }],
                ...(request.commitMessage ? [["Message", request.commitMessage] as const] : [])
              ]}
            />
          </Card>
        }
      >
        <Stack gap={24}>
          {outcome}
          {isOpen && request.canSubmitAutoApproval && (
            <AutoApproveCard request={request} projectId={projectId} focus={focusAutoApproval} />
          )}
          {request.autoApproval && (
            <Card variant="framed" title="自动审批">
              <AutoApprovalOutcome outcome={request.autoApproval} showInputs />
            </Card>
          )}
          <Card variant="framed" title="审核人" flush>
            <DataTable
              label="审核人"
              rows={reviewers}
              columns={reviewerColumns}
              getRowId={(row) => row.userId}
              rowLabel={(row) => row.name}
              empty={<EmptyState size="sm" media="bare" icon="user" title="无审核人" />}
            />
          </Card>
          <Card variant="framed" title="密钥">
            <Stack gap={8}>
              {request.commits.map((commit) => (
                <ChangeItem
                  key={commit.id}
                  commit={commit}
                  conflicts={request.conflicts}
                  hasMerged={request.hasMerged}
                />
              ))}
            </Stack>
          </Card>
        </Stack>
      </DetailLayout>
    </Stack>
  );
};

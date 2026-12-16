import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge, Count } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import { ApprovalPolicyType } from "@app/hooks/api/approvalPolicies/types";
import {
  SignerRequestStatus,
  type TSignerRequest,
  type TSignerRequestStatusFilter
} from "@app/hooks/api/signers/types";

import { failed } from "../../access/toast";
import { Muted, RESTRICTED } from "../../access/ui";
import { ApprovalSteps } from "../../components/approval-steps";
import { NoExpiry } from "../../components/no-expiry";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo } from "../../links";
import { dateOnly, memberLabel, SIGNERS_PAGE_SIZE } from "../CodeSigningPage/signer-shared";
import { SignerPolicySheet } from "./policy-sheet";
import { SignerRequestSheet } from "./request-sheet";

const FILTERS: { value: TSignerRequestStatusFilter; label: string }[] = [
  { value: "pending", label: "待处理" },
  { value: "approved", label: "启用" },
  { value: "expired", label: "已过期" },
  { value: "revoked", label: "已撤销" }
];

const STATUS: Record<string, { label: string; tone: "warn" | "ok" | "bad" | "outline" }> = {
  [SignerRequestStatus.Pending]: { label: "待处理", tone: "warn" },
  [SignerRequestStatus.Approved]: { label: "启用", tone: "ok" },
  [SignerRequestStatus.Cancelled]: { label: "已撤销", tone: "bad" },
  [SignerRequestStatus.Rejected]: { label: "已拒绝", tone: "bad" },
  [SignerRequestStatus.Expired]: { label: "已过期", tone: "outline" }
};

const compactDuration = (ms: number) => {
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

const fullTime = (value: string) => format(new Date(value), "MMM d, yyyy 'at' h:mm a");

const expiryOf = (request: TSignerRequest) => {
  if (request.status === SignerRequestStatus.Pending) return { label: "等待审批" };
  if (!request.grantStatus) return undefined;
  const access = request.accessStatus ?? request.status;
  const windowEnded =
    Boolean(request.expiresAt) && new Date(request.expiresAt!).getTime() <= Date.now();
  const max = request.maxSignings ?? null;
  const left = max != null ? Math.max(0, max - (request.usedSignings ?? 0)) : null;
  const usage =
    left != null && max != null
      ? `${left} of ${max} signing${max === 1 ? "" : "s"} left`
      : "Unlimited signings";
  if (
    access === SignerRequestStatus.Cancelled ||
    (request.grantStatus === "expired" && !windowEnded)
  )
    return {
      label: access === SignerRequestStatus.Cancelled ? "授权已撤销" : "授权已过期",
      usage,
      tooltip: request.expiresAt ? fullTime(request.expiresAt) : "授权已失效"
    };
  if (!request.expiresAt) return { label: <NoExpiry />, usage };
  const diff = new Date(request.expiresAt).getTime() - Date.now();
  return {
    label:
      diff < 0 ? `已过期 ${compactDuration(-diff)}` : `将在 ${compactDuration(diff)} 后过期`,
    usage,
    tooltip: fullTime(request.expiresAt)
  };
};

const RevokeRequestDialog = ({
  signerId,
  target,
  onClose
}: {
  signerId: string;
  target?: TSignerRequest;
  onClose: () => void;
}) => {
  const revoke = useV4Adapter("codeSigning").useRevokeSignerRequest();
  const [pending, setPending] = useState(false);
  const isPending = target?.status === SignerRequestStatus.Pending;
  return (
    <AlertDialog open={Boolean(target)} onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent tone="danger" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isPending ? "取消待处理的请求？" : "确定要吊销当前有效的审批吗？"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isPending
              ? "请求已取消，该成员无法再基于此请求进行签名。他们可随时重新发起请求。"
              : "该审批将立即吊销，其下的所有剩余签名操作均会被阻止。再次签名需要新的审批。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>保留</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              if (!target) return;
              setPending(true);
              try {
                await revoke.mutateAsync({ signerId, requestId: target.id });
              } catch (error) {
                failed(
                  isPending ? "Couldn't cancel the request" : "Couldn't revoke the approval",
                  error
                );
                return;
              } finally {
                setPending(false);
              }
              onClose();
            }}
          >
            {isPending ? "取消请求" : "撤销批准"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const PolicyCard = ({
  signerId,
  canManagePolicy,
  standalone
}: {
  signerId: string;
  canManagePolicy: boolean;
  standalone?: boolean;
}) => {
  const adapter = useV4Adapter("codeSigning");
  const { data: policy } = adapter.useSignerPolicy(signerId);
  const users = adapter.useSignerMembers({ signerId, kind: "user" });
  const groups = adapter.useSignerMembers({ signerId, kind: "group" });
  const [editing, setEditing] = useState(false);
  const labels = new Map(
    [...(users.data?.memberships ?? []), ...(groups.data?.memberships ?? [])].map((member) => [
      member.actorUserId ?? member.actorGroupId ?? "",
      memberLabel(member)
    ])
  );
  const reason = canManagePolicy
    ? undefined
    : "Requires the Manage policy permission on this signer";
  const sheet = (
    <SignerPolicySheet
      open={editing}
      signerId={signerId}
      policy={policy}
      onClose={() => setEditing(false)}
    />
  );

  if (!policy?.hasSteps)
    return (
      <Card variant="framed" title={standalone ? "审批" : "审批策略"}>
        <EmptyState
          size="sm"
          icon="shield"
          title="无审批策略"
          description="在添加审批人之前，任意成员均可直接签名。"
          actions={
            <Button
              variant="outline"
              icon="plus"
              disabledReason={reason}
              onClick={() => setEditing(true)}
            >
              添加策略
            </Button>
          }
        />
        {sheet}
      </Card>
    );

  return (
    <Card
      variant="framed"
      title="审批策略"
      action={
        <Button
          variant="ghost"
          size="sm"
          aria-label="编辑审批策略"
          disabledReason={reason}
          onClick={() => setEditing(true)}
        >
          编辑
        </Button>
      }
    >
      <Stack gap={16}>
        <DataList
          variant="props"
          density="compact"
          items={[
            [
              "Max signings",
              policy.constraints.maxSignings ?? <Muted key="unlimited">无限</Muted>
            ],
            [
              "Max window",
              policy.constraints.maxWindowDuration ?? <Muted key="none">无限制</Muted>
            ]
          ]}
        />
        <ApprovalSteps
          steps={policy.steps.map((step, index) => ({
            id: String(step.stepNumber ?? index + 1),
            name: step.name,
            requiredApprovals: step.requiredApprovals,
            approvers: step.approvers.map((approver) => ({
              id: approver.id,
              kind: approver.type,
              name: labels.get(approver.id) ?? `${approver.id.slice(0, 8)}...`
            }))
          }))}
        />
      </Stack>
      {sheet}
    </Card>
  );
};

const requesterMedia =
  (requester: (request: TSignerRequest) => { kind: string }) => (request: TSignerRequest) => (
    <Icon name={requester(request).kind === "identity" ? "machine" : "user"} />
  );

const RequestsCard = ({
  orgId,
  signerId,
  canPreApprove,
  canRequestSign,
  hasPolicy
}: {
  orgId: string;
  signerId: string;
  canPreApprove: boolean;
  canRequestSign: boolean;
  hasPolicy: boolean;
}) => {
  const go = useGo();
  const adapter = useV4Adapter("codeSigning");
  const [filters, setFilters] = useState<TSignerRequestStatusFilter[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize(
    "pkiSignerApprovalsTable",
    SIGNERS_PAGE_SIZE
  );
  const [sheet, setSheet] = useState<"request" | "pre-approve">();
  const [revoking, setRevoking] = useState<TSignerRequest>();
  const { data, isPending, error } = adapter.useSignerRequests({
    signerId,
    statuses: filters.length ? filters : undefined,
    offset: (page - 1) * pageSize,
    limit: pageSize
  });
  const users = adapter.useEffectiveSignerMembers({ signerId, kind: "user" });
  const identities = adapter.useEffectiveSignerMembers({ signerId, kind: "identity" });
  const names = new Map<string, { label: string; kind: "user" | "identity" }>();
  (users.data?.members ?? []).forEach((member) => {
    if (member.actorUserId)
      names.set(member.actorUserId, {
        label:
          member.details?.name ||
          member.details?.username ||
          member.details?.email ||
          member.actorUserId,
        kind: "user"
      });
  });
  (identities.data?.members ?? []).forEach((member) => {
    if (member.actorIdentityId)
      names.set(member.actorIdentityId, {
        label: member.details?.name || member.actorIdentityId,
        kind: "identity"
      });
  });
  const requester = (request: TSignerRequest) => {
    const id = request.requesterId ?? request.machineIdentityId;
    const known = id ? names.get(id) : undefined;
    return {
      label: known?.label ?? (request.requesterName || id || "未知"),
      kind: known?.kind ?? (request.machineIdentityId ? "identity" : "user")
    };
  };
  const rows = data?.requests ?? [];
  const total = data?.totalCount ?? 0;
  const href = (request: TSignerRequest) =>
    orgHref(
      orgId,
      `/cert-manager/approvals/${request.id}?policyType=${ApprovalPolicyType.CertCodeSigning}&signerId=${signerId}`
    );

  const columns: DataTableColumn<TSignerRequest>[] = [
    {
      id: "member",
      header: "成员",
      primary: true,
      grow: true,
      minWidth: 220,
      text: (request) => requester(request).label,
      secondary: (request) => request.justification || undefined,
      media: requesterMedia(requester),
      render: (request) => (
        <RowLink link={go.link(href(request))}>{requester(request).label}</RowLink>
      )
    },
    {
      id: "status",
      header: "状态",
      width: 120,
      render: (request) => {
        const status = STATUS[request.accessStatus ?? request.status] ?? {
          label: request.status,
          tone: "outline" as const
        };
        return (
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
        );
      }
    },
    {
      id: "when",
      header: "时间",
      width: 140,
      render: (request) => (
        <Tooltip content={format(new Date(request.createdAt), "MMM d, yyyy 'at' h:mm:ss a")}>
          <span>{dateOnly(request.createdAt)}</span>
        </Tooltip>
      )
    },
    {
      id: "expires",
      header: "到期",
      width: 200,
      render: (request) => {
        const expiry = expiryOf(request);
        if (!expiry) return null;
        const label = <span>{expiry.label}</span>;
        return expiry.tooltip ? <Tooltip content={expiry.tooltip}>{label}</Tooltip> : label;
      },
      secondary: (request) => expiryOf(request)?.usage
    }
  ];

  let primaryAction;
  if (hasPolicy && canPreApprove)
    primaryAction = (
      <Button variant="outline" onClick={() => setSheet("pre-approve")}>
        预审批签名
      </Button>
    );
  else if (hasPolicy && canRequestSign)
    primaryAction = (
      <Button variant="outline" onClick={() => setSheet("request")}>
        请求签名
      </Button>
    );

  let emptyDescription = "Requests appear here once someone opens one.";
  if (!hasPolicy)
    emptyDescription =
      "There's no approval policy, so any member can sign directly without a request.";
  else if (canRequestSign) emptyDescription = "Open a request to sign to get started.";

  return (
    <Card
      variant="framed"
      title="请求"
      flush
      action={
        <Inline gap={8} align="center">
          {primaryAction}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" aria-label="按状态筛选请求">
                <Icon name="funnel" />
                {filters.length > 0 && <Count tone="ink">{filters.length}</Count>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>状态</DropdownMenuLabel>
              {FILTERS.map((filter) => (
                <DropdownMenuCheckboxItem
                  key={filter.value}
                  checked={filters.includes(filter.value)}
                  onSelect={(event) => {
                    event.preventDefault();
                    setPage(1);
                    setFilters((current) =>
                      current.includes(filter.value)
                        ? current.filter((entry) => entry !== filter.value)
                        : [...current, filter.value]
                    );
                  }}
                >
                  {filter.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </Inline>
      }
    >
      <DataTable
        label="签名请求"
        rows={rows}
        columns={columns}
        loading={isPending && !error}
        getRowId={(request) => request.id}
        rowLabel={(request) => requester(request).label}
        empty={
          filters.length ? (
            <NoResultsState filters onClear={() => setFilters([])} />
          ) : (
            <EmptyState
              size="sm"
              icon="inbox"
              title={hasPolicy ? "暂无请求" : "无审批策略"}
              description={emptyDescription}
            />
          )
        }
        rowActions={{
          renderMenu: (request) => {
            const access = request.accessStatus ?? request.status;
            const isActive =
              access === SignerRequestStatus.Pending || access === SignerRequestStatus.Approved;
            let blocked: string | undefined;
            if (!isActive) blocked = "This request is no longer active";
            else if (!canPreApprove) blocked = RESTRICTED;
            return (
              <DropdownMenuItem
                variant="destructive"
                disabledReason={blocked}
                onSelect={() => setRevoking(request)}
              >
                <Icon name="x" />
                {request.status === SignerRequestStatus.Pending
                  ? "取消请求"
                  : "撤销批准"}
              </DropdownMenuItem>
            );
          }
        }}
        persistentStatus={total ? `${total} ${total === 1 ? "request" : "requests"}` : undefined}
        pagination={
          showPagination(total) ? (
            <Pagination
              label="请求页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={total}
              pageSize={pageSize}
              pageSizeOptions={[25, 50, 100]}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      <SignerRequestSheet signerId={signerId} mode={sheet} onClose={() => setSheet(undefined)} />
      <RevokeRequestDialog
        signerId={signerId}
        target={revoking}
        onClose={() => setRevoking(undefined)}
      />
    </Card>
  );
};

export const ApprovalsTab = ({
  orgId,
  signerId,
  canManagePolicy,
  canPreApprove,
  canRequestSign
}: {
  orgId: string;
  signerId: string;
  canManagePolicy: boolean;
  canPreApprove: boolean;
  canRequestSign: boolean;
}) => {
  const adapter = useV4Adapter("codeSigning");
  const { data: policy, isPending: policyPending } = adapter.useSignerPolicy(signerId);
  const { data: requests, isPending: requestsPending } = adapter.useSignerRequests({
    signerId,
    offset: 0,
    limit: SIGNERS_PAGE_SIZE
  });
  if (policyPending || requestsPending) return <Loader label="正在加载审批" />;
  if (!policy?.hasSteps && requests?.totalCount === 0)
    return <PolicyCard signerId={signerId} canManagePolicy={canManagePolicy} standalone />;
  return (
    <DetailLayout
      asideLabel="Approval policy"
      aside={<PolicyCard signerId={signerId} canManagePolicy={canManagePolicy} />}
    >
      <RequestsCard
        orgId={orgId}
        signerId={signerId}
        canPreApprove={canPreApprove}
        canRequestSign={canRequestSign}
        hasPolicy={Boolean(policy?.hasSteps)}
      />
    </DetailLayout>
  );
};

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { FilterIcon, MessageSquareTextIcon, XIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  PageLoader,
  Pagination,
  RowLink,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getInstancePinningLink } from "@app/helpers/project";
import { ApprovalPolicyType } from "@app/hooks/api/approvalPolicies";
import {
  SIGNER_TABLE_PAGE_SIZE,
  SignerRequestStatus,
  TSignerRequest,
  useGetSignerPolicy,
  useListEffectiveSignerMembers,
  useListSignerMembers,
  useListSignerRequests
} from "@app/hooks/api/signers";

import { PreApproveSigningSheet } from "../PreApproveSigningSheet";
import { RequestToSignSheet } from "../RequestToSignSheet";
import { ExpiresCell } from "./ExpiresCell";
import { KindIcon } from "./KindIcon";
import { RevokeRequestDialog } from "./RevokeRequestDialog";
import {
  FILTER_OPTIONS,
  FilterStatus,
  labelForIdentity,
  labelForUser,
  MemberDescriptor,
  statusLabel,
  statusVariant
} from "./types";

type Props = {
  signerId: string;
  canPreApprove: boolean;
  canRequestSign: boolean;
};

export const SignerRequestsTab = ({ signerId, canPreApprove, canRequestSign }: Props) => {
  const { currentProject } = useProject();
  const [statusFilters, setStatusFilters] = useState<Set<FilterStatus>>(new Set());
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [isPreApproveOpen, setIsPreApproveOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(SIGNER_TABLE_PAGE_SIZE);
  const [revokeTarget, setRevokeTarget] = useState<TSignerRequest | null>(null);

  const toggleStatusFilter = (status: FilterStatus) => {
    setStatusFilters((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  };
  const isTableFiltered = statusFilters.size > 0;

  const statusesParam = useMemo(
    () => (statusFilters.size ? Array.from(statusFilters) : undefined),
    [statusFilters]
  );
  const { data, isLoading } = useListSignerRequests({
    signerId,
    statuses: statusesParam,
    offset: (page - 1) * perPage,
    limit: perPage
  });
  const requests = data?.requests ?? [];
  const totalCount = data?.totalCount ?? 0;
  const users = useListSignerMembers({ signerId, kind: "user" });
  const identities = useListSignerMembers({ signerId, kind: "identity" });
  const effectiveUsers = useListEffectiveSignerMembers({ signerId, kind: "user" });
  const effectiveIdentities = useListEffectiveSignerMembers({ signerId, kind: "identity" });
  const { data: policy } = useGetSignerPolicy(signerId);
  const hasPolicy = policy?.hasSteps ?? false;

  const userIndex = useMemo(() => {
    const map = new Map<string, MemberDescriptor>();
    (effectiveUsers.data?.members ?? []).forEach((m) => {
      if (!m.actorUserId) return;
      const label = m.details?.name || m.details?.username || m.details?.email || m.actorUserId;
      map.set(m.actorUserId, { label, kind: "user" });
    });
    (users.data?.memberships ?? []).forEach((m) => {
      if (m.actorUserId && !map.has(m.actorUserId)) map.set(m.actorUserId, labelForUser(m));
    });
    return map;
  }, [users.data, effectiveUsers.data]);

  const identityIndex = useMemo(() => {
    const map = new Map<string, MemberDescriptor>();
    (effectiveIdentities.data?.members ?? []).forEach((m) => {
      if (!m.actorIdentityId) return;
      map.set(m.actorIdentityId, {
        label: m.details?.name || m.actorIdentityId,
        kind: "identity"
      });
    });
    (identities.data?.memberships ?? []).forEach((m) => {
      if (m.actorIdentityId && !map.has(m.actorIdentityId))
        map.set(m.actorIdentityId, labelForIdentity(m));
    });
    return map;
  }, [identities.data, effectiveIdentities.data]);

  const resolveMember = (req: TSignerRequest): MemberDescriptor => {
    if (req.requesterId) {
      return (
        userIndex.get(req.requesterId) ?? {
          label: req.requesterName || req.requesterId,
          kind: "user"
        }
      );
    }
    if (req.machineIdentityId) {
      return (
        identityIndex.get(req.machineIdentityId) ?? {
          label: req.requesterName || req.machineIdentityId,
          kind: "identity"
        }
      );
    }
    return { label: req.requesterName || "未知", kind: "user" };
  };

  useEffect(() => {
    setPage(1);
  }, [statusFilters, perPage]);

  if (isLoading && !data) return <PageLoader />;

  return (
    <TooltipProvider>
      <Card>
        <CardHeader>
          <CardTitle>请求</CardTitle>
          <CardDescription>
            查看当前谁可以签名，以及过去发出的所有请求。
          </CardDescription>
          <CardAction>
            <div className="flex items-center gap-2">
              {hasPolicy &&
                (canPreApprove ? (
                  <Button variant="outline" onClick={() => setIsPreApproveOpen(true)}>
                    预审批签名
                  </Button>
                ) : (
                  canRequestSign && (
                    <Button variant="outline" onClick={() => setIsRequestOpen(true)}>
                      请求签名
                    </Button>
                  )
                ))}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    aria-label="筛选请求"
                    variant={isTableFiltered ? "project" : "outline"}
                    className={twMerge(isTableFiltered && "text-project")}
                  >
                    <FilterIcon />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={2}>
                  <DropdownMenuLabel>状态</DropdownMenuLabel>
                  {FILTER_OPTIONS.map((opt) => (
                    <DropdownMenuCheckboxItem
                      key={opt.value}
                      checked={statusFilters.has(opt.value)}
                      onSelect={(e) => {
                        e.preventDefault();
                        toggleStatusFilter(opt.value);
                      }}
                    >
                      {opt.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardAction>
        </CardHeader>
        <CardContent>
          {totalCount === 0 ? (
            <Empty className="border border-solid">
              <EmptyHeader>
                <EmptyTitle>{hasPolicy ? "暂无请求" : "无审批策略"}</EmptyTitle>
                <EmptyDescription>
                  {/* eslint-disable-next-line no-nested-ternary */}
                  {!hasPolicy
                    ? "未配置审批策略 —— 任何成员均可直接签名，无需请求审批。"
                    : canRequestSign
                      ? "发起签名请求即可开始使用。"
                      : "请求创建后将显示在此处。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>成员</TableHead>
                  <TableHead className="w-28">状态</TableHead>
                  <TableHead className="w-32">时间</TableHead>
                  <TableHead className="w-44">到期</TableHead>
                  <TableHead className="w-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((req: TSignerRequest) => {
                  const member = resolveMember(req);
                  const accessStatus = req.accessStatus ?? req.status;
                  const isRevocable =
                    accessStatus === SignerRequestStatus.Pending ||
                    accessStatus === SignerRequestStatus.Approved;
                  const created = new Date(req.createdAt);
                  return (
                    <TableRow
                      key={req.id}
                      className="group transition-colors hover:bg-surface-hover [&>td]:py-3"
                      linked
                    >
                      <TableCell isTruncatable>
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-raised">
                            <KindIcon kind={member.kind} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <RowLink
                              {...getInstancePinningLink(
                                currentProject.orgId,
                                currentProject,
                                `approvals/${req.id}`
                              )!}
                              search={
                                {
                                  policyType: ApprovalPolicyType.CertCodeSigning,
                                  signerId
                                } as never
                              }
                              className="text-foreground"
                            >
                              {member.label}
                            </RowLink>
                            {req.justification && (
                              <div className="mt-0.5 max-w-full text-xs text-muted">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span
                                      className="inline-flex max-w-full items-center gap-1 align-middle"
                                      aria-label={`原因：${req.justification}`}
                                    >
                                      <MessageSquareTextIcon
                                        className="size-3 shrink-0"
                                        aria-hidden
                                      />
                                      <span className="truncate">{req.justification}</span>
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-md break-words whitespace-pre-wrap">
                                    <span className="block text-[10px] tracking-wide text-muted uppercase">
                                      原因
                                    </span>
                                    {req.justification}
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(accessStatus)}>
                          {statusLabel(accessStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-accent">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">{format(created, "MMM d, yyyy")}</span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {format(created, "MMM d, yyyy 'at' h:mm:ss a")}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="text-accent">
                        <ExpiresCell req={req} />
                      </TableCell>
                      <TableCell data-row-interactive>
                        {isRevocable && canPreApprove && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <IconButton
                                variant="ghost"
                                size="xs"
                                onClick={() => setRevokeTarget(req)}
                                aria-label={
                                  req.status === SignerRequestStatus.Pending
                                    ? "取消待处理的请求"
                                    : "取消当前审批"
                                }
                                className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
                              >
                                <XIcon />
                              </IconButton>
                            </TooltipTrigger>
                            <TooltipContent>
                              {req.status === SignerRequestStatus.Pending
                                ? "取消待处理的请求"
                                : "取消当前审批"}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          {totalCount > 0 && (
            <Pagination
              count={totalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={setPerPage}
            />
          )}
        </CardContent>
      </Card>

      <RequestToSignSheet
        isOpen={isRequestOpen}
        onOpenChange={setIsRequestOpen}
        signerId={signerId}
      />
      <PreApproveSigningSheet
        isOpen={isPreApproveOpen}
        onOpenChange={setIsPreApproveOpen}
        signerId={signerId}
      />
      <RevokeRequestDialog
        signerId={signerId}
        target={revokeTarget}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      />
    </TooltipProvider>
  );
};

import { ReactNode, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import {
  BanIcon,
  ChevronDownIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  ServerIcon,
  TrashIcon,
  TriangleAlertIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  CopyButton,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  PageHeader,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultProxyActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { downloadTxtFile } from "@app/helpers/download";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useResetPageHelper } from "@app/hooks";
import {
  fetchAgentVaultProxyCa,
  isServiceHostsPolicy,
  useDeleteAgentVaultProxy,
  useListAgentVaultProxies,
  useRevokeAgentVaultProxyAccess,
  useRotateAgentVaultProxyToken
} from "@app/hooks/api/agentVault";
import { TAgentVaultProxy, TAgentVaultProxyToken } from "@app/hooks/api/agentVault/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";

import { AgentVaultDocsUrls } from "../agent-vault-docs-urls";
import { ProxyFormDialog } from "./components/ProxyFormDialog";
import { ProxyStatusBadge } from "./components/ProxyStatusBadge";
import { ProxyTokenDialog } from "./components/ProxyTokenDialog";

const allowedHostsOf = (proxy: TAgentVaultProxy) =>
  proxy.allowedHosts
    ? proxy.allowedHosts
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean)
    : [];

const TrafficPolicyCell = ({ proxy }: { proxy: TAgentVaultProxy }) => {
  const isServiceHostsOnly = isServiceHostsPolicy(proxy.trafficPolicy);
  const allowedHosts = isServiceHostsOnly ? allowedHostsOf(proxy) : [];

  const cell = (
    <span>
      {isServiceHostsOnly ? "仅限服务主机" : "任意主机"}
      {allowedHosts.length > 0 &&
        ` · ${allowedHosts.length} ${allowedHosts.length === 1 ? "exception" : "exceptions"}`}
    </span>
  );

  if (allowedHosts.length === 0) return cell;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{cell}</TooltipTrigger>
      <TooltipContent className="max-w-sm">
        <ul className="font-mono text-xs">
          {allowedHosts.map((host) => (
            <li key={host}>{host}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
};

const HeadWithHint = ({ hint, children }: { hint: string; children: ReactNode }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="cursor-help underline decoration-muted decoration-dotted underline-offset-4">
        {children}
      </span>
    </TooltipTrigger>
    <TooltipContent className="max-w-xs">{hint}</TooltipContent>
  </Tooltip>
);

enum SortColumn {
  Name = "name",
  Created = "createdAt"
}

const truncateFingerprint = (fingerprint: string) =>
  `${fingerprint.split(":").slice(0, 5).join(":")}…`;

export const AgentVaultProxiesPage = () => {
  const { projectId } = useProject();
  const { permission } = useProjectPermission();
  const canProxy = (action: ProjectPermissionAgentVaultProxyActions) =>
    permission.can(action, ProjectPermissionSub.AgentVaultProxies);
  const canCreateProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Create);
  // The list carries each proxy's settings only for those who can change them, as the server decides.
  const showsSettings = canProxy(ProjectPermissionAgentVaultProxyActions.Edit);
  const canIssueTokens = canProxy(ProjectPermissionAgentVaultProxyActions.IssueToken);
  const canRevokeProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Revoke);
  const canDeleteProxies = canProxy(ProjectPermissionAgentVaultProxyActions.Delete);
  const hasProxyActions = showsSettings || canIssueTokens || canRevokeProxies || canDeleteProxies;
  // Asked of the server on every click, never cached: the CA changes on rotation, and only the server can
  // refuse a proxy that serves its own CA.
  const downloadProxyCa = async (proxy: TAgentVaultProxy) => {
    try {
      const ca = await fetchAgentVaultProxyCa(proxy.id);
      downloadTxtFile(`${proxy.name}-ca.pem`, ca.certificate);
    } catch (error) {
      const message = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      createNotification({
        type: "error",
        text: message ?? "下载证书颁发机构失败"
      });
    }
  };

  const [sortColumn, setSortColumn] = useState(SortColumn.Created);
  const [sortDirection, setSortDirection] = useState<"ascending" | "descending">("descending");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(() =>
    getUserTablePreference("agentVaultProxiesTable", PreferenceKey.PerPage, 20)
  );

  const { data, isPending } = useListAgentVaultProxies(projectId, {
    orderBy: sortColumn,
    orderDirection: sortDirection === "ascending" ? "asc" : "desc",
    limit: perPage,
    offset: (page - 1) * perPage
  });

  const displayed = data?.proxies ?? [];
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });
  const deleteProxy = useDeleteAgentVaultProxy(projectId);
  const revokeProxy = useRevokeAgentVaultProxyAccess(projectId);
  const rotateProxyToken = useRotateAgentVaultProxyToken(projectId);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  useAgentVaultCreateIntent(() => setIsCreateOpen(true), canCreateProxies);
  const [proxyToEdit, setProxyToEdit] = useState<TAgentVaultProxy | null>(null);
  const [proxyToDelete, setProxyToDelete] = useState<TAgentVaultProxy | null>(null);
  const [proxyToRevoke, setProxyToRevoke] = useState<TAgentVaultProxy | null>(null);
  const [proxyToRotate, setProxyToRotate] = useState<TAgentVaultProxy | null>(null);
  const [proxyToken, setProxyToken] = useState<TAgentVaultProxyToken | null>(null);

  const handleSort = (column: SortColumn, direction: "ascending" | "descending" | "none") => {
    setPage(1);
    if (direction === "none") {
      setSortColumn(SortColumn.Created);
      setSortDirection("descending");
      return;
    }
    setSortColumn(column);
    setSortDirection(direction);
  };

  const sortIconClassName = (column: SortColumn) =>
    twMerge(
      "size-3 transition-transform",
      sortColumn === column && sortDirection === "descending" && "rotate-180",
      sortColumn !== column && "opacity-30"
    );

  const handleDelete = async () => {
    try {
      if (!proxyToDelete) return;
      await deleteProxy.mutateAsync(proxyToDelete.id);
      createNotification({ text: `已删除代理“${proxyToDelete.name}”`, type: "success" });
      setProxyToDelete(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const handleRevoke = async () => {
    if (!proxyToRevoke) return;

    try {
      await revokeProxy.mutateAsync(proxyToRevoke.id);
      createNotification({ text: `已吊销代理“${proxyToRevoke.name}”`, type: "success" });
      setProxyToRevoke(null);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const handleRotate = async () => {
    if (!proxyToRotate) return;

    try {
      const result = await rotateProxyToken.mutateAsync(proxyToRotate.id);
      setProxyToRotate(null);
      setProxyToken(result);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="代理" />
      <PageHeader
        scope={ProjectType.AgentVault}
        icon={ServerIcon}
        title="代理"
        description="管理您的 Agent 请求所经过的代理。"
      />

      <Card>
        <CardHeader>
          <CardTitle>
            代理
            <DocumentationLinkBadge href={AgentVaultDocsUrls.proxies} />
          </CardTitle>
          <CardDescription>智能体会将其 HTTP 流量指向其中之一。</CardDescription>
          {canCreateProxies && (
            <CardAction>
              <Button variant="av" onClick={() => setIsCreateOpen(true)}>
                <PlusIcon />
                创建代理
              </Button>
            </CardAction>
          )}
        </CardHeader>

        {!isPending && totalCount === 0 ? (
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>暂无代理</EmptyTitle>
                <EmptyDescription>
                  创建代理并在 Agent 流量离开您网络的位置启动它。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead
                  isTruncatable
                  className="w-2/5"
                  sortDirection={sortColumn === SortColumn.Name ? sortDirection : "none"}
                  onSortChange={(direction) => handleSort(SortColumn.Name, direction)}
                >
                  名称
                  <ChevronDownIcon className={sortIconClassName(SortColumn.Name)} />
                </TableHead>
                <TableHead>状态</TableHead>
                {showsSettings && (
                  <TableHead>
                    <HeadWithHint hint="Which hosts an agent may reach through this proxy.">
                      流量策略
                    </HeadWithHint>
                  </TableHead>
                )}
                <TableHead>
                  <HeadWithHint hint="Pass it to infisical agent-vault run --ca-fingerprint so the agent refuses any proxy but this one.">
                    证书颁发机构
                  </HeadWithHint>
                </TableHead>
                {showsSettings && (
                  <TableHead
                    sortDirection={sortColumn === SortColumn.Created ? sortDirection : "none"}
                    onSortChange={(direction) => handleSort(SortColumn.Created, direction)}
                  >
                    已创建
                    <ChevronDownIcon className={sortIconClassName(SortColumn.Created)} />
                  </TableHead>
                )}
                <TableHead variant="action" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 3 }).map((_, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <TableRow key={`proxy-skeleton-${index}`}>
                    {Array.from({ length: showsSettings ? 6 : 4 }).map((__, cell) => (
                      // eslint-disable-next-line react/no-array-index-key
                      <TableCell key={`proxy-skeleton-${index}-${cell}`}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!isPending &&
                displayed.map((proxy) => (
                  <TableRow key={proxy.id}>
                    <TableCell isTruncatable className="min-w-64">
                      <div className="flex items-center gap-2.5">
                        <span className="truncate" title={proxy.name}>
                          {proxy.name}
                        </span>
                        {proxy.description && (
                          <span
                            className="min-w-0 flex-1 truncate text-sm text-muted"
                            title={proxy.description}
                          >
                            {proxy.description}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <ProxyStatusBadge proxy={proxy} />
                    </TableCell>
                    {showsSettings && (
                      <TableCell>
                        <TrafficPolicyCell proxy={proxy} />
                      </TableCell>
                    )}
                    <TableCell>
                      {proxy.rootCaFingerprint ? (
                        <div className="flex items-center gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="font-mono text-xs">
                                {truncateFingerprint(proxy.rootCaFingerprint)}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>{proxy.rootCaFingerprint}</TooltipContent>
                          </Tooltip>
                          <CopyButton
                            value={proxy.rootCaFingerprint}
                            ariaLabel="Copy certificate authority fingerprint"
                            variant="ghost"
                            size="xs"
                          />
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <IconButton
                                aria-label="下载证书颁发机构"
                                variant="ghost"
                                size="xs"
                                onClick={() => downloadProxyCa(proxy)}
                              >
                                <DownloadIcon />
                              </IconButton>
                            </TooltipTrigger>
                            <TooltipContent>下载证书颁发机构</TooltipContent>
                          </Tooltip>
                        </div>
                      ) : (
                        <span className="text-muted">&mdash;</span>
                      )}
                    </TableCell>
                    {showsSettings && (
                      <TableCell>
                        {proxy.createdAt ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-sm">
                                {format(new Date(proxy.createdAt), "MMM d, yyyy")}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {format(new Date(proxy.createdAt), "MMM d, yyyy h:mm a")}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-muted">&mdash;</span>
                        )}
                      </TableCell>
                    )}
                    <TableCell variant="action">
                      {hasProxyActions && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton variant="ghost" size="xs" aria-label="打开代理操作">
                              <MoreHorizontalIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent sideOffset={2} align="end">
                            {showsSettings && (
                              <DropdownMenuItem onClick={() => setProxyToEdit(proxy)}>
                                <PencilIcon />
                                编辑设置
                              </DropdownMenuItem>
                            )}
                            {canIssueTokens && (
                              <DropdownMenuItem onClick={() => setProxyToRotate(proxy)}>
                                <RefreshCwIcon />
                                轮换代理令牌
                              </DropdownMenuItem>
                            )}
                            {canRevokeProxies && (
                              <DropdownMenuItem
                                variant="danger"
                                onClick={() => setProxyToRevoke(proxy)}
                              >
                                <BanIcon />
                                撤销访问
                              </DropdownMenuItem>
                            )}
                            {canDeleteProxies && (
                              <DropdownMenuItem
                                variant="danger"
                                onClick={() => setProxyToDelete(proxy)}
                              >
                                <TrashIcon />
                                删除
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        )}

        {totalCount > 0 && (
          <CardContent className="-mt-5 pt-0">
            <Pagination
              count={totalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={(newPerPage) => {
                setPerPage(newPerPage);
                setPage(1);
                setUserTablePreference("agentVaultProxiesTable", PreferenceKey.PerPage, newPerPage);
              }}
            />
          </CardContent>
        )}
      </Card>

      <ProxyFormDialog
        isOpen={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreated={setProxyToken}
      />

      <ProxyFormDialog
        isOpen={Boolean(proxyToEdit)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setProxyToEdit(null);
        }}
        proxy={proxyToEdit ?? undefined}
      />

      <ProxyTokenDialog
        proxyToken={proxyToken}
        onOpenChange={(isOpen) => {
          if (!isOpen) setProxyToken(null);
        }}
      />

      <AlertDialog
        open={Boolean(proxyToRotate)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setProxyToRotate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <TriangleAlertIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>轮换令牌 "{proxyToRotate?.name}&quot;</AlertDialogTitle>
            <AlertDialogDescription>
              当前令牌将会失效，且代理将获取新的证书颁发机构。请使用新令牌重启代理。固定了代理指纹的 Agent 需要更新为新指纹。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={rotateProxyToken.isPending}
              onClick={async (event) => {
                event.preventDefault();
                await handleRotate();
              }}
            >
              轮换
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmationAlertDialog
        isOpen={Boolean(proxyToRevoke)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setProxyToRevoke(null);
        }}
        title={`吊销“${proxyToRevoke?.name}”`}
        description="代理将停止向请求添加凭据。如需恢复，请轮换其令牌。"
        confirmKey={proxyToRevoke?.name ?? ""}
        confirmLabel="Revoke Access"
        isPending={revokeProxy.isPending}
        onConfirm={handleRevoke}
      />

      <ConfirmationAlertDialog
        isOpen={Boolean(proxyToDelete)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setProxyToDelete(null);
        }}
        title={`删除“${proxyToDelete?.name}”`}
        description="代理将停止向请求添加凭据。此操作无法撤销。"
        confirmKey={proxyToDelete?.name ?? ""}
        isPending={deleteProxy.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
};

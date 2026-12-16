import { useState } from "react";
import { AlertCircleIcon, InfoIcon, MoreHorizontal, Search, UnplugIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PermissionDeniedBanner } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  FieldContent,
  FieldDescription,
  FieldTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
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
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { formatDateTime } from "@app/helpers/datetime";
import { getSecretsManagementAccessLevel } from "@app/helpers/oauthAccessLevels";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { TMcpConnection, useListMcpConnections, useRevokeMcpConnection } from "@app/hooks/api";
import { timeAgo } from "@app/lib/fn/date";

const getMemberName = ({ firstName, lastName, username, email }: TMcpConnection["user"]) =>
  [firstName, lastName].filter(Boolean).join(" ") || username || email || "Unknown member";

const RelativeTime = ({ date }: { date: string }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <button
        type="button"
        className="w-fit cursor-help rounded-sm bg-transparent p-0 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <time dateTime={date}>{timeAgo(new Date(date), new Date())}</time>
      </button>
    </TooltipTrigger>
    <TooltipContent>{formatDateTime({ timestamp: date })}</TooltipContent>
  </Tooltip>
);

export const OrgMcpConnections = () => {
  const { currentOrg } = useOrganization();
  const { permission } = useOrgPermission();
  const canManageConnections = permission.can(
    OrgPermissionActions.Edit,
    OrgPermissionSubjects.Settings
  );
  const { page, setPage, perPage, setPerPage, offset, search, setSearch, debouncedSearch } =
    usePagination("lastUsedAt", { initPerPage: 10 });
  // Kept after the dialog closes so its text doesn't empty out while it animates away.
  const [connectionToRevoke, setConnectionToRevoke] = useState<TMcpConnection | null>(null);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);

  const { data, isPending, isPlaceholderData, isError, refetch } = useListMcpConnections(
    { orgId: currentOrg.id, offset, limit: perPage, search: debouncedSearch },
    { enabled: canManageConnections }
  );
  const { mutate: revokeConnection, isPending: isRevoking } = useRevokeMcpConnection();

  const { connections = [], totalCount = 0 } = data ?? {};
  useResetPageHelper({ totalCount, offset, setPage });

  // A page past the end, such as after revoking the last connection on it, comes back empty with a count of 0, and stays
  // on screen as placeholder data while the first page loads. Both show as loading, not as an organization with no
  // connections.
  const isLoading = isPending || (connections.length === 0 && (offset > 0 || isPlaceholderData));
  const hasNoConnections = !isLoading && totalCount === 0 && !debouncedSearch;

  const revokeMemberName = connectionToRevoke ? getMemberName(connectionToRevoke.user) : "";

  const openRevokeDialog = (connection: TMcpConnection) => {
    setConnectionToRevoke(connection);
    setIsRevokeOpen(true);
  };

  // The dialog closes on failure too: the app-wide handler shows the error, and the usual one, a connection another
  // admin already revoked, leaves nothing to retry.
  const onRevoke = (connection: TMcpConnection) =>
    revokeConnection(
      { orgId: currentOrg.id, connectionId: connection.id },
      {
        onSuccess: () =>
          createNotification({
            text: `已吊销 ${getMemberName(connection.user)} 的 ${connection.clientName}`,
            type: "success"
          }),
        onSettled: () => setIsRevokeOpen(false)
      }
    );

  const renderConnections = () => {
    if (!canManageConnections)
      return (
        <PermissionDeniedBanner
          missing={[
            {
              action: OrgPermissionActions.Edit,
              subject: OrgPermissionSubjects.Settings,
              scope: "org"
            }
          ]}
        />
      );

    if (isError) {
      return (
        <Alert variant="danger">
          <AlertCircleIcon />
          <AlertTitle>无法加载连接</AlertTitle>
          <AlertDescription>
            <p>请检查您的网络并重试。</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              重试
            </Button>
          </AlertDescription>
        </Alert>
      );
    }

    if (hasNoConnections) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>暂无 MCP 连接</EmptyTitle>
            <EmptyDescription>
              成员授权 MCP 客户端后，连接将显示在此处。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <>
        {!currentOrg.mcpEnabled && !isLoading && (
          <Alert variant="info">
            <InfoIcon />
            <AlertDescription>
              MCP 访问已关闭，因此这些客户端无法运行工具。连接会予以保留，重新开启 MCP 访问后即可恢复使用。
            </AlertDescription>
          </Alert>
        )}
        <InputGroup>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="按成员、邮箱或客户端搜索"
            aria-label="搜索 MCP 连接"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
        {!isLoading && connections.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未找到连接</EmptyTitle>
              <EmptyDescription>请尝试其他成员名称、电子邮箱或客户端。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>成员</TableHead>
                  <TableHead>客户端</TableHead>
                  <TableHead>访问级别</TableHead>
                  <TableHead>已授权</TableHead>
                  <TableHead>上次使用</TableHead>
                  <TableHead className="w-px">
                    <span className="sr-only">操作</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading &&
                  Array.from({ length: 3 }).map((_, index) => (
                    <TableRow key={`mcp-connection-skeleton-${index + 1}`}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!isLoading &&
                  connections.map((connection) => {
                    const memberName = getMemberName(connection.user);
                    const accessLevel = getSecretsManagementAccessLevel(connection.scopes);
                    return (
                      <TableRow key={connection.id}>
                        <TableCell>
                          <div className="flex min-w-40 flex-col">
                            <span className="flex items-center gap-1.5 leading-5 font-medium">
                              {memberName}
                              {!connection.isOrgMember && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge variant="neutral">非成员</Badge>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs">
                                    此成员已从组织中移除。其客户端无法运行工具，但如果将其重新添加则会恢复正常。如需彻底终止，请吊销该连接。
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </span>
                            {connection.user.email && connection.user.email !== memberName && (
                              <span className="text-xs leading-4 text-muted">
                                {connection.user.email}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex min-w-40 flex-col">
                            <span className="leading-5">{connection.clientName}</span>
                            {connection.clientId && (
                              <span
                                className="max-w-64 truncate font-mono text-xs leading-4 text-muted"
                                title={connection.clientId}
                              >
                                {connection.clientId}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={accessLevel.badge.variant}>{accessLevel.title}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <RelativeTime date={connection.createdAt} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <RelativeTime date={connection.lastUsedAt} />
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton
                                variant="ghost"
                                size="xs"
                                aria-label={`${connection.clientName}（${memberName}）的操作`}
                              >
                                <MoreHorizontal />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                variant="danger"
                                onClick={() => openRevokeDialog(connection)}
                              >
                                <UnplugIcon />
                                撤销连接
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
            {totalCount > 0 && (
              <Pagination
                count={totalCount}
                page={page}
                perPage={perPage}
                onChangePage={setPage}
                onChangePerPage={setPerPage}
              />
            )}
          </>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <FieldContent>
        <FieldTitle>
          连接
          {canManageConnections && !isLoading && !isError && (
            <Badge variant="neutral">{totalCount}</Badge>
          )}
        </FieldTitle>
        <FieldDescription>
          成员在此组织中已授权的 MCP 客户端，按最近使用时间排序。撤销授权将立即使该客户端退出登录。
        </FieldDescription>
      </FieldContent>

      {renderConnections()}

      <AlertDialog isPending={isRevoking} open={isRevokeOpen} onOpenChange={setIsRevokeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <UnplugIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              撤销 {connectionToRevoke?.clientName} 用于 {revokeMemberName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {connectionToRevoke?.clientName} 不再适用于 {revokeMemberName} 立即失效。其下一次工具调用和下一次令牌刷新都将失败。只要 MCP 访问处于开启状态，他们仍可重新连接。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                if (connectionToRevoke) onRevoke(connectionToRevoke);
              }}
            >
              撤销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

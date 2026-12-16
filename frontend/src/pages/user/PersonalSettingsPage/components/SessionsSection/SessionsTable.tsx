import { useState } from "react";
import { AlertCircleIcon, ServerIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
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
  AlertDialogTitle,
  AlertTitle,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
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
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { useGetMySessions, useRevokeMySessionById } from "@app/hooks/api";
import { timeAgo } from "@app/lib/fn/date";
import { formatSessionUserAgent } from "@app/lib/fn/string";

const formatLocalDateTime = (date: Date): string => {
  return date.toLocaleString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
};

const TABLE_PREFERENCE_NAME = "userSessionsTable";
const PER_PAGE_OPTIONS = [10, 20, 50];

export const SessionsTable = () => {
  const { page, setPage, perPage, setPerPage, offset } = usePagination("lastUsed", {
    initPerPage: getUserTablePreference(TABLE_PREFERENCE_NAME, PreferenceKey.PerPage, 10)
  });
  const { data, isPending, isError, refetch } = useGetMySessions({ offset, limit: perPage });
  const { sessions = [], totalCount = 0 } = data ?? {};
  useResetPageHelper({ totalCount, offset, setPage });
  // A page past the end is empty but has a count: show it as loading while the table steps back, not as "no sessions".
  const isLoading = isPending || (sessions.length === 0 && totalCount > 0);

  const { mutateAsync: revokeMySessionById, isPending: isRevoking } = useRevokeMySessionById();
  const [sessionToRevoke, setSessionToRevoke] = useState<{
    id: string;
    ip: string;
    browser: string;
  } | null>(null);

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference(TABLE_PREFERENCE_NAME, PreferenceKey.PerPage, newPerPage);
  };

  const handleSignOut = async (sessionId: string) => {
    try {
      await revokeMySessionById(sessionId);
      createNotification({
        text: "会话已注销。",
        type: "success"
      });
      setSessionToRevoke(null);
    } catch {
      createNotification({
        text: "注销会话失败。",
        type: "error"
      });
    }
  };

  if (isError) {
    return (
      <Alert variant="danger">
        <AlertCircleIcon />
        <AlertTitle>无法加载会话</AlertTitle>
        <AlertDescription>
          <p>请检查您的连接并重试。</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            重试
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!isLoading && totalCount === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ServerIcon />
          </EmptyMedia>
          <EmptyTitle>暂无活动会话</EmptyTitle>
          <EmptyDescription>
            登录后，浏览器和 CLI 会话将显示在此处。
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>IP 与会话 ID</TableHead>
            <TableHead>设备</TableHead>
            <TableHead>上次访问</TableHead>
            <TableHead className="w-px">
              <span className="sr-only">操作</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 3 }).map((_, index) => (
              <TableRow key={`session-skeleton-${index + 1}`}>
                {Array.from({ length: 4 }).map((__, cellIndex) => (
                  <TableCell key={`session-skeleton-cell-${cellIndex + 1}`}>
                    <Skeleton className="h-4 w-full max-w-36" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {sessions.map(({ id, createdAt, lastUsed, ip, userAgent }) => {
            const { os, browser } = formatSessionUserAgent(userAgent);
            const lastUsedDate = new Date(lastUsed);
            const createdAtDate = new Date(createdAt);

            return (
              <TableRow key={`session-${id}`}>
                <TableCell className="h-auto py-2">
                  <div className="flex min-w-44 flex-col">
                    <span className="text-sm leading-5 font-medium">{ip || "未知 IP"}</span>
                    <span
                      className="max-w-64 truncate font-mono text-xs leading-4 text-muted"
                      title={id}
                    >
                      {id}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="h-auto py-2">
                  <div className="flex flex-col">
                    <span className="text-sm leading-5 font-medium">
                      {os || "未知操作系统"}
                    </span>
                    <span className="text-xs leading-4 text-muted">
                      {browser || "未知浏览器"}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="h-auto py-2">
                  <div className="flex flex-col">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className="w-fit cursor-help rounded-sm bg-transparent p-0 text-left text-sm leading-5 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <time dateTime={lastUsedDate.toISOString()}>
                            {timeAgo(lastUsedDate, new Date())}
                          </time>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{formatLocalDateTime(lastUsedDate)}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className="w-fit cursor-help rounded-sm bg-transparent p-0 text-left text-xs leading-4 text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <time dateTime={createdAtDate.toISOString()}>
                            已创建 {timeAgo(createdAtDate, new Date())}
                          </time>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{formatLocalDateTime(createdAtDate)}</TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>
                <TableCell className="h-auto py-2 text-right">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setSessionToRevoke({ id, ip, browser })}
                  >
                    退出登录
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {!isLoading && totalCount > 0 && (
        <Pagination
          count={totalCount}
          page={page}
          perPage={perPage}
          perPageList={PER_PAGE_OPTIONS}
          onChangePage={setPage}
          onChangePerPage={handlePerPageChange}
        />
      )}

      <AlertDialog
        open={sessionToRevoke !== null}
        onOpenChange={(open) => !open && !isRevoking && setSessionToRevoke(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要退出当前会话吗？</AlertDialogTitle>
            <AlertDialogDescription>
              {sessionToRevoke
                ? `来自 ${sessionToRevoke.ip || "an unknown IP"} 的 ${sessionToRevoke.browser || "unknown browser"} 会话将失去对您账户的访问权限。`
                : "此会话将失去对您账户的访问权限。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRevoking}>取消</AlertDialogCancel>
            <AlertDialogAction
              isPending={isRevoking}
              onClick={(event) => {
                event.preventDefault();
                if (sessionToRevoke) handleSignOut(sessionToRevoke.id);
              }}
            >
              退出登录
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

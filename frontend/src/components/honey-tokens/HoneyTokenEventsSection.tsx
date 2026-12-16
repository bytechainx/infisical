import { useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { ActivityIcon, AlertCircleIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  CopyButton,
  Empty,
  EmptyHeader,
  EmptyTitle,
  PageLoader,
  Pagination,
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
import { useGetHoneyTokenEvents } from "@app/hooks/api/honeyTokens/queries";

type Props = {
  honeyTokenId: string;
  projectId: string;
};

const DEFAULT_PER_PAGE = 25;

const UserAgentCell = ({ userAgent }: { userAgent?: string }) => {
  if (!userAgent) return <TableCell>—</TableCell>;

  return (
    <TableCell className="max-w-[150px]" isTruncatable>
      <div className="flex items-center gap-1">
        <span className="block truncate">{userAgent}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <CopyButton value={userAgent} ariaLabel="Copy user agent" className="shrink-0" />
          </TooltipTrigger>
          <TooltipContent>复制 User-Agent</TooltipContent>
        </Tooltip>
      </div>
    </TableCell>
  );
};

export const HoneyTokenEventsSection = ({ honeyTokenId, projectId }: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);

  const { data, isError, isPending, refetch } = useGetHoneyTokenEvents({
    honeyTokenId,
    projectId,
    offset: (page - 1) * perPage,
    limit: perPage
  });

  const events = data?.events;
  const totalCount = data?.totalCount ?? 0;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <ActivityIcon size={16} className="text-muted" />
        <p className="text-sm font-medium">事件</p>
        {totalCount > 0 && (
          <Badge variant="neutral" className="text-xs">
            {totalCount}
          </Badge>
        )}
      </div>

      {isPending && (
        <div className="flex min-h-24 items-center justify-center" role="status">
          <PageLoader />
          <span className="sr-only">正在加载蜜罐令牌事件</span>
        </div>
      )}

      {!isPending && isError && (
        <Alert variant="danger">
          <AlertCircleIcon />
          <AlertTitle>无法加载蜜罐令牌事件</AlertTitle>
          <AlertDescription>
            <p>请检查您的连接并重试。</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              重试
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!isPending && !isError && (!events || events.length === 0) && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>尚未记录任何事件</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}

      {!isPending && !isError && events && events.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>时间戳</TableHead>
              <TableHead>操作</TableHead>
              <TableHead>区域</TableHead>
              <TableHead>IP 地址</TableHead>
              <TableHead>用户代理</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => {
              const meta = event.metadata;
              const eventDate = meta?.eventTime
                ? new Date(meta.eventTime)
                : new Date(event.createdAt);

              return (
                <TableRow key={event.id}>
                  <TableCell className="whitespace-nowrap">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>{formatDistanceToNow(eventDate, { addSuffix: true })}</span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {format(eventDate, "MMMM do, yyyy 'at' h:mm:ss a")}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    {meta?.eventName ? <Badge variant="neutral">{meta.eventName}</Badge> : "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{meta?.awsRegion ?? "—"}</TableCell>
                  <TableCell>{meta?.sourceIp ?? "—"}</TableCell>
                  <UserAgentCell userAgent={meta?.userAgent} />
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {!isPending && !isError && totalCount > 0 && (
        <Pagination
          count={totalCount}
          page={page}
          perPage={perPage}
          onChangePage={setPage}
          onChangePerPage={(newPerPage) => {
            const totalPages = Math.ceil(totalCount / newPerPage);
            if (page > totalPages) setPage(totalPages);
            setPerPage(newPerPage);
          }}
          perPageList={[25, 50, 100]}
        />
      )}
    </div>
  );
};

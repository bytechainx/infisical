import { useState } from "react";
import { faSyncAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { format } from "date-fns";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Loader,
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
import { useGetScanHistory } from "@app/hooks/api";
import { getScanStatusBadge } from "@app/pages/cert-manager/pki-discovery-utils";

type Props = {
  discoveryId: string;
  onTriggerScan: () => void;
  isTriggerDisabled: boolean;
  isTriggerPending: boolean;
  isScanRunning: boolean;
  showRemovedInstallations: boolean;
};

const PER_PAGE_INIT = 10;
const SCAN_IN_FLIGHT_POLL_MS = 5000;

export const DiscoveryScanLogsSection = ({
  discoveryId,
  onTriggerScan,
  isTriggerDisabled,
  isTriggerPending,
  isScanRunning,
  showRemovedInstallations
}: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(PER_PAGE_INIT);

  const { data, isPending } = useGetScanHistory(
    {
      discoveryId,
      offset: (page - 1) * perPage,
      limit: perPage
    },
    { refetchInterval: isScanRunning ? SCAN_IN_FLIGHT_POLL_MS : false }
  );

  const scans = data?.scans || [];
  const totalCount = data?.totalCount || 0;

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>扫描运行记录</CardTitle>
            <CardDescription>扫描执行历史</CardDescription>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={onTriggerScan}
            isDisabled={isTriggerDisabled}
            isPending={isTriggerPending}
          >
            <FontAwesomeIcon icon={faSyncAlt} className="mr-1" />
            触发扫描
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isPending && (
          <div className="flex h-40 w-full items-center justify-center">
            <Loader />
          </div>
        )}
        {!isPending && scans.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>暂无扫描历史</EmptyTitle>
              <EmptyDescription>触发一次扫描以查看扫描历史记录</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && scans.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>已开始</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>目标</TableHead>
                  <TableHead>已找到的证书</TableHead>
                  <TableHead>安装</TableHead>
                  {showRemovedInstallations && <TableHead>已移除</TableHead>}
                  <TableHead>时长</TableHead>
                  <TableHead>消息</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scans.map((scan) => {
                  const duration =
                    scan.completedAt && scan.startedAt
                      ? (
                          (new Date(scan.completedAt).getTime() -
                            new Date(scan.startedAt).getTime()) /
                          1000
                        ).toFixed(1)
                      : null;

                  return (
                    <TableRow key={scan.id}>
                      <TableCell>
                        {format(new Date(scan.startedAt), "MMM dd, yyyy HH:mm:ss")}
                      </TableCell>
                      <TableCell>{getScanStatusBadge(scan.status)}</TableCell>
                      <TableCell>{scan.targetsScannedCount}</TableCell>
                      <TableCell>{scan.certificatesFoundCount}</TableCell>
                      <TableCell>{scan.installationsFoundCount}</TableCell>
                      {showRemovedInstallations && (
                        <TableCell>{scan.installationsRemovedCount}</TableCell>
                      )}
                      <TableCell>{duration !== null ? `${duration}s` : "-"}</TableCell>
                      <TableCell>
                        {scan.errorMessage ? (
                          <Tooltip hoverable delayDuration={50}>
                            <TooltipTrigger asChild>
                              <span className="cursor-help truncate text-warning">
                                {scan.errorMessage.length > 20
                                  ? `${scan.errorMessage.substring(0, 20)}...`
                                  : scan.errorMessage}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm">
                              <div className="max-h-40 overflow-y-auto py-1 text-xs break-words whitespace-normal">
                                {scan.errorMessage}
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {Boolean(totalCount) && (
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
      </CardContent>
    </Card>
  );
};

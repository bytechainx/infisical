import { format, formatDistanceStrict, formatDistanceToNowStrict } from "date-fns";
import {
  CheckIcon,
  CopyIcon,
  GitBranchIcon,
  HistoryIcon,
  MoreHorizontalIcon,
  RotateCwIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { SecretScanningScanStatusBadge } from "@app/components/secret-scanning";
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  SecretScanningScanStatus,
  SecretScanningScanType,
  TSecretScanningScanWithDetails
} from "@app/hooks/api/secretScanningV2";

type Props = {
  scan: TSecretScanningScanWithDetails;
};

export const SecretScanningScanRow = ({ scan }: Props) => {
  const {
    id,
    resourceName,
    createdAt,
    startedAt,
    completedAt,
    status,
    statusMessage,
    unresolvedFindings,
    resolvedFindings,
    type
  } = scan;
  const totalFindings = resolvedFindings + unresolvedFindings;
  const isHistorical = type === SecretScanningScanType.Historical;

  const handleCopyId = async () => {
    if (!(await copyToClipboardOrNotify(id))) return;
    createNotification({ text: "扫描 ID 已复制到剪贴板", type: "info" });
  };

  const renderStatus = () => {
    switch (status) {
      case SecretScanningScanStatus.Queued:
        return <Badge variant="neutral">排队中</Badge>;
      case SecretScanningScanStatus.Scanning:
        return (
          <Badge variant="info">
            <RotateCwIcon className="animate-spin" />
            运行中
          </Badge>
        );
      case SecretScanningScanStatus.Failed:
        return (
          <SecretScanningScanStatusBadge
            status={status}
            statusMessage={statusMessage}
            scannedAt={completedAt ?? createdAt}
          />
        );
      default:
        return (
          <Badge variant="success">
            <CheckIcon />
            已完成
          </Badge>
        );
    }
  };

  return (
    <TableRow>
      <TableCell isTruncatable>
        <div className="flex min-w-0 items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="neutral" isSquare>
                {isHistorical ? <HistoryIcon /> : <GitBranchIcon />}
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              {isHistorical
                ? "历史扫描：已扫描完整历史记录"
                : "实时扫描：已扫描新提交"}
            </TooltipContent>
          </Tooltip>
          <p className="truncate">{resourceName}</p>
        </div>
      </TableCell>
      <TableCell>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>{formatDistanceToNowStrict(new Date(createdAt), { addSuffix: true })}</span>
          </TooltipTrigger>
          <TooltipContent>{format(new Date(createdAt), "MMM d, yyyy h:mm a")}</TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell>
        {startedAt && completedAt ? (
          formatDistanceStrict(new Date(completedAt), new Date(startedAt))
        ) : (
          <span className="text-muted">-</span>
        )}
      </TableCell>
      <TableCell>
        {status === SecretScanningScanStatus.Completed ? (
          <span className={unresolvedFindings ? "text-danger" : undefined}>{totalFindings}</span>
        ) : (
          <span className="text-muted">-</span>
        )}
      </TableCell>
      <TableCell>{renderStatus()}</TableCell>
      <TableCell variant="action">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton aria-label="扫描选项" variant="ghost" size="sm">
              <MoreHorizontalIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleCopyId}>
              <CopyIcon />
              复制扫描 ID
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

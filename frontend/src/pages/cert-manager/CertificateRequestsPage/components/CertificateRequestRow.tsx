import { faEllipsis } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ExternalLinkIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { getCertificateDisplayName } from "@app/components/utilities/certificateDisplayUtils";
import { truncateSerialNumber } from "@app/components/utilities/serialNumberUtils";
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
import { useOrganization, useProject } from "@app/context";
import {
  CertificateRequestStatus,
  TCertificateRequestListItem,
  useCancelCertificateRequest,
  useTriggerCertificateRequestValidation
} from "@app/hooks/api/certificates";

type Props = {
  request: TCertificateRequestListItem;
  onViewCertificates?: (certificateId: string) => void;
  applicationName?: string;
};

export const CertificateRequestRow = ({ request, onViewCertificates, applicationName }: Props) => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const { mutateAsync: triggerValidation, isPending: isTriggering } =
    useTriggerCertificateRequestValidation();
  const { mutateAsync: cancelRequest, isPending: isCancelling } = useCancelCertificateRequest();

  const handleTriggerValidation = async () => {
    try {
      const result = await triggerValidation({ requestId: request.id });
      if (result.status === CertificateRequestStatus.ISSUED) {
        createNotification({ text: "证书签发成功", type: "success" });
      } else if (result.status === CertificateRequestStatus.FAILED) {
        createNotification({
          text: `验证失败${result.orderStatus ? ` (${result.orderStatus})` : ""}`,
          type: "error"
        });
      } else {
        createNotification({
          text: `仍在等待验证${result.orderStatus ? ` (${result.orderStatus})` : ""}`,
          type: "info"
        });
      }
    } catch (err) {
      createNotification({
        text: err instanceof Error ? err.message : "触发验证失败",
        type: "error"
      });
    }
  };

  const handleCancel = async () => {
    try {
      const result = await cancelRequest({ requestId: request.id });
      if (result.cancelled) {
        createNotification({ text: "证书请求已取消", type: "success" });
      } else {
        createNotification({
          text: "无法取消 — 请求已达到终态",
          type: "info"
        });
      }
    } catch (err) {
      createNotification({
        text: err instanceof Error ? err.message : "取消证书请求失败",
        type: "error"
      });
    }
  };

  const getStatusBadge = (req: TCertificateRequestListItem) => {
    const { status, approvalRequestId, errorMessage, pendingMessage } = req;

    switch (status) {
      case CertificateRequestStatus.ISSUED:
        return <Badge variant="success">已签发</Badge>;
      case CertificateRequestStatus.FAILED:
      case CertificateRequestStatus.REJECTED:
        return (
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="danger">失败</Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm break-words">
              {errorMessage || "证书请求失败"}
            </TooltipContent>
          </Tooltip>
        );
      case CertificateRequestStatus.PENDING:
        return (
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="info">等待签发</Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm break-words">
              {pendingMessage || "等待签发"}
            </TooltipContent>
          </Tooltip>
        );
      case CertificateRequestStatus.PENDING_VALIDATION:
        return (
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="warning">等待校验</Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-sm break-words">
              {pendingMessage || "等待 CA 验证"}
            </TooltipContent>
          </Tooltip>
        );
      case CertificateRequestStatus.PENDING_APPROVAL:
        if (approvalRequestId && currentOrg?.id && currentProject?.id) {
          return (
            <Badge variant="warning" asChild>
              <Link
                to="/organizations/$orgId/cert-manager/approvals/$approvalRequestId"
                params={{
                  orgId: currentOrg.id,
                  approvalRequestId
                }}
                search={applicationName ? { applicationName } : undefined}
              >
                待审批
                <ExternalLinkIcon />
              </Link>
            </Badge>
          );
        }
        return <Badge variant="project">待审批</Badge>;
      default:
        return (
          <Badge variant="outline">
            {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
          </Badge>
        );
    }
  };

  const { displayName } = getCertificateDisplayName(
    {
      altNames: request.altNames,
      commonName: request.commonName
    },
    64,
    "—"
  );

  const isCancellable =
    request.status === CertificateRequestStatus.PENDING ||
    request.status === CertificateRequestStatus.PENDING_VALIDATION;

  const hasMenu =
    (request.status === CertificateRequestStatus.ISSUED && Boolean(request.certificateId)) ||
    request.status === CertificateRequestStatus.PENDING_VALIDATION ||
    isCancellable;

  return (
    <TableRow className="group">
      <TableCell isTruncatable>{displayName}</TableCell>
      <TableCell isTruncatable>
        {truncateSerialNumber(request.certificate?.serialNumber) || "—"}
      </TableCell>
      <TableCell>{getStatusBadge(request)}</TableCell>
      <TableCell isTruncatable>{request.profileName || "—"}</TableCell>
      <TableCell className="whitespace-nowrap text-accent">
        <Tooltip>
          <TooltipTrigger>
            <time dateTime={request.createdAt}>
              {format(new Date(request.createdAt), "yyyy-MM-dd")}
            </time>
          </TooltipTrigger>
          <TooltipContent>
            {format(new Date(request.createdAt), "MMM dd, yyyy HH:mm:ss")}
          </TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell>
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton variant="ghost" size="xs" aria-label="请求操作">
                <FontAwesomeIcon icon={faEllipsis} />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={3}>
              {request.status === CertificateRequestStatus.ISSUED && request.certificateId && (
                <DropdownMenuItem onClick={() => onViewCertificates?.(request.certificateId!)}>
                  查看证书
                </DropdownMenuItem>
              )}
              {request.status === CertificateRequestStatus.PENDING_VALIDATION && (
                <DropdownMenuItem onClick={handleTriggerValidation} isDisabled={isTriggering}>
                  {isTriggering ? "正在触发…" : "触发验证"}
                </DropdownMenuItem>
              )}
              {isCancellable && (
                <DropdownMenuItem onClick={handleCancel} isDisabled={isCancelling}>
                  {isCancelling ? "正在取消..." : "取消请求"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </TableRow>
  );
};

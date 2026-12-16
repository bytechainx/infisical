import { useState } from "react";
import { EyeIcon, InfoIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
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
  PkiAlertEventTypeV2,
  TPkiAlertV2,
  useDeletePkiAlertV2,
  useGetPkiAlertsV2
} from "@app/hooks/api/pkiAlertsV2";
import { formatAlertBefore } from "@app/pages/cert-manager/components/CertificateAlerts/types";
import { ViewPkiAlertV2Modal } from "@app/views/PkiAlertsV2Page/components/ViewPkiAlertV2Modal";
import { formatEventType } from "@app/views/PkiAlertsV2Page/utils/pki-alert-formatters";

type LegacyAlertRowProps = {
  alert: TPkiAlertV2;
  onView: () => void;
  onDelete: () => void;
  canDelete: boolean;
};

const LegacyAlertRow = ({ alert, onView, onDelete, canDelete }: LegacyAlertRowProps) => (
  <TableRow>
    <TableCell isTruncatable>
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">{alert.name}</span>
        {alert.description ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <InfoIcon className="size-3.5 shrink-0 text-accent" />
            </TooltipTrigger>
            <TooltipContent side="right" className="max-w-xs">
              {alert.description}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>
    </TableCell>
    <TableCell className="whitespace-nowrap text-accent">
      {formatEventType(alert.eventType)}
    </TableCell>
    <TableCell className="whitespace-nowrap">
      <Badge variant={alert.enabled ? "success" : "neutral"}>
        {alert.enabled ? "已启用" : "已禁用"}
      </Badge>
    </TableCell>
    <TableCell className="whitespace-nowrap text-accent">
      {alert.eventType === PkiAlertEventTypeV2.EXPIRATION ? (
        formatAlertBefore(alert.alertBefore)
      ) : (
        <span className="text-surface-selected">—</span>
      )}
    </TableCell>
    <TableCell className="whitespace-nowrap">
      {alert.lastRun ? (
        <Badge variant={alert.lastRun.status === "success" ? "success" : "danger"}>
          {alert.lastRun.status === "success" ? "成功" : "失败"}
        </Badge>
      ) : (
        <span className="text-surface-selected">—</span>
      )}
    </TableCell>
    <TableCell className="text-right">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton variant="ghost" size="xs" aria-label="旧版告警操作">
            <MoreHorizontalIcon />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-44" align="end" sideOffset={2}>
          <DropdownMenuItem onClick={onView}>
            <EyeIcon />
            查看详情
          </DropdownMenuItem>
          <DropdownMenuItem variant="danger" isDisabled={!canDelete} onClick={onDelete}>
            <Trash2Icon />
            删除告警
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TableCell>
  </TableRow>
);

type Props = {
  applicationId: string;
  canDelete: boolean;
};

export const LegacyApplicationAlertsCard = ({ applicationId, canDelete }: Props) => {
  const { data } = useGetPkiAlertsV2({ applicationId, limit: 100 });
  const legacyAlerts = data?.alerts ?? [];
  const [viewAlertId, setViewAlertId] = useState<string>();
  const [deleteAlert, setDeleteAlert] = useState<{ alertId: string; name: string }>();
  const { mutateAsync: deletePkiAlert } = useDeletePkiAlertV2();

  if (legacyAlerts.length === 0) return null;

  const handleDeleteAlert = async () => {
    if (!deleteAlert) return;
    await deletePkiAlert({ alertId: deleteAlert.alertId, applicationId });
    setDeleteAlert(undefined);
    createNotification({ type: "success", text: `已删除告警“${deleteAlert.name}”` });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            旧版告警
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="neutral">旧版</Badge>
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs">
                旧版告警已弃用。它们仍会发送通知，但无法再创建或编辑。请在上方“告警”中重新创建，然后在此处删除。
              </TooltipContent>
            </Tooltip>
          </CardTitle>
          <CardDescription>通过旧版告警系统创建的告警。</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/3">名称</TableHead>
                <TableHead className="whitespace-nowrap">事件类型</TableHead>
                <TableHead className="whitespace-nowrap">状态</TableHead>
                <TableHead className="whitespace-nowrap">提前告警</TableHead>
                <TableHead className="whitespace-nowrap">上次运行</TableHead>
                <TableHead className="w-5 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {legacyAlerts.map((alert) => (
                <LegacyAlertRow
                  key={alert.id}
                  alert={alert}
                  onView={() => setViewAlertId(alert.id)}
                  onDelete={() => setDeleteAlert({ alertId: alert.id, name: alert.name })}
                  canDelete={canDelete}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ViewPkiAlertV2Modal
        isOpen={Boolean(viewAlertId)}
        onOpenChange={(isOpen) => !isOpen && setViewAlertId(undefined)}
        alertId={viewAlertId}
      />
      <ConfirmationAlertDialog
        isOpen={Boolean(deleteAlert)}
        confirmKey="delete"
        title={`删除旧版告警“${deleteAlert?.name ?? ""}”？`}
        description="它将停止发送通知，且旧版告警无法重新创建。请创建新告警以继续接收通知。"
        onOpenChange={(isOpen) => !isOpen && setDeleteAlert(undefined)}
        onConfirm={handleDeleteAlert}
      />
    </>
  );
};

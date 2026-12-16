import { formatDistanceToNow } from "date-fns";

import { createNotification } from "@app/components/notifications";
import { Button } from "@app/components/v3";
import {
  formatRotationInterval,
  PamHeartbeatStatus,
  PamResourcePermissionActions
} from "@app/hooks/api/pam/enums";
import { useCheckPamAccountHeartbeat } from "@app/hooks/api/pam/mutations";
import { useGetPamAccountHeartbeat, usePamAccountActions } from "@app/hooks/api/pam/queries";

type StatusPresentation = {
  label: string;
  indicator: string;
  className: string;
  reasonClassName: string;
};

const STATUS: Record<PamHeartbeatStatus, StatusPresentation> = {
  [PamHeartbeatStatus.Healthy]: {
    label: "健康",
    indicator: "●",
    className: "text-success",
    reasonClassName: ""
  },
  [PamHeartbeatStatus.InvalidCredentials]: {
    label: "不同步",
    indicator: "●",
    className: "text-danger",
    reasonClassName: "border-danger/40 bg-danger/10 text-danger"
  },
  [PamHeartbeatStatus.CannotCheck]: {
    label: "不可达",
    indicator: "●",
    className: "text-warning",
    reasonClassName: "border-warning/40 bg-warning/10 text-warning"
  },
  [PamHeartbeatStatus.Unknown]: {
    label: "未选中",
    indicator: "○",
    className: "text-muted",
    reasonClassName: "border-border bg-container text-muted"
  }
};

const DetailRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
    <span className="text-sm text-foreground">{label}</span>
    <div className="flex items-center gap-2">{children}</div>
  </div>
);

const relative = (value?: string | null) =>
  value ? formatDistanceToNow(new Date(value), { addSuffix: true }) : "Never";

type Props = {
  accountId?: string;
  onBeforeCheck?: () => Promise<boolean>;
};

export const CredentialHealthSection = ({ accountId, onBeforeCheck }: Props) => {
  const { data: heartbeat, isPending } = useGetPamAccountHeartbeat(accountId);
  const { can } = usePamAccountActions(accountId ?? "", Boolean(accountId));
  const checkNow = useCheckPamAccountHeartbeat();

  if (!accountId || isPending || !heartbeat) return null;

  const canCheckNow = can(PamResourcePermissionActions.ViewCredentials);

  const status = heartbeat.status ?? PamHeartbeatStatus.Unknown;
  const { label, indicator, className, reasonClassName } =
    STATUS[status] ?? STATUS[PamHeartbeatStatus.Unknown];
  const isHealthy = status === PamHeartbeatStatus.Healthy;
  const reason = !isHealthy && heartbeat.lastMessage ? heartbeat.lastMessage : null;

  const handleCheckNow = async () => {
    if (onBeforeCheck && !(await onBeforeCheck())) return;
    try {
      await checkNow.mutateAsync({ accountId });
      createNotification({ text: "凭据检查完成", type: "success" });
    } catch {
      createNotification({ text: "检查凭据失败", type: "error" });
    }
  };

  return (
    <div className="mt-2 border-t border-border pt-4">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-normal text-foreground">凭据健康状态</h3>
          <p className="text-xs text-muted">
            {heartbeat.enabled
              ? `每 ${formatRotationInterval(heartbeat.intervalSeconds)} 检查一次，起始时间为 ${heartbeat.templateName}。`
              : `已关闭 ${heartbeat.templateName} 的定时检查。`}
          </p>
        </div>
        <span className={`text-xs font-medium ${className}`}>
          {indicator} {label}
        </span>
      </div>

      {!heartbeat.enabled && status !== PamHeartbeatStatus.Unknown && (
        <DetailRow label="结果">
          <span className="text-sm text-muted">
            来自关闭检查前的最后一次检查
          </span>
        </DetailRow>
      )}
      <DetailRow label="上次检查">
        <span className="text-sm text-muted">{relative(heartbeat.lastCheckedAt)}</span>
      </DetailRow>
      {!isHealthy && (
        <DetailRow label="上次健康时间">
          <span className="text-sm text-muted">{relative(heartbeat.lastHealthyAt)}</span>
        </DetailRow>
      )}
      {reason && (
        <div
          className={`mt-3 rounded-md border px-3 py-2 text-xs break-words whitespace-pre-line ${reasonClassName}`}
        >
          {reason}
        </div>
      )}

      <Button
        type="button"
        variant="pam"
        className="mt-4 w-full"
        isDisabled={!canCheckNow}
        isPending={checkNow.isPending}
        onClick={handleCheckNow}
      >
        立即检查
      </Button>
    </div>
  );
};

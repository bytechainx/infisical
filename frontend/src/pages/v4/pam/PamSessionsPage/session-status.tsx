import { Badge } from "@infisical/cipher/ui/badge";

import { PamSessionStatus } from "@app/hooks/api/pam";

const STATUS: Record<PamSessionStatus, { label: string; tone: "soft" | "ok" | "outline" | "bad" }> =
  {
    [PamSessionStatus.Starting]: { label: "正在启动", tone: "soft" },
    [PamSessionStatus.Active]: { label: "启用", tone: "ok" },
    [PamSessionStatus.Ended]: { label: "已结束", tone: "outline" },
    [PamSessionStatus.Terminated]: { label: "已终止", tone: "bad" }
  };

export const SessionStatus = ({ status }: { status: PamSessionStatus }) => {
  const meta = STATUS[status] ?? { label: status, tone: "outline" as const };
  return (
    <Badge tone={meta.tone} dot={status === PamSessionStatus.Active}>
      {meta.label}
    </Badge>
  );
};

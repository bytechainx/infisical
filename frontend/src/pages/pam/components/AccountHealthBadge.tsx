import { AlertTriangle } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { PamHeartbeatStatus } from "@app/hooks/api/pam/enums";

const BADGE: Partial<
  Record<
    PamHeartbeatStatus,
    {
      label: string;
      variant: "danger" | "warning";
      icon: typeof AlertTriangle;
      tooltip: string;
    }
  >
> = {
  [PamHeartbeatStatus.InvalidCredentials]: {
    label: "不同步",
    variant: "danger",
    icon: AlertTriangle,
    tooltip:
      "已存储的凭证与目标不再匹配，因此会话和轮换将会失败。为防止反复登录失败导致账户锁定，检查已暂停，直至凭证更新。"
  },
  [PamHeartbeatStatus.CannotCheck]: {
    label: "不可达",
    variant: "warning",
    icon: AlertTriangle,
    tooltip:
      "上次检查时无法访问目标，因此凭证状态未知。"
  }
};

// A stored result stops being a claim about the present once checking is off, so the badge goes with it.
export const AccountHealthBadge = ({
  status,
  enabled = true
}: {
  status?: string | null;
  enabled?: boolean;
}) => {
  const presentation = enabled && status ? BADGE[status as PamHeartbeatStatus] : undefined;
  if (!presentation) return null;

  const { label, variant, icon: Icon, tooltip } = presentation;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={variant}>
          <Icon className="size-3" />
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  );
};

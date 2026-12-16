import { ActivityIcon, BanIcon, TimerIcon } from "lucide-react";

import { Badge } from "@app/components/v3";
import { AgentVaultSessionStatus } from "@app/hooks/api/agentVault";

export const SESSION_STATUS_PRESENTATION = {
  [AgentVaultSessionStatus.Active]: {
    label: "启用",
    variant: "success",
    icon: ActivityIcon,
    iconClassName: "text-success"
  },
  [AgentVaultSessionStatus.Revoked]: {
    label: "已撤销",
    variant: "danger",
    icon: BanIcon,
    iconClassName: "text-danger"
  },
  [AgentVaultSessionStatus.Expired]: {
    label: "已过期",
    variant: "neutral",
    icon: TimerIcon,
    iconClassName: "text-neutral"
  }
} as const;

export const SessionStatusBadge = ({ status }: { status: AgentVaultSessionStatus }) => {
  const { label, variant, icon: Icon } = SESSION_STATUS_PRESENTATION[status];

  return (
    <Badge variant={variant}>
      <Icon />
      {label}
    </Badge>
  );
};

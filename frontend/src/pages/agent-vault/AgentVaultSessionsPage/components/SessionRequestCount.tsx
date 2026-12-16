import { TAgentVaultSessionStats } from "@app/hooks/api/agentVault/types";

type Props = {
  stats: TAgentVaultSessionStats;
};

export const SessionRequestCount = ({ stats }: Props) => (
  <span className="whitespace-nowrap">
    {stats.requests.toLocaleString()}
    {stats.brokered !== null && `（已代理 ${stats.brokered.toLocaleString()} 个）`}
  </span>
);

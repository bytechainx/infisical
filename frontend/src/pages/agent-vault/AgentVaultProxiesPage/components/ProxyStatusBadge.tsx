import { format, formatDistanceToNowStrict } from "date-fns";
import { CircleCheckIcon, CircleDashedIcon, CircleSlashIcon } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { TAgentVaultProxy } from "@app/hooks/api/agentVault/types";

export const ProxyStatusBadge = ({
  proxy
}: {
  proxy: Pick<TAgentVaultProxy, "heartbeat" | "isHealthy">;
}) => {
  if (!proxy.heartbeat) {
    return (
      <Badge variant="neutral">
        <CircleDashedIcon />
        未连接
      </Badge>
    );
  }

  const heartbeat = new Date(proxy.heartbeat);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={proxy.isHealthy ? "success" : "warning"}>
          {proxy.isHealthy ? <CircleCheckIcon /> : <CircleSlashIcon />}
          {proxy.isHealthy ? "健康" : "不可达"}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        上次在线 {formatDistanceToNowStrict(heartbeat)} 前，{" "}
        {format(heartbeat, "MMM d, yyyy h:mm a")}
      </TooltipContent>
    </Tooltip>
  );
};

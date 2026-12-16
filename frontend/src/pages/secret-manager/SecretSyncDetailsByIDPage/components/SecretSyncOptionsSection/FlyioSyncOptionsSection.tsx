import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TFlyioSync } from "@app/hooks/api/secretSyncs/types/flyio-sync";

type Props = {
  secretSync: TFlyioSync;
};

export const FlyioSyncOptionsSection = ({ secretSync }: Props) => {
  const {
    syncOptions: { autoRedeploy }
  } = secretSync;

  return (
    <Detail>
      <DetailLabel>密钥变更时自动重新部署</DetailLabel>
      <DetailValue>
        <Badge variant={autoRedeploy ? "success" : "danger"}>
          {autoRedeploy ? "已启用" : "已禁用"}
        </Badge>
      </DetailValue>
    </Detail>
  );
};

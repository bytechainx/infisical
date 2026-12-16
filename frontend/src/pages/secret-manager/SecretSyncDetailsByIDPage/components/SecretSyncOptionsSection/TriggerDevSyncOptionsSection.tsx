import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TTriggerDevSync } from "@app/hooks/api/secretSyncs/types/trigger-dev-sync";

type Props = {
  secretSync: TTriggerDevSync;
};

export const TriggerDevSyncOptionsSection = ({ secretSync }: Props) => {
  const {
    syncOptions: { markAsSecret }
  } = secretSync;

  return (
    <Detail>
      <DetailLabel>将变量标记为密钥</DetailLabel>
      <DetailValue>
        <Badge variant={markAsSecret ? "success" : "danger"}>
          {markAsSecret ? "已启用" : "已禁用"}
        </Badge>
      </DetailValue>
    </Detail>
  );
};

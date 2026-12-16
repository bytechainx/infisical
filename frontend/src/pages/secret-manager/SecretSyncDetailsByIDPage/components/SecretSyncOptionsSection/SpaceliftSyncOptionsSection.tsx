import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TSpaceliftSync } from "@app/hooks/api/secretSyncs/types/spacelift-sync";

type Props = {
  secretSync: TSpaceliftSync;
};

export const SpaceliftSyncOptionsSection = ({ secretSync }: Props) => {
  const {
    syncOptions: { writeOnly }
  } = secretSync;

  return (
    <Detail>
      <DetailLabel>标记为密钥</DetailLabel>
      <DetailValue>
        <Badge variant={writeOnly ? "success" : "neutral"}>
          {writeOnly ? "已启用" : "已禁用"}
        </Badge>
      </DetailValue>
    </Detail>
  );
};

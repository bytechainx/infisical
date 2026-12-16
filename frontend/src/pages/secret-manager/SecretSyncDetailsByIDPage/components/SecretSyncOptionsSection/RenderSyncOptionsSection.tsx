import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TRenderSync } from "@app/hooks/api/secretSyncs/types/render-sync";

type Props = {
  secretSync: TRenderSync;
};

export const RenderSyncOptionsSection = ({ secretSync }: Props) => {
  const {
    syncOptions: { autoRedeployServices }
  } = secretSync;

  return (
    <Detail>
      <DetailLabel>自动重新部署服务</DetailLabel>
      <DetailValue>
        <Badge variant={autoRedeployServices ? "success" : "danger"}>
          {autoRedeployServices ? "已启用" : "已禁用"}
        </Badge>
      </DetailValue>
    </Detail>
  );
};

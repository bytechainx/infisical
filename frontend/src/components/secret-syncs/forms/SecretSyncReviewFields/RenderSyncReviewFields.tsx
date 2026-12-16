import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { RenderSyncScope } from "@app/hooks/api/secretSyncs/types/render-sync";

export const RenderSyncOptionsReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Render }>();

  const [{ autoRedeployServices }] = watch(["syncOptions"]);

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

export const RenderSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Render }>();
  const config = watch("destinationConfig");

  return (
    <>
      <Detail>
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{config.scope}</DetailValue>
      </Detail>
      {config.scope === RenderSyncScope.Service ? (
        <Detail>
          <DetailLabel>服务</DetailLabel>
          <DetailValue>{config.serviceName ?? config.serviceId}</DetailValue>
        </Detail>
      ) : (
        <Detail>
          <DetailLabel>服务</DetailLabel>
          <DetailValue>{config.environmentGroupName ?? config.environmentGroupId}</DetailValue>
        </Detail>
      )}
    </>
  );
};

import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS } from "@app/helpers/secretSyncs";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { CloudflareWorkersVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";

export const CloudflareWorkersSyncOptionsReviewFields = () => {
  const { watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.CloudflareWorkers }
  >();

  const [{ syncNonSecretBindings }, variableType = CloudflareWorkersVariableType.Secret] = watch([
    "syncOptions",
    "destinationConfig.variableType"
  ]);

  return (
    <>
      <Detail>
        <DetailLabel>变量类型</DetailLabel>
        <DetailValue>{CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS[variableType]}</DetailValue>
      </Detail>
      {variableType === CloudflareWorkersVariableType.Secret && (
        <Detail>
          <DetailLabel>同步纯文本和 JSON 变量</DetailLabel>
          <DetailValue>
            <Badge variant={syncNonSecretBindings ? "success" : "neutral"}>
              {syncNonSecretBindings ? "已启用" : "已禁用"}
            </Badge>
          </DetailValue>
        </Detail>
      )}
    </>
  );
};

export const CloudflareWorkersSyncReviewFields = () => {
  const { watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.CloudflareWorkers }
  >();
  const [scriptId, previewName] = watch([
    "destinationConfig.scriptId",
    "destinationConfig.previewName"
  ]);

  return (
    <>
      <Detail>
        <DetailLabel>脚本</DetailLabel>
        <DetailValue>{scriptId}</DetailValue>
      </Detail>
      {previewName && (
        <Detail>
          <DetailLabel>预览</DetailLabel>
          <DetailValue>{previewName}</DetailValue>
        </Detail>
      )}
    </>
  );
};

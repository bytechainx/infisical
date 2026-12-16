import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS } from "@app/helpers/secretSyncs";
import {
  CloudflareWorkersVariableType,
  TCloudflareWorkersSync
} from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";

type Props = {
  secretSync: TCloudflareWorkersSync;
};

export const CloudflareWorkersSyncOptionsSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { variableType = CloudflareWorkersVariableType.Secret },
    syncOptions: { syncNonSecretBindings = false } = {}
  } = secretSync;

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

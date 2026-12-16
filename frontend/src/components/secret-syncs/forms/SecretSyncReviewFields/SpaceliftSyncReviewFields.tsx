import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import {
  SpaceliftConfigType,
  SpaceliftFileMountFormat
} from "@app/hooks/api/secretSyncs/types/spacelift-sync";

export const SpaceliftSyncOptionsReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Spacelift }>();

  const [{ writeOnly }] = watch(["syncOptions"]);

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

export const SpaceliftSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Spacelift }>();
  const contextName = watch("destinationConfig.contextName");
  const contextId = watch("destinationConfig.contextId");
  const configType = watch("destinationConfig.configType");
  const mountPath = watch("destinationConfig.mountPath");
  const fileMountFormat = watch("destinationConfig.fileMountFormat");

  return (
    <>
      <Detail>
        <DetailLabel>上下文</DetailLabel>
        <DetailValue>{contextName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>上下文 ID</DetailLabel>
        <DetailValue>{contextId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>配置类型</DetailLabel>
        <DetailValue>
          {configType === SpaceliftConfigType.FileMount ? "文件挂载" : "环境变量"}
        </DetailValue>
      </Detail>
      {configType === SpaceliftConfigType.FileMount && (
        <Detail>
          <DetailLabel>文件格式</DetailLabel>
          <DetailValue>
            {fileMountFormat === SpaceliftFileMountFormat.SecretPerFile
              ? "每个文件一个密钥"
              : ".env 文件"}
          </DetailValue>
        </Detail>
      )}
      {configType === SpaceliftConfigType.FileMount && mountPath && (
        <Detail>
          <DetailLabel>
            {fileMountFormat === SpaceliftFileMountFormat.SecretPerFile
              ? "目录路径"
              : "文件路径"}
          </DetailLabel>
          <DetailValue>{mountPath}</DetailValue>
        </Detail>
      )}
    </>
  );
};

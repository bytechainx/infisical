import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import {
  SpaceliftConfigType,
  SpaceliftFileMountFormat,
  TSpaceliftSync
} from "@app/hooks/api/secretSyncs/types/spacelift-sync";

type Props = {
  secretSync: TSpaceliftSync;
};

export const SpaceliftSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { contextId, contextName, configType, mountPath, fileMountFormat }
  } = secretSync;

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

import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import {
  AwsSecretsManagerSyncMappingBehavior,
  TAwsSecretsManagerSync
} from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";

type Props = {
  secretSync: TAwsSecretsManagerSync;
};

export const AwsSecretsManagerSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig,
    includeAllSubFolders,
    syncOptions: { preserveFolderStructure }
  } = secretSync;

  const awsRegion = AWS_REGIONS.find((r) => r.slug === destinationConfig.region);

  return (
    <>
      <Detail>
        <DetailLabel>区域</DetailLabel>
        <DetailValue>
          {awsRegion?.name}
          <Badge className="ml-1" variant="neutral">
            {awsRegion?.slug}
          </Badge>
        </DetailValue>
      </Detail>
      <Detail className="capitalize">
        <DetailLabel>映射行为</DetailLabel>
        <DetailValue>{destinationConfig.mappingBehavior}</DetailValue>
      </Detail>
      {destinationConfig.mappingBehavior === AwsSecretsManagerSyncMappingBehavior.ManyToOne && (
        <Detail>
          <DetailLabel>密钥名称</DetailLabel>
          <DetailValue>{destinationConfig.secretName}</DetailValue>
        </Detail>
      )}
      {includeAllSubFolders &&
        destinationConfig.mappingBehavior === AwsSecretsManagerSyncMappingBehavior.OneToOne && (
          <Detail>
            <DetailLabel>保留文件夹结构</DetailLabel>
            <DetailValue>
              <Badge variant={preserveFolderStructure ? "success" : "neutral"}>
                {preserveFolderStructure ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        )}
    </>
  );
};

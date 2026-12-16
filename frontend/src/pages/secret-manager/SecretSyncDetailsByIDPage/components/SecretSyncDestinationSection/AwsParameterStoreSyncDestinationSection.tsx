import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import { TAwsParameterStoreSync } from "@app/hooks/api/secretSyncs/types/aws-parameter-store-sync";

type Props = {
  secretSync: TAwsParameterStoreSync;
};

export const AwsParameterStoreSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { path, region },
    includeAllSubFolders,
    syncOptions: { preserveFolderStructure }
  } = secretSync;

  const awsRegion = AWS_REGIONS.find((r) => r.slug === region);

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
      <Detail>
        <DetailLabel>路径</DetailLabel>
        <DetailValue>{path}</DetailValue>
      </Detail>
      {includeAllSubFolders && (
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

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { GcpSyncScope, TGcpSync } from "@app/hooks/api/secretSyncs/types/gcp-sync";

type Props = {
  secretSync: TGcpSync;
};

export const GcpSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>项目 ID</DetailLabel>
        <DetailValue>{destinationConfig.projectId}</DetailValue>
      </Detail>
      <Detail className="capitalize">
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{destinationConfig.scope}</DetailValue>
      </Detail>
      {destinationConfig.scope === GcpSyncScope.Region && (
        <Detail>
          <DetailLabel>区域</DetailLabel>
          <DetailValue>{destinationConfig.locationId}</DetailValue>
        </Detail>
      )}
      {destinationConfig.scope === GcpSyncScope.Global &&
        Boolean(destinationConfig.userReplicaLocationIds?.length) && (
          <Detail>
            <DetailLabel>副本区域</DetailLabel>
            <DetailValue>{destinationConfig.userReplicaLocationIds?.join(", ")}</DetailValue>
          </Detail>
        )}
    </>
  );
};

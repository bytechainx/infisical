import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TNorthflankSync } from "@app/hooks/api/secretSyncs/types/northflank-sync";

type Props = {
  secretSync: TNorthflankSync;
};

export const NorthflankSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>项目</DetailLabel>
        <DetailValue>{destinationConfig.projectName || destinationConfig.projectId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>密钥组</DetailLabel>
        <DetailValue>
          {destinationConfig.secretGroupName || destinationConfig.secretGroupId}
        </DetailValue>
      </Detail>
    </>
  );
};

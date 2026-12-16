import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TRundeckSync } from "@app/hooks/api/secretSyncs/types/rundeck-sync";

type Props = {
  secretSync: TRundeckSync;
};

export const RundeckSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>项目</DetailLabel>
        <DetailValue>{destinationConfig.project}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>路径</DetailLabel>
        <DetailValue>{destinationConfig.path}</DetailValue>
      </Detail>
    </>
  );
};

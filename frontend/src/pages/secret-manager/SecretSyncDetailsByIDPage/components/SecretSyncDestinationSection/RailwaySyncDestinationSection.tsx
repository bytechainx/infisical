import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TRailwaySync } from "@app/hooks/api/secretSyncs/types/railway-sync";

type Props = {
  secretSync: TRailwaySync;
};

export const RailwaySyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>项目</DetailLabel>
        <DetailValue>{destinationConfig.projectName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>环境</DetailLabel>
        <DetailValue>{destinationConfig.environmentName}</DetailValue>
      </Detail>
    </>
  );
};

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TConvexSync } from "@app/hooks/api/secretSyncs/types/convex-sync";

type Props = {
  secretSync: TConvexSync;
};

export const ConvexSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <Detail>
      <DetailLabel>部署</DetailLabel>
      <DetailValue>{destinationConfig.deploymentName}</DetailValue>
    </Detail>
  );
};

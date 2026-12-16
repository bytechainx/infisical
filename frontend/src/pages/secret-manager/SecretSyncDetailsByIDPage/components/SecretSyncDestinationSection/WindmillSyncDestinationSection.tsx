import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TWindmillSync } from "@app/hooks/api/secretSyncs/types/windmill-sync";

type Props = {
  secretSync: TWindmillSync;
};

export const WindmillSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { path, workspace }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>工作区</DetailLabel>
        <DetailValue>{workspace}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>路径</DetailLabel>
        <DetailValue>{path}</DetailValue>
      </Detail>
    </>
  );
};

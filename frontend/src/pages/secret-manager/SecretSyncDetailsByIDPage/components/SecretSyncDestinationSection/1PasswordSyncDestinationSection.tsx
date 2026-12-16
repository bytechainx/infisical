import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TOnePassSync } from "@app/hooks/api/secretSyncs/types/1password-sync";

type Props = {
  secretSync: TOnePassSync;
};

export const OnePassSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { vaultId, valueLabel }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>Vault ID</DetailLabel>
        <DetailValue>{vaultId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>值键</DetailLabel>
        <DetailValue>{valueLabel || "值"}</DetailValue>
      </Detail>
    </>
  );
};

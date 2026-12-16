import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TKeeperSync } from "@app/hooks/api/secretSyncs/types/keeper-sync";

type Props = {
  secretSync: TKeeperSync;
};

export const KeeperSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { folderUid, folderName }
  } = secretSync;

  return (
    <>
      {folderName && (
        <Detail>
          <DetailLabel>共享文件夹</DetailLabel>
          <DetailValue>{folderName}</DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>共享文件夹 UID</DetailLabel>
        <DetailValue>{folderUid}</DetailValue>
      </Detail>
    </>
  );
};

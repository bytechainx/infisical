import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { PKI_SYNC_EXPORT_FORMAT_LABELS, PkiSyncExportFormat } from "@app/hooks/api/pkiSyncs";
import { TLinuxServerPkiSync } from "@app/hooks/api/pkiSyncs/types/linux-server-sync";

type Props = {
  pkiSync: TLinuxServerPkiSync;
};

export const LinuxServerPkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const exportFormat = pkiSync.syncOptions.exportFormat ?? PkiSyncExportFormat.Pem;

  return (
    <>
      {pkiSync.destinationConfig.host && (
        <Detail>
          <DetailLabel>目标主机</DetailLabel>
          <DetailValue>
            {pkiSync.destinationConfig.host}
            {pkiSync.destinationConfig.port ? `:${pkiSync.destinationConfig.port}` : ""}
          </DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>目标目录</DetailLabel>
        <DetailValue>{pkiSync.destinationConfig.destinationPath}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>导出格式</DetailLabel>
        <DetailValue>{PKI_SYNC_EXPORT_FORMAT_LABELS[exportFormat] ?? exportFormat}</DetailValue>
      </Detail>
    </>
  );
};

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { PKI_SYNC_EXPORT_FORMAT_LABELS, PkiSyncExportFormat } from "@app/hooks/api/pkiSyncs";
import { TWindowsServerPkiSync } from "@app/hooks/api/pkiSyncs/types/windows-server-sync";

type Props = {
  pkiSync: TWindowsServerPkiSync;
};

export const WindowsServerPkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const exportFormat = pkiSync.syncOptions.exportFormat ?? PkiSyncExportFormat.Pkcs12;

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
      {pkiSync.destinationConfig.sslEnabled && (
        <Detail>
          <DetailLabel>WinRM 传输</DetailLabel>
          <DetailValue>HTTPS</DetailValue>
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

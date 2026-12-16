import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { WINDOWS_CERTIFICATE_STORE_LABELS } from "@app/helpers/pkiSyncs";
import { TWindowsCertificateStorePkiSync } from "@app/hooks/api/pkiSyncs/types/windows-certificate-store-sync";

type Props = {
  pkiSync: TWindowsCertificateStorePkiSync;
};

export const WindowsCertificateStorePkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const accounts = pkiSync.syncOptions.privateKeyAccess ?? [];

  return (
    <>
      {pkiSync.destinationConfig.host && (
        <Detail>
          <DetailLabel>目标主机</DetailLabel>
          <DetailValue className="wrap-anywhere">{pkiSync.destinationConfig.host}</DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>证书存储</DetailLabel>
        <DetailValue>
          {WINDOWS_CERTIFICATE_STORE_LABELS[pkiSync.destinationConfig.store]}
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>私钥导出</DetailLabel>
        <DetailValue>
          {pkiSync.syncOptions.allowPrivateKeyExport ? "允许" : "不允许"}
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>私钥访问权限</DetailLabel>
        <DetailValue className="wrap-anywhere">
          {accounts.length ? accounts.map((a) => a.identity).join(", ") : "未添加任何账户"}
        </DetailValue>
      </Detail>
    </>
  );
};

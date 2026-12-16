import { Badge, Detail, DetailGroupHeader, DetailLabel, DetailValue } from "@app/components/v3";
import { PkiSync, TPkiSync } from "@app/hooks/api/pkiSyncs";

type Props = {
  pkiSync: TPkiSync;
};

export const PkiSyncFieldMappingsSection = ({ pkiSync }: Props) => {
  const fieldMappings = pkiSync.syncOptions?.fieldMappings;

  if (pkiSync.destination !== PkiSync.Chef && pkiSync.destination !== PkiSync.AwsSecretsManager) {
    return null;
  }

  return (
    <>
      <DetailGroupHeader>字段映射</DetailGroupHeader>
      <Detail>
        <DetailLabel>证书字段</DetailLabel>
        <DetailValue>
          <Badge variant="neutral" className="max-w-full truncate">
            {fieldMappings?.certificate || "证书"}
          </Badge>
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>私钥字段</DetailLabel>
        <DetailValue>
          <Badge variant="neutral" className="max-w-full truncate">
            {fieldMappings?.privateKey || "private_key"}
          </Badge>
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>证书链字段</DetailLabel>
        <DetailValue>
          <Badge variant="neutral" className="max-w-full truncate">
            {fieldMappings?.certificateChain || "certificate_chain"}
          </Badge>
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>CA 证书字段</DetailLabel>
        <DetailValue>
          <Badge variant="neutral" className="max-w-full truncate">
            {fieldMappings?.caCertificate || "ca_certificate"}
          </Badge>
        </DetailValue>
      </Detail>
    </>
  );
};

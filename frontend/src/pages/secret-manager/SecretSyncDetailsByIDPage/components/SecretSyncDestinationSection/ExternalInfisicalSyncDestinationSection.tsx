import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TExternalInfisicalSync } from "@app/hooks/api/secretSyncs/types/external-infisical-sync";

type Props = {
  secretSync: TExternalInfisicalSync;
};

export const ExternalInfisicalSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>项目 ID</DetailLabel>
        <DetailValue>{destinationConfig.projectId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>环境</DetailLabel>
        <DetailValue>{destinationConfig.environment}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>密钥路径</DetailLabel>
        <DetailValue>{destinationConfig.secretPath}</DetailValue>
      </Detail>
    </>
  );
};

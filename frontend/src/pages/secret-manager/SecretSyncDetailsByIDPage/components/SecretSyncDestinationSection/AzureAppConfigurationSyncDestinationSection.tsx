import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TAzureAppConfigurationSync } from "@app/hooks/api/secretSyncs/types/azure-app-configuration-sync";

type Props = {
  secretSync: TAzureAppConfigurationSync;
};

export const AzureAppConfigurationSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { configurationUrl, label }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>配置 URL</DetailLabel>
        <DetailValue>{configurationUrl}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>标签</DetailLabel>
        <DetailValue>{label}</DetailValue>
      </Detail>
    </>
  );
};

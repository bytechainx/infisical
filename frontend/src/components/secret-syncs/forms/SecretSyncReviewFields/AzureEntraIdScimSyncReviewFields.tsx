import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";

export const AzureEntraIdScimSyncReviewFields = () => {
  const { watch } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AzureEntraIdScim }
  >();

  const servicePrincipalDisplayName = watch("destinationConfig.servicePrincipalDisplayName");
  const servicePrincipalId = watch("destinationConfig.servicePrincipalId");
  const secretKey = watch("syncOptions.secretKey");

  return (
    <>
      <Detail>
        <DetailLabel>服务主体</DetailLabel>
        <DetailValue>{servicePrincipalDisplayName || servicePrincipalId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>密钥</DetailLabel>
        {secretKey ? (
          <DetailValue>{secretKey}</DetailValue>
        ) : (
          <DetailValue className="text-muted">—</DetailValue>
        )}
      </Detail>
    </>
  );
};

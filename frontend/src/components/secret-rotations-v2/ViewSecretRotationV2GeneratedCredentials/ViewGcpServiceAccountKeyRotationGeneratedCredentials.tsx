import { CredentialDisplay } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/shared/CredentialDisplay";
import { TGcpServiceAccountKeyRotationGeneratedCredentialsResponse } from "@app/hooks/api/secretRotationsV2/types/gcp-service-account-key-rotation";

import { ViewRotationGeneratedCredentialsDisplay } from "./shared";

type Props = {
  generatedCredentialsResponse: TGcpServiceAccountKeyRotationGeneratedCredentialsResponse;
};

export const ViewGcpServiceAccountKeyRotationGeneratedCredentials = ({
  generatedCredentialsResponse: { generatedCredentials, activeIndex }
}: Props) => {
  const inactiveIndex = activeIndex === 0 ? 1 : 0;

  const activeCredentials = generatedCredentials[activeIndex];
  const inactiveCredentials = generatedCredentials[inactiveIndex];

  return (
    <ViewRotationGeneratedCredentialsDisplay
      activeCredentials={
        <>
          <CredentialDisplay label="密钥 ID">{activeCredentials?.keyId}</CredentialDisplay>
          <CredentialDisplay isSensitive label="服务账户密钥">
            {activeCredentials?.serviceAccountKey}
          </CredentialDisplay>
        </>
      }
      inactiveCredentials={
        <>
          <CredentialDisplay label="密钥 ID">{inactiveCredentials?.keyId}</CredentialDisplay>
          <CredentialDisplay isSensitive label="服务账户密钥">
            {inactiveCredentials?.serviceAccountKey}
          </CredentialDisplay>
        </>
      }
    />
  );
};

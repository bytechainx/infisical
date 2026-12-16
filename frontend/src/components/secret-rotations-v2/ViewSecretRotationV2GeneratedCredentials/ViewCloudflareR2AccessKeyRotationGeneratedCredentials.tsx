import { CredentialDisplay } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/shared/CredentialDisplay";
import { TCloudflareR2AccessKeyRotationGeneratedCredentialsResponse } from "@app/hooks/api/secretRotationsV2/types/cloudflare-r2-access-key-rotation";

import { ViewRotationGeneratedCredentialsDisplay } from "./shared";

type Props = {
  generatedCredentialsResponse: TCloudflareR2AccessKeyRotationGeneratedCredentialsResponse;
};

export const ViewCloudflareR2AccessKeyRotationGeneratedCredentials = ({
  generatedCredentialsResponse: { generatedCredentials, activeIndex }
}: Props) => {
  const inactiveIndex = activeIndex === 0 ? 1 : 0;

  const activeCredentials = generatedCredentials[activeIndex];
  const inactiveCredentials = generatedCredentials[inactiveIndex];

  return (
    <ViewRotationGeneratedCredentialsDisplay
      activeCredentials={
        <>
          <CredentialDisplay label="访问密钥 ID">
            {activeCredentials?.accessKeyId}
          </CredentialDisplay>
          <CredentialDisplay isSensitive label="密钥访问密钥">
            {activeCredentials?.secretAccessKey}
          </CredentialDisplay>
        </>
      }
      inactiveCredentials={
        <>
          <CredentialDisplay label="访问密钥 ID">
            {inactiveCredentials?.accessKeyId}
          </CredentialDisplay>
          <CredentialDisplay isSensitive label="密钥访问密钥">
            {inactiveCredentials?.secretAccessKey}
          </CredentialDisplay>
        </>
      }
    />
  );
};

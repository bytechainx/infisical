import { CredentialDisplay } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/shared/CredentialDisplay";
import { TDbtServiceTokenRotationGeneratedCredentialsResponse } from "@app/hooks/api/secretRotationsV2/types/dbt-service-token-rotation";

import { ViewRotationGeneratedCredentialsDisplay } from "./shared";

type Props = {
  generatedCredentialsResponse: TDbtServiceTokenRotationGeneratedCredentialsResponse;
};

export const ViewDbtServiceTokenRotationGeneratedCredentials = ({
  generatedCredentialsResponse: { generatedCredentials, activeIndex }
}: Props) => {
  const inactiveIndex = activeIndex === 0 ? 1 : 0;

  const activeCredentials = generatedCredentials[activeIndex];
  const inactiveCredentials = generatedCredentials[inactiveIndex];

  return (
    <ViewRotationGeneratedCredentialsDisplay
      activeCredentials={
        <>
          <CredentialDisplay label="令牌名称">{activeCredentials?.tokenName}</CredentialDisplay>
          <CredentialDisplay label="令牌 ID">
            {(activeCredentials?.tokenId || "")?.toString()}
          </CredentialDisplay>
          <CredentialDisplay label="服务令牌">
            {activeCredentials?.serviceToken}
          </CredentialDisplay>
        </>
      }
      inactiveCredentials={
        <>
          <CredentialDisplay label="令牌名称">{inactiveCredentials?.tokenName}</CredentialDisplay>
          <CredentialDisplay label="令牌 ID">
            {(inactiveCredentials?.tokenId || "")?.toString()}
          </CredentialDisplay>
          <CredentialDisplay label="服务令牌">
            {inactiveCredentials?.serviceToken}
          </CredentialDisplay>
        </>
      }
    />
  );
};

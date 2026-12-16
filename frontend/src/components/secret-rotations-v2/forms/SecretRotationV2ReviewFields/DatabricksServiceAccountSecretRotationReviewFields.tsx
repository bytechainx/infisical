import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const DatabricksServicePrincipalSecretRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.DatabricksServicePrincipalSecret;
    }
  >();

  const [parameters, { clientId, clientSecret }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="服务主体">
          {parameters.servicePrincipalName || parameters.servicePrincipalId}
        </ReviewField>
        {parameters.clientId && <ReviewField label="客户端 ID">{parameters.clientId}</ReviewField>}
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="客户端 ID">{clientId}</ReviewField>
        <ReviewField label="客户端密钥">{clientSecret}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

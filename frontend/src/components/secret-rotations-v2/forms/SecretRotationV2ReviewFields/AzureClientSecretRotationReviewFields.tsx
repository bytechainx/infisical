import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const AzureClientSecretRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.AzureClientSecret;
    }
  >();

  const [parameters, { clientId, clientSecret }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="应用名称">{parameters.appName}</ReviewField>
        <ReviewField label="应用 ID">{parameters.objectId}</ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="客户端 ID">{clientId}</ReviewField>
        <ReviewField label="客户端密钥">{clientSecret}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

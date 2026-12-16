import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const GcpServiceAccountKeyRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.GcpServiceAccountKey;
    }
  >();

  const [parameters, { serviceAccountKey }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="服务账户邮箱">{parameters.serviceAccountEmail}</ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="服务账户密钥">{serviceAccountKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

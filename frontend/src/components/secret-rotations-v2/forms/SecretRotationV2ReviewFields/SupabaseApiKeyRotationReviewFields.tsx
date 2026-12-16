import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { SupabaseApiKeyType } from "@app/hooks/api/secretRotationsV2/types/supabase-api-key-rotation";

import { SecretRotationReviewSection } from "./shared";

const KEY_TYPE_LABELS: Record<SupabaseApiKeyType, string> = {
  [SupabaseApiKeyType.Publishable]: "Publishable",
  [SupabaseApiKeyType.Secret]: "Secret"
};

export const SupabaseApiKeyRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.SupabaseApiKey;
    }
  >();

  const [parameters, { apiKey }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="项目引用">{parameters.projectRef}</ReviewField>
        <ReviewField label="密钥类型">
          {KEY_TYPE_LABELS[parameters.keyType] || parameters.keyType}
        </ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="API 密钥">{apiKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

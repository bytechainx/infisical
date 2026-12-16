import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const LiteLLMApiKeyRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.LiteLLMApiKey;
    }
  >();

  const [{ name, userId, teamId, models, additionalOptions }, { apiKey }] = watch([
    "parameters",
    "secretsMapping"
  ]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="密钥名称">{name}</ReviewField>
        {userId && <ReviewField label="用户">{userId}</ReviewField>}
        {teamId && <ReviewField label="团队">{teamId}</ReviewField>}
        {models && models.length > 0 && (
          <ReviewField label="模型">{models.join(", ")}</ReviewField>
        )}
        <ReviewField label="其他选项" className="w-full">
          {additionalOptions ? (
            <span className="mt-1 block max-h-40 overflow-auto rounded-sm border border-border bg-container p-2 font-mono text-xs break-words whitespace-pre-wrap text-foreground">
              {additionalOptions}
            </span>
          ) : undefined}
        </ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="API 密钥">{apiKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

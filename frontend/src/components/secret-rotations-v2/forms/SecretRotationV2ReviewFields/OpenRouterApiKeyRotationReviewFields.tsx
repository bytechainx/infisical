import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

const LIMIT_RESET_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly"
};

export const OpenRouterApiKeyRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.OpenRouterApiKey;
    }
  >();

  const [parameters, { apiKey }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="密钥名称">{parameters.name}</ReviewField>
        {parameters.workspaceId && (
          <ReviewField label="工作空间 ID">{parameters.workspaceId}</ReviewField>
        )}
        {parameters.limit != null && (
          <ReviewField label="信用额度">${parameters.limit} USD</ReviewField>
        )}
        {parameters.limitReset && (
          <ReviewField label="重置限制">
            {LIMIT_RESET_LABELS[parameters.limitReset] || parameters.limitReset}
          </ReviewField>
        )}
        {parameters.includeByokInLimit != null && (
          <ReviewField label="将 BYOK 计入限额">
            {parameters.includeByokInLimit ? "是" : "否"}
          </ReviewField>
        )}
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="API 密钥">{apiKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

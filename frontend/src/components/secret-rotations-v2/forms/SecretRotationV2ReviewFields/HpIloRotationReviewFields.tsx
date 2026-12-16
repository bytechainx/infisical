import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const HpIloRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.HpIloLocalAccount;
    }
  >();

  const parameters = watch("parameters");
  const secretsMapping = watch("secretsMapping");
  const isSshConnection = watch("connection.app") !== AppConnection.Redfish;

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="用户名">{parameters.username}</ReviewField>
        {isSshConnection && (
          <ReviewField label="轮换方式">
            {parameters.rotationMethod?.replace(/-/g, " ") || "以目标身份登录"}
          </ReviewField>
        )}
        <ReviewField label="密码长度">
          {parameters.passwordRequirements?.length || 32} 个字符
        </ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="用户名键">{secretsMapping.username}</ReviewField>
        <ReviewField label="密码键名">{secretsMapping.password}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const UnixLinuxLocalAccountRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.UnixLinuxLocalAccount;
    }
  >();

  const [parameters, { username, password }] = watch(["parameters", "secretsMapping"]);

  const { passwordRequirements } = parameters;

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="用户名">{parameters.username}</ReviewField>
        <ReviewField label="使用 Sudo">{parameters.useSudo ? "是" : "否"}</ReviewField>
      </SecretRotationReviewSection>
      {passwordRequirements && (
        <SecretRotationReviewSection label="密码要求">
          <ReviewField label="长度">{passwordRequirements.length}</ReviewField>
          <ReviewField label="最少数字数">{passwordRequirements.required.digits}</ReviewField>
          <ReviewField label="最少小写字母数">
            {passwordRequirements.required.lowercase}
          </ReviewField>
          <ReviewField label="最少大写字母数">
            {passwordRequirements.required.uppercase}
          </ReviewField>
          <ReviewField label="最少符号数">{passwordRequirements.required.symbols}</ReviewField>
          <ReviewField label="允许的符号">{passwordRequirements.allowedSymbols}</ReviewField>
        </SecretRotationReviewSection>
      )}
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="用户名">{username}</ReviewField>
        <ReviewField label="密码">{password}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { SecretRotationReviewSection } from "./shared";

export const SnowflakeUserKeyPairRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.SnowflakeUserKeyPair;
    }
  >();

  const [{ username, modulusLength }, { privateKey, publicKey }] = watch([
    "parameters",
    "secretsMapping"
  ]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="用户">{username}</ReviewField>
        <ReviewField label="RSA 模数长度">{`${modulusLength} 位`}</ReviewField>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="私钥">{privateKey}</ReviewField>
        <ReviewField label="公钥">{publicKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

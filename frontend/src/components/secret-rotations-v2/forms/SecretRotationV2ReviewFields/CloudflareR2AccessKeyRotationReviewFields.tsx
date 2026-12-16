import { useFormContext } from "react-hook-form";

import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { Badge } from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { TSecretRotationV2Form } from "../schemas";
import {
  CLOUDFLARE_R2_ACCESS_LEVEL_MAP,
  getR2BucketLabel,
  r2BucketKey
} from "../schemas/cloudflare-r2-access-key-rotation-schema";
import { SecretRotationReviewSection } from "./shared";

export const CloudflareR2AccessKeyRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.CloudflareR2AccessKey;
    }
  >();

  const [parameters, { accessKeyId, secretAccessKey }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <ReviewField label="令牌名称">{parameters.name}</ReviewField>
        <ReviewField label="存储桶">
          <div className="flex flex-wrap items-center gap-2">
            {parameters.buckets.map((bucket) => (
              <Badge key={r2BucketKey(bucket)} variant="neutral">
                {getR2BucketLabel(bucket)}
              </Badge>
            ))}
          </div>
        </ReviewField>
        <ReviewField label="访问级别">
          {CLOUDFLARE_R2_ACCESS_LEVEL_MAP[parameters.accessLevel]}
        </ReviewField>
        {Boolean(parameters.allowedIps?.length) && (
          <ReviewField label="允许的 IP">{parameters.allowedIps?.join(", ")}</ReviewField>
        )}
        {Boolean(parameters.disallowedIps?.length) && (
          <ReviewField label="禁止的 IP">{parameters.disallowedIps?.join(", ")}</ReviewField>
        )}
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="访问密钥 ID">{accessKeyId}</ReviewField>
        <ReviewField label="密钥访问密钥">{secretAccessKey}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

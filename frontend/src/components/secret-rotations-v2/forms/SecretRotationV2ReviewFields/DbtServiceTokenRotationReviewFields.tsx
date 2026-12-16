import { useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { ReviewField } from "@app/components/secret-rotations-v2/forms/shared";
import { Badge } from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { DBT_PERMISSION_SET_MAP } from "../schemas/dbt-service-token-rotation-schema";
import { SecretRotationReviewSection } from "./shared";

export const DbtServiceTokenRotationReviewFields = () => {
  const { watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.DbtServiceToken;
    }
  >();

  const [parameters, { serviceToken }] = watch(["parameters", "secretsMapping"]);

  return (
    <>
      <SecretRotationReviewSection label="参数">
        <div className="grid grid-cols-2 gap-2">
          {parameters.permissionGrants.map((grant, i) => (
            <ReviewField key={`grant-${i + 1}`} label={`权限授予 ${i + 1}`}>
              <div className="flex items-center gap-2">
                <span>{DBT_PERMISSION_SET_MAP[grant.permissionSet].label}</span>
                <Badge variant={grant.projectId ? "neutral" : "info"}>
                  {grant.projectId ? `项目：${grant.projectId}` : "所有项目"}
                </Badge>
              </div>
            </ReviewField>
          ))}
        </div>
      </SecretRotationReviewSection>
      <SecretRotationReviewSection label="密钥映射">
        <ReviewField label="服务令牌">{serviceToken}</ReviewField>
      </SecretRotationReviewSection>
    </>
  );
};

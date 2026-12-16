import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH } from "@app/components/secret-rotations-v2/forms/schemas/gcp-service-account-key-rotation-schema";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Field, FieldFeedback, Input } from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const GcpServiceAccountKeyRotationParametersFields = () => {
  const { control, watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.GcpServiceAccountKey;
    }
  >();

  const isUpdate = Boolean(watch("id"));

  return (
    <Controller
      name="parameters.serviceAccountEmail"
      control={control}
      render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)}>
          <FieldLabelWithTooltip
            htmlFor="gcp-service-account-email"
            tooltip="将要轮换密钥的服务账户。连接的服务账户需要对其拥有 Service Account Key Admin 角色（roles/iam.serviceAccountKeyAdmin）。"
            tooltipClassName="max-w-sm"
          >
            服务账户邮箱
          </FieldLabelWithTooltip>
          <Input
            ref={ref}
            id="gcp-service-account-email"
            disabled={isUpdate}
            value={value}
            onBlur={onBlur}
            onChange={onChange}
            placeholder="my-app@my-project.iam.gserviceaccount.com"
            maxLength={GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH}
            isError={Boolean(error)}
            aria-describedby={
              isUpdate || error?.message ? "gcp-service-account-email-feedback" : undefined
            }
          />
          {(isUpdate || error?.message) && (
            <FieldFeedback
              id="gcp-service-account-email-feedback"
              description={isUpdate ? "无法更新。" : undefined}
              error={error?.message}
            />
          )}
        </Field>
      )}
    />
  );
};

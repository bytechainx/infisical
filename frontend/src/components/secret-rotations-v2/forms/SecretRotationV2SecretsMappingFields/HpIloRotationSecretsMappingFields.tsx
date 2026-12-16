import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { Field, FieldFeedback, FieldLabel, Input } from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const HpIloRotationSecretsMappingFields = () => {
  const { control } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.HpIloLocalAccount;
    }
  >();

  return (
    <>
      <Controller
        name="secretsMapping.username"
        control={control}
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel>用户名</FieldLabel>
            <Input
              ref={ref}
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="ILO_USERNAME"
              isError={Boolean(error)}
              aria-describedby="hp-ilo-secrets-mapping-username-feedback"
            />
            <FieldFeedback
              id="hp-ilo-secrets-mapping-username-feedback"
              description="用于存储 iLO 用户名的密钥"
              error={error?.message}
            />
          </Field>
        )}
      />
      <Controller
        name="secretsMapping.password"
        control={control}
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel>密码</FieldLabel>
            <Input
              ref={ref}
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="ILO_PASSWORD"
              isError={Boolean(error)}
              aria-describedby="hp-ilo-secrets-mapping-password-feedback"
            />
            <FieldFeedback
              id="hp-ilo-secrets-mapping-password-feedback"
              description="用于存储轮换后 iLO 密码的密钥"
              error={error?.message}
            />
          </Field>
        )}
      />
    </>
  );
};

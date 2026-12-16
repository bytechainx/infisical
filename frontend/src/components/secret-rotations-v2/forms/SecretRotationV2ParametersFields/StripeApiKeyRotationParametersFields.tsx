import { useMemo } from "react";
import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { Field, FieldError, Input } from "@app/components/v3";
import { SecretRotation, useSecretRotationV2Option } from "@app/hooks/api/secretRotationsV2";

import { FieldLabelWithTooltip } from "../shared";
import { StripeApiKeyPermissionSelector } from "./StripeApiKeyPermissionSelector";

export const StripeApiKeyRotationParametersFields = () => {
  const { control } = useFormContext<
    TSecretRotationV2Form & { type: SecretRotation.StripeApiKey }
  >();

  const { rotationOption, isLoading: isRotationOptionLoading } = useSecretRotationV2Option(
    SecretRotation.StripeApiKey
  );

  const groups = useMemo(() => rotationOption?.template.permissionGroups ?? [], [rotationOption]);

  return (
    <>
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="secret-rotation-key-name"
              tooltip="可选。此轮换在 Stripe 中创建的每个密钥的名称。Infisical 会在每个名称后附加时间戳，以便区分新旧密钥。若留空，名称默认为 infisical-managed。"
            >
              密钥名称
            </FieldLabelWithTooltip>
            <Input
              id="secret-rotation-key-name"
              placeholder="例如 payments-service"
              value={value ?? ""}
              onChange={onChange}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
        control={control}
        name="parameters.keyName"
      />
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <StripeApiKeyPermissionSelector
              groups={groups}
              value={value ?? []}
              onChange={onChange}
              isLoading={isRotationOptionLoading}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
        control={control}
        name="parameters.permissions"
      />
    </>
  );
};

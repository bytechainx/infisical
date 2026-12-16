import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Field, FieldFeedback, Input } from "@app/components/v3";
import { SecretRotation, useSecretRotationV2Option } from "@app/hooks/api/secretRotationsV2";

import { CreateUserStatementAlert } from "./shared";

export const MongoRotationParametersFields = () => {
  const { control, watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.MongoDBCredentials;
    }
  >();
  const type = watch("type");
  const isUpdate = Boolean(watch("id"));

  const { rotationOption } = useSecretRotationV2Option(type);

  return (
    <>
      <Controller
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip htmlFor="mongodb-username-1">
              数据库用户名 1
            </FieldLabelWithTooltip>
            <Input
              ref={ref}
              id="mongodb-username-1"
              disabled={isUpdate}
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="infisical_user_1"
              isError={Boolean(error)}
            />
            <FieldFeedback
              description={isUpdate ? "无法更新。" : undefined}
              error={error?.message}
            />
          </Field>
        )}
        control={control}
        name="parameters.username1"
      />
      <Controller
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip htmlFor="mongodb-username-2">
              数据库用户名 2
            </FieldLabelWithTooltip>
            <Input
              ref={ref}
              id="mongodb-username-2"
              disabled={isUpdate}
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="infisical_user_2"
              isError={Boolean(error)}
            />
            <FieldFeedback
              description={isUpdate ? "无法更新。" : undefined}
              error={error?.message}
            />
          </Field>
        )}
        control={control}
        name="parameters.username2"
      />
      <CreateUserStatementAlert statement={rotationOption!.template.createUserStatement} />
    </>
  );
};

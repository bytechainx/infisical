import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Field, FieldError, FieldLegend, FieldSet, Input } from "@app/components/v3";

import { DEFAULT_PASSWORD_REQUIREMENTS, TPasswordRequirements } from "../../schemas/shared";

type Props = {
  defaultRequirements?: Omit<TPasswordRequirements, "allowedSymbols"> & {
    allowedSymbols?: string;
  };
};

export const PasswordRequirementsFields = ({
  defaultRequirements = DEFAULT_PASSWORD_REQUIREMENTS
}: Props) => {
  const { control } = useFormContext<TSecretRotationV2Form>();

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">密码要求</FieldLegend>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Controller
          control={control}
          name="parameters.passwordRequirements.length"
          defaultValue={defaultRequirements.length}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="要生成的密码长度">
                密码长度
              </FieldLabelWithTooltip>
              <Input
                type="number"
                min={1}
                max={250}
                {...field}
                isError={Boolean(error)}
                onChange={(event) => {
                  const { value } = event.target;
                  field.onChange(value === "" ? value : Number(value));
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.passwordRequirements.required.digits"
          defaultValue={defaultRequirements.required.digits}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="最少数字数量">
                数字位数
              </FieldLabelWithTooltip>
              <Input
                type="number"
                min={0}
                {...field}
                isError={Boolean(error)}
                onChange={(event) => {
                  const { value } = event.target;
                  field.onChange(value === "" ? value : Number(value));
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.passwordRequirements.required.lowercase"
          defaultValue={defaultRequirements.required.lowercase}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="最少小写字符数量">
                小写字符数
              </FieldLabelWithTooltip>
              <Input
                type="number"
                min={0}
                {...field}
                isError={Boolean(error)}
                onChange={(event) => {
                  const { value } = event.target;
                  field.onChange(value === "" ? value : Number(value));
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.passwordRequirements.required.uppercase"
          defaultValue={defaultRequirements.required.uppercase}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="最少大写字符数量">
                大写字母数量
              </FieldLabelWithTooltip>
              <Input
                type="number"
                min={0}
                {...field}
                isError={Boolean(error)}
                onChange={(event) => {
                  const { value } = event.target;
                  field.onChange(value === "" ? value : Number(value));
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.passwordRequirements.required.symbols"
          defaultValue={defaultRequirements.required.symbols}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="最少符号数量">
                符号数量
              </FieldLabelWithTooltip>
              <Input
                type="number"
                min={0}
                {...field}
                isError={Boolean(error)}
                onChange={(event) => {
                  const { value } = event.target;
                  field.onChange(value === "" ? value : Number(value));
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.passwordRequirements.allowedSymbols"
          defaultValue={defaultRequirements.allowedSymbols}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="生成密码时使用的符号">
                允许的符号
              </FieldLabelWithTooltip>
              <Input placeholder="-_.~!*" {...field} isError={Boolean(error)} />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      </div>
    </FieldSet>
  );
};

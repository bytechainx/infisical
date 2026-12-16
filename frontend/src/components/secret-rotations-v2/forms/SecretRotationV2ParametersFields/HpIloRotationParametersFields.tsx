import { useEffect } from "react";
import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Field,
  FieldError,
  FieldFeedback,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { HpIloRotationMethod } from "@app/hooks/api/secretRotationsV2/types/hp-ilo-rotation";

import { PasswordRequirementsFields } from "./shared";

// iLO 5 has a maximum password length of 39 characters
const HP_ILO_DEFAULT_PASSWORD_REQUIREMENTS = {
  length: 39,
  required: {
    lowercase: 1,
    uppercase: 1,
    digits: 1,
    symbols: 0
  }
};

const getRotationMethodHelperText = (
  isUpdate: boolean,
  value?: HpIloRotationMethod
): string | undefined => {
  if (isUpdate) return "Cannot be updated.";
  if (value === HpIloRotationMethod.LoginAsRoot) {
    return "The SSH connection credentials will change the target user's password";
  }
  return "The target user will change their own password";
};

export const HpIloRotationParametersFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.HpIloLocalAccount;
    }
  >();

  const id = watch("id");
  const rotationMethod = watch("parameters.rotationMethod", HpIloRotationMethod.LoginAsRoot);
  const isUpdate = Boolean(id);
  const isSshConnection = watch("connection.app") !== AppConnection.Redfish;

  // Redfish Connections always rotate with the connection's credentials, so a method picked while an SSH
  // Connection was selected must not carry over
  useEffect(() => {
    if (isSshConnection || isUpdate) return;
    setValue("parameters.rotationMethod", undefined);
    setValue("temporaryParameters", undefined);
  }, [isSshConnection, isUpdate, setValue]);

  return (
    <>
      {isSshConnection && (
        <Controller
          name="parameters.rotationMethod"
          control={control}
          defaultValue={HpIloRotationMethod.LoginAsRoot}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip
                tooltip={
                  <>
                    <span>决定轮换的执行方式：</span>
                    <ul className="mt-2 ml-4 flex list-disc flex-col gap-2">
                      <li>
                        <span className="font-medium">以 Root 登录</span> - 将使用所关联应用连接的 SSH 连接凭据来更改目标用户的密码。
                      </li>
                      <li>
                        <span className="font-medium">以目标身份登录</span> - 目标用户将使用其自己的凭据进行身份验证并更改自己的密码。
                      </li>
                    </ul>
                  </>
                }
                tooltipClassName="max-w-sm"
              >
                轮换方式
              </FieldLabelWithTooltip>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => {
                  setValue("temporaryParameters", {
                    password: ""
                  });
                  onChange(val);
                }}
              >
                <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-w-none">
                  {Object.values(HpIloRotationMethod).map((method) => (
                    <SelectItem value={method} className="capitalize" key={method}>
                      {method.replace(/-/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldFeedback
                id="hp-ilo-rotation-method-feedback"
                description={getRotationMethodHelperText(isUpdate, value)}
                error={error?.message}
              />
            </Field>
          )}
        />
      )}
      <div className="flex gap-3">
        <Controller
          name="parameters.username"
          control={control}
          render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
            <Field className="flex-1" data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip
                htmlFor="hp-ilo-target-username"
                tooltip="要轮换密码的账户的 HP iLO 用户名。"
                tooltipClassName="max-w-sm"
              >
                目标用户名
              </FieldLabelWithTooltip>
              <Input
                ref={ref}
                id="hp-ilo-target-username"
                disabled={isUpdate}
                value={value}
                onBlur={onBlur}
                onChange={onChange}
                placeholder="ilo_user"
                isError={Boolean(error)}
                aria-describedby={
                  isUpdate || error?.message ? "hp-ilo-target-username-feedback" : undefined
                }
              />
              {(isUpdate || error?.message) && (
                <FieldFeedback
                  id="hp-ilo-target-username-feedback"
                  description={isUpdate ? "无法更新。" : undefined}
                  error={error?.message}
                />
              )}
            </Field>
          )}
        />
        {!isUpdate && isSshConnection && rotationMethod === HpIloRotationMethod.LoginAsTarget && (
          <Controller
            name="temporaryParameters.password"
            control={control}
            render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
              <Field className="flex-1" data-invalid={Boolean(error)}>
                <FieldLabelWithTooltip
                  htmlFor="hp-ilo-current-password"
                  tooltip="目标用户的当前密码。初始轮换设置时必填。"
                >
                  当前密码
                </FieldLabelWithTooltip>
                <Input
                  ref={ref}
                  id="hp-ilo-current-password"
                  value={value}
                  onBlur={onBlur}
                  onChange={onChange}
                  type="password"
                  placeholder="****************"
                  isError={Boolean(error)}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
        )}
      </div>
      <PasswordRequirementsFields defaultRequirements={HP_ILO_DEFAULT_PASSWORD_REQUIREMENTS} />
    </>
  );
};

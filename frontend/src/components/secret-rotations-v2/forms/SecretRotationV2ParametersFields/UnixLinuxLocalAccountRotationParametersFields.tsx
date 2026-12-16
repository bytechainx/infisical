import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { ValidationRuleOverrideNotice } from "@app/components/secret-validation/ValidationRuleOverrideNotice";
import {
  Checkbox,
  Field,
  FieldContent,
  FieldError,
  FieldFeedback,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { UnixLinuxLocalAccountRotationMethod } from "@app/hooks/api/secretRotationsV2/types/unix-linux-local-account-rotation";
import {
  SecretRotationRuleProvider,
  SecretValidationRuleType
} from "@app/hooks/api/secretValidationRules";

import { PasswordRequirementsFields } from "./shared";

export const UnixLinuxLocalAccountRotationParametersFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.UnixLinuxLocalAccount;
    }
  >();

  const id = watch("id");
  const environmentSlug = watch("environment")?.slug;
  const secretPath = watch("secretPath");
  const rotationMethod = watch(
    "parameters.rotationMethod",
    UnixLinuxLocalAccountRotationMethod.LoginAsTarget
  );
  const isUpdate = Boolean(id);

  return (
    <>
      <Controller
        name="parameters.rotationMethod"
        control={control}
        defaultValue={UnixLinuxLocalAccountRotationMethod.LoginAsTarget}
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
                {Object.values(UnixLinuxLocalAccountRotationMethod).map((method) => (
                  <SelectItem value={method} className="capitalize" key={method}>
                    {method.replace(/-/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldFeedback
              id="unix-linux-rotation-method-feedback"
              description={
                <>
                  {isUpdate && "无法更新。"}
                  {!isUpdate &&
                    value === UnixLinuxLocalAccountRotationMethod.LoginAsRoot &&
                    "该 SSH 连接凭据将更改目标用户的密码"}
                  {!isUpdate &&
                    value !== UnixLinuxLocalAccountRotationMethod.LoginAsRoot &&
                    "目标用户将修改自己的密码"}
                </>
              }
              error={error?.message}
            />
          </Field>
        )}
      />
      {rotationMethod === UnixLinuxLocalAccountRotationMethod.LoginAsRoot && (
        <Controller
          name="parameters.useSudo"
          control={control}
          defaultValue
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field orientation="horizontal" data-invalid={Boolean(error)}>
              <Checkbox
                id="useSudo"
                isChecked={value}
                onCheckedChange={(checked) => onChange(checked)}
              />
              <FieldContent>
                <FieldLabelWithTooltip
                  htmlFor="useSudo"
                  tooltip="启用时，使用 'sudo passwd' 更改密码；禁用时，直接使用 'passwd'。如果 SSH 连接用户需要 sudo 权限才能更改其他用户的密码，请启用此项。若 sudo 提示输入密码，系统将自动提供应用连接密码。"
                  tooltipClassName="max-w-sm"
                >
                  使用 sudo 更改密码
                </FieldLabelWithTooltip>
              </FieldContent>
              <FieldError>{error?.message}</FieldError>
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
                htmlFor="unix-linux-target-username"
                tooltip="要轮换密码的账户的 Unix/Linux 用户名。"
                tooltipClassName="max-w-sm"
              >
                目标用户名
              </FieldLabelWithTooltip>
              <Input
                ref={ref}
                id="unix-linux-target-username"
                disabled={isUpdate}
                value={value}
                onBlur={onBlur}
                onChange={onChange}
                placeholder="appuser"
                isError={Boolean(error)}
                aria-describedby={
                  isUpdate || error?.message ? "unix-linux-target-username-feedback" : undefined
                }
              />
              {(isUpdate || error?.message) && (
                <FieldFeedback
                  id="unix-linux-target-username-feedback"
                  description={isUpdate ? "无法更新。" : undefined}
                  error={error?.message}
                />
              )}
            </Field>
          )}
        />
        {!isUpdate && rotationMethod === UnixLinuxLocalAccountRotationMethod.LoginAsTarget && (
          <Controller
            name="temporaryParameters.password"
            control={control}
            render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
              <Field className="flex-1" data-invalid={Boolean(error)}>
                <FieldLabelWithTooltip
                  htmlFor="unix-linux-current-password"
                  tooltip="目标用户的当前密码。初始轮换设置时必填。"
                >
                  当前密码
                </FieldLabelWithTooltip>
                <Input
                  ref={ref}
                  id="unix-linux-current-password"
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
      <ValidationRuleOverrideNotice
        type={SecretValidationRuleType.SecretRotations}
        provider={SecretRotationRuleProvider.UnixLinuxLocalAccount}
        environmentSlug={environmentSlug}
        secretPath={secretPath}
      />
      <PasswordRequirementsFields />
    </>
  );
};

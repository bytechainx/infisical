import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { ValidationRuleOverrideNotice } from "@app/components/secret-validation/ValidationRuleOverrideNotice";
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
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { LdapPasswordRotationMethod } from "@app/hooks/api/secretRotationsV2/types/ldap-password-rotation";
import {
  SecretRotationRuleProvider,
  SecretValidationRuleType
} from "@app/hooks/api/secretValidationRules";

import { PasswordRequirementsFields } from "./shared";

export const LdapPasswordRotationParametersFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.LdapPassword;
    }
  >();

  const [id, rotationMethod] = watch(["id", "parameters.rotationMethod"]);
  const environmentSlug = watch("environment")?.slug;
  const secretPath = watch("secretPath");
  const isUpdate = Boolean(id);

  return (
    <>
      <Controller
        name="parameters.rotationMethod"
        control={control}
        defaultValue={LdapPasswordRotationMethod.ConnectionPrincipal}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              tooltip={
                <>
                  <span>决定轮换的执行方式：</span>
                  <ul className="mt-2 ml-4 flex list-disc flex-col gap-2">
                    <li>
                      <span className="font-medium">连接主体</span> - 连接主体将轮换目标主体的密码。
                    </li>
                    <li>
                      <span className="font-medium">目标主体</span> - 目标主体将自行轮换其密码。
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
                setValue(
                  "temporaryParameters",
                  val === LdapPasswordRotationMethod.TargetPrincipal
                    ? {
                        password: ""
                      }
                    : undefined
                );
                onChange(val);
              }}
            >
              <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-w-none">
                {Object.values(LdapPasswordRotationMethod).map((method) => (
                  <SelectItem value={method} className="capitalize" key={method}>
                    {method.replace("-", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldFeedback
              id="ldap-rotation-method-feedback"
              description={
                <>
                  {isUpdate && "无法更新。"}
                  {!isUpdate &&
                    value === LdapPasswordRotationMethod.ConnectionPrincipal &&
                    "连接主体将轮换目标主体的密码"}
                  {!isUpdate &&
                    value !== LdapPasswordRotationMethod.ConnectionPrincipal &&
                    "目标主体将轮换其自身密码"}
                </>
              }
              error={error?.message}
            />
          </Field>
        )}
      />
      <div className="flex gap-3">
        <Controller
          name="parameters.dn"
          control={control}
          render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
            <Field className="flex-1" data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip
                htmlFor="ldap-target-dn"
                tooltip="您要执行密码轮换的主体的 DN/UPN。"
                tooltipClassName="max-w-sm"
              >
                目标主体的 DN/UPN
              </FieldLabelWithTooltip>
              <Input
                ref={ref}
                id="ldap-target-dn"
                disabled={isUpdate}
                value={value}
                onBlur={onBlur}
                onChange={onChange}
                placeholder="CN=John,OU=Users,DC=example,DC=com"
                isError={Boolean(error)}
                aria-describedby={
                  isUpdate || error?.message ? "ldap-target-dn-feedback" : undefined
                }
              />
              {(isUpdate || error?.message) && (
                <FieldFeedback
                  id="ldap-target-dn-feedback"
                  description={isUpdate ? "无法更新。" : undefined}
                  error={error?.message}
                />
              )}
            </Field>
          )}
        />
        {rotationMethod === LdapPasswordRotationMethod.TargetPrincipal && !isUpdate && (
          <Controller
            name="temporaryParameters.password"
            control={control}
            render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
              <Field className="flex-1" data-invalid={Boolean(error)}>
                <FieldLabelWithTooltip htmlFor="ldap-target-password">
                  目标主体的密码
                </FieldLabelWithTooltip>
                <Input
                  ref={ref}
                  id="ldap-target-password"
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
        provider={SecretRotationRuleProvider.LdapPassword}
        environmentSlug={environmentSlug}
        secretPath={secretPath}
      />
      <PasswordRequirementsFields />
    </>
  );
};

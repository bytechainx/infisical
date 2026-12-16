import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import { VaultLdapImportModal } from "@app/components/external-migrations";
import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  Field,
  FieldContent,
  FieldError,
  FieldFeedback,
  FieldLabel,
  FieldTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import { ProjectPermissionSub, useProject } from "@app/context";
import { useCanUseProjectAppConnectionImport } from "@app/hooks";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";
import type { VaultLdapRole } from "@app/hooks/api/migration/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderRendererProps
} from "../types";
import {
  getLdapCreateDefaultValues,
  getLdapCreatePayload,
  getLdapEditDefaultValues,
  getLdapEditPayload,
  getLdapVaultImportValues,
  LDAP_CUSTOM_RENDERER_REASONS,
  ldapCreateFormSchema,
  LdapCredentialType,
  ldapEditFormSchema,
  TLdapFormValues
} from "./ldapContract";

const LdapFields = ({ mode }: TDynamicSecretProviderRendererProps) => {
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { projectId } = useProject();
  const canImport = useCanUseProjectAppConnectionImport(ProjectPermissionSub.Secrets);
  const { data: connections = [] } = useListAvailableAppConnections(
    AppConnection.HCVault,
    projectId,
    { enabled: mode === "create" && canImport }
  );
  const { control, reset, setValue, watch } = useFormContext<TLdapFormValues>();
  const credentialType = watch("inputs.credentialType");
  const common = [
    {
      name: "inputs.url",
      type: "text",
      label: "URL",
      placeholder: "ldaps://ldap.example.com:636"
    },
    {
      name: "inputs.binddn",
      type: "text",
      label: "绑定 DN",
      placeholder: "cn=admin,dc=example,dc=com",
      layout: "half"
    },
    {
      name: "inputs.bindpass",
      type: "secret",
      label: "绑定密码",
      placeholder: "输入绑定密码",
      layout: "half",
      autoComplete: "new-password"
    },
    {
      name: "inputs.ca",
      type: "textarea",
      label: "CA",
      placeholder: "-----BEGIN CERTIFICATE----- ...",
      isOptional: true
    }
  ] satisfies readonly TDynamicSecretProviderField<TLdapFormValues>[];
  const handleImport = (role: VaultLdapRole) => {
    try {
      const currentInputs = watch("inputs");
      const importedValues = getLdapVaultImportValues(role);
      reset({
        ...watch(),
        ...importedValues,
        inputs: {
          ...currentInputs,
          ...importedValues.inputs,
          bindpass: currentInputs.bindpass
        }
      });
      createNotification({
        type: "info",
        text: "已成功从 HashiCorp Vault 加载配置"
      });
    } catch {
      createNotification({
        type: "error",
        text: "从 HashiCorp Vault 加载配置失败"
      });
    }
  };
  return (
    <>
      {mode === "create" && canImport && connections.length > 0 && (
        <Alert variant="info">
          <InfoIcon />
          <AlertDescription>
            <span>从 HashiCorp Vault 加载值。</span>
            <AlertAction>
              <Button type="button" size="sm" variant="info" onClick={() => setIsImportOpen(true)}>
                从 Vault 加载
              </Button>
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}
      <DynamicSecretProviderGroup id="ldap-connection" presentation="panel">
        <DynamicSecretProviderFields fields={common} />
        <Controller
          control={control}
          name="inputs.sslRejectUnauthorized"
          render={({ field, fieldState: { error } }) => (
            <Field orientation="horizontal" data-invalid={Boolean(error)}>
              <FieldContent>
                <FieldTitle>SSL 拒绝未授权</FieldTitle>
                <FieldFeedback
                  id="ldap-ssl-reject-feedback"
                  description="根据提供的证书颁发机构验证服务器证书。"
                  error={error?.message}
                />
              </FieldContent>
              <Toggle
                ref={field.ref}
                checked={field.value}
                onBlur={field.onBlur}
                onCheckedChange={field.onChange}
                aria-label="SSL 拒绝未授权"
              />
            </Field>
          )}
        />
      </DynamicSecretProviderGroup>
      <DynamicSecretProviderGroup id="ldap-configuration" presentation="panel">
        <Controller
          control={control}
          name="inputs.credentialType"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="ldap-credential-type">凭据类型</FieldLabel>
              <Select
                value={field.value}
                onValueChange={(value) => {
                  // Radix Select can emit a spurious empty onValueChange while options mount.
                  if (!value || value === field.value) return;
                  field.onChange(value);
                  if (value === LdapCredentialType.Dynamic) setValue("inputs.rotationLdif", "");
                  else {
                    setValue("inputs.creationLdif", "");
                    setValue("inputs.revocationLdif", "");
                    setValue("inputs.rollbackLdif", "");
                  }
                }}
              >
                <SelectTrigger
                  ref={field.ref}
                  id="ldap-credential-type"
                  onBlur={field.onBlur}
                  isError={Boolean(error)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={LdapCredentialType.Dynamic}>动态</SelectItem>
                  <SelectItem value={LdapCredentialType.Static}>静态</SelectItem>
                </SelectContent>
              </Select>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        {credentialType === LdapCredentialType.Dynamic ? (
          <DynamicSecretProviderFields
            fields={[
              { name: "inputs.creationLdif", type: "textarea", label: "创建 LDIF" },
              { name: "inputs.revocationLdif", type: "textarea", label: "吊销 LDIF" },
              {
                name: "inputs.rollbackLdif",
                type: "textarea",
                label: "回滚 LDIF",
                isOptional: true
              }
            ]}
          />
        ) : (
          <DynamicSecretProviderFields
            fields={[{ name: "inputs.rotationLdif", type: "textarea", label: "轮换 LDIF" }]}
          />
        )}
        <DynamicSecretProviderFields
          fields={[
            {
              name: "usernameTemplate",
              type: "text",
              label: "用户名模板",
              placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
            }
          ]}
        />
      </DynamicSecretProviderGroup>
      <VaultLdapImportModal
        isOpen={isImportOpen}
        onOpenChange={setIsImportOpen}
        appConnections={connections}
        onImport={handleImport}
      />
    </>
  );
};
export const ldapDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Ldap,
  label: "LDAP",
  customRenderer: {
    reasons: LDAP_CUSTOM_RENDERER_REASONS,
    Component: LdapFields
  },
  create: {
    schema: ldapCreateFormSchema,
    getDefaultValues: getLdapCreateDefaultValues,
    toPayload: getLdapCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: ldapEditFormSchema,
    getDefaultValues: getLdapEditDefaultValues,
    toPayload: getLdapEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

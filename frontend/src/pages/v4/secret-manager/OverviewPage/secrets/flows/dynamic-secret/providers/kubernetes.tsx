import { useEffect } from "react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field, FieldError } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  getKubernetesCreateDefaultValues,
  getKubernetesCreatePayload,
  getKubernetesEditDefaultValues,
  getKubernetesEditPayload,
  KubernetesAuthMethod,
  kubernetesCreateFormSchema,
  kubernetesEditFormSchema,
  KubernetesRoleType,
  normalizeKubernetesGatewayValueForMode,
  type TKubernetesFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/kubernetesContract";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/schemas";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import {
  DynamicSecretProviders,
  KubernetesDynamicSecretCredentialType
} from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const authMethodField = [
  {
    name: "inputs.authMethod",
    type: "select",
    label: "认证方式",
    description:
      "令牌模式直接使用 API 令牌；网关模式使用集群中网关的服务账户。",
    options: [
      { label: "令牌（API）", value: KubernetesAuthMethod.Api },
      { label: "网关", value: KubernetesAuthMethod.Gateway }
    ]
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const clusterUrlField = [
  {
    name: "inputs.url",
    type: "text",
    label: "集群 URL",
    placeholder: "https://kubernetes.example.com:6443"
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const clusterTokenField = [
  {
    name: "inputs.clusterToken",
    type: "secret",
    label: "集群令牌",
    placeholder: "输入服务账户令牌",
    autoComplete: "new-password"
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const credentialTypeField = [
  {
    name: "inputs.credentialType",
    type: "select",
    label: "凭据类型",
    description:
      "静态模式为预定义服务账户生成令牌；动态模式创建临时服务账户并分配角色。",
    options: [
      { label: "静态", value: KubernetesDynamicSecretCredentialType.Static },
      { label: "动态", value: KubernetesDynamicSecretCredentialType.Dynamic }
    ]
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const serviceAccountField = [
  {
    name: "inputs.serviceAccountName",
    type: "text",
    label: "服务账户名称",
    placeholder: "infisical-dynamic-secrets",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const usernameTemplateField = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE,
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const namespaceField = (isStatic: boolean) =>
  [
    {
      name: "inputs.namespace",
      type: "text",
      label: isStatic ? "命名空间" : "允许的命名空间",
      placeholder: isStatic ? "default" : "default,production",
      layout: "half"
    }
  ] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

const roleFields = [
  {
    name: "inputs.roleType",
    type: "select",
    label: "角色类型",
    layout: "half",
    options: [
      { label: "集群角色", value: KubernetesRoleType.ClusterRole },
      { label: "角色", value: KubernetesRoleType.Role }
    ]
  },
  {
    name: "inputs.role",
    type: "text",
    label: "角色",
    placeholder: "view",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TKubernetesFormValues>[];

function KubernetesFields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  const { control, getValues, setValue, watch } = useFormContext<TKubernetesFormValues>();
  const audienceFields = useFieldArray({ control, name: "inputs.audiences" });
  const sslEnabled = watch("inputs.sslEnabled");
  const credentialType = watch("inputs.credentialType");
  const authMethod = watch("inputs.authMethod");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  const isStatic = credentialType === KubernetesDynamicSecretCredentialType.Static;

  useEffect(() => {
    if (
      credentialType === KubernetesDynamicSecretCredentialType.Dynamic &&
      !getValues("usernameTemplate")
    ) {
      setValue("usernameTemplate", DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE);
    }
  }, [credentialType, getValues, setValue]);

  return (
    <>
      <ProviderGroup id="kubernetes-connection">
        <Controller
          control={control}
          name="inputs.gatewayId"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="网关" error={fieldError(error)}>
              <GatewayPicker
                label="网关"
                invalid={Boolean(error)}
                value={{ gatewayId: field.value ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: nextGatewayId, gatewayPoolId: nextGatewayPoolId }) => {
                  field.onChange(normalizeKubernetesGatewayValueForMode(mode, nextGatewayId));
                  setValue(
                    "inputs.gatewayPoolId",
                    normalizeKubernetesGatewayValueForMode(mode, nextGatewayPoolId),
                    { shouldDirty: true }
                  );
                }}
              />
            </Field>
          )}
        />

        <ProviderFields fields={authMethodField} />

        {authMethod === KubernetesAuthMethod.Api && (
          <>
            <ProviderFields fields={clusterUrlField} />
            <Controller
              control={control}
              name="inputs.sslEnabled"
              render={({ field }) => (
                <Switch
                  ref={field.ref}
                  layout="row"
                  label="启用 SSL"
                  description="将 CA 留空以使用系统 CA。"
                  checked={field.value}
                  onBlur={field.onBlur}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Controller
              control={control}
              name="inputs.ca"
              render={({ field, fieldState: { error } }) => (
                <Field wide label="CA" optional error={fieldError(error)}>
                  <Textarea
                    ref={field.ref}
                    name={field.name}
                    value={field.value ?? ""}
                    placeholder="-----BEGIN CERTIFICATE----- ..."
                    disabled={!sslEnabled}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                  />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="inputs.sslRejectUnauthorized"
              render={({ field, fieldState: { error } }) => (
                <Stack gap={4}>
                  <Switch
                    ref={field.ref}
                    layout="row"
                    label="SSL 拒绝未授权"
                    description="拒绝非由所提供 CA 签名的服务器证书。"
                    checked={field.value ?? true}
                    disabled={!sslEnabled}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                    aria-invalid={Boolean(error) || undefined}
                  />
                  {fieldError(error) && <FieldError>{fieldError(error)}</FieldError>}
                </Stack>
              )}
            />
            <ProviderFields fields={clusterTokenField} />
          </>
        )}

        <ProviderFields fields={credentialTypeField} />
        <ProviderFields
          fields={[
            ...(isStatic ? serviceAccountField : usernameTemplateField),
            ...namespaceField(isStatic)
          ]}
        />

        {!isStatic && <ProviderFields fields={roleFields} />}
      </ProviderGroup>

      <ProviderGroup id="kubernetes-audiences" surface title="受众">
        <Stack gap={12}>
          {audienceFields.fields.map((audience, index) => (
            <div key={audience.id} className="flex items-end gap-3">
              <Controller
                control={control}
                name={`inputs.audiences.${index}`}
                render={({ field, fieldState: { error } }) => (
                  <Field wide className="flex-1" label="受众" error={fieldError(error)}>
                    <Input
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      placeholder="输入受众 (Audience)"
                      invalid={Boolean(error)}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                    />
                  </Field>
                )}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                icon="trash"
                iconOnly
                aria-label={`移除受众 ${index + 1}`}
                onClick={() => audienceFields.remove(index)}
              >
                {`移除受众 ${index + 1}`}
              </Button>
            </div>
          ))}
          <div>
            <Button
              variant="outline"
              type="button"
              size="sm"
              icon="plus"
              onClick={() => audienceFields.append("")}
            >
              添加受众
            </Button>
          </div>
        </Stack>
      </ProviderGroup>
    </>
  );
}

export const kubernetesFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Kubernetes,
  label: "Kubernetes",
  schema: kubernetesCreateFormSchema,
  getDefaultValues: getKubernetesCreateDefaultValues,
  toPayload: getKubernetesCreatePayload,
  Renderer: KubernetesFields,
  submitLabel: "Submit",
  edit: {
    schema: kubernetesEditFormSchema,
    getDefaultValues: getKubernetesEditDefaultValues,
    toPayload: getKubernetesEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

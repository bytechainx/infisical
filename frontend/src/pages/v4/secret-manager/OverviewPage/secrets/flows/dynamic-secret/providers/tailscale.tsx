import { useFormContext } from "react-hook-form";

import {
  getTailscaleCreateDefaultValues,
  getTailscaleCreatePayload,
  getTailscaleEditDefaultValues,
  getTailscaleEditPayload,
  tailscaleCreateFormSchema,
  tailscaleEditFormSchema,
  TTailscaleFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/tailscaleContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import {
  DynamicSecretProviders,
  TailscaleAuthMethod,
  TailscaleKeyAuthType
} from "@app/hooks/api/dynamicSecret/types";

import { ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider } from "../types";

type TTailscaleField = TDynamicSecretProviderField<TTailscaleFormValues>;

const methodField: TTailscaleField = {
  name: "inputs.auth.method",
  type: "select",
  label: "认证方式",
  options: [
    { label: "API 密钥", value: TailscaleAuthMethod.ApiKey },
    { label: "OAuth", value: TailscaleAuthMethod.OAuth }
  ]
};

const commonFields = [
  {
    name: "inputs.authType",
    type: "select",
    label: "密钥类型",
    options: [
      { label: "认证密钥", value: TailscaleKeyAuthType.AuthKeys },
      { label: "OAuth 密钥", value: TailscaleKeyAuthType.OAuthKeys },
      { label: "联合密钥", value: TailscaleKeyAuthType.FederatedKeys }
    ]
  },
  {
    name: "inputs.tailnet",
    type: "text",
    label: "Tailnet",
    placeholder: "example.com 或 -",
    description: "使用 '-' 表示令牌所有者的默认 tailnet，或提供 tailnet 名称。"
  },
  {
    name: "inputs.description",
    type: "text",
    label: "描述",
    placeholder: "Infisical 动态访问",
    isOptional: true
  },
  {
    name: "inputs.tags",
    type: "text",
    label: "标签",
    placeholder: "tag:ci,tag:prod",
    isOptional: true,
    description: "以逗号分隔。"
  }
] satisfies readonly TTailscaleField[];

const apiKeyFields = [
  {
    name: "inputs.auth.apiKey",
    type: "secret",
    label: "API 密钥",
    placeholder: "tskey-api-...",
    autoComplete: "new-password"
  }
] satisfies readonly TTailscaleField[];

const oauthFields = [
  {
    name: "inputs.auth.clientId",
    type: "text",
    label: "客户端 ID",
    placeholder: "输入 OAuth 客户端 ID",
    layout: "half"
  },
  {
    name: "inputs.auth.clientSecret",
    type: "secret",
    label: "客户端密钥",
    placeholder: "输入 OAuth 客户端密钥",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TTailscaleField[];

const scopesFields = [
  {
    name: "inputs.scopes",
    type: "text",
    label: "范围",
    placeholder: "devices:core,users:read",
    description: "以逗号分隔。"
  }
] satisfies readonly TTailscaleField[];

const federatedFields = [
  {
    name: "inputs.issuer",
    type: "text",
    label: "颁发者",
    placeholder: "https://issuer.example.com",
    description: "必须是 HTTPS URL。"
  },
  {
    name: "inputs.subject",
    type: "text",
    label: "主题",
    placeholder: "service-account@example.com"
  },
  {
    name: "inputs.audience",
    type: "text",
    label: "受众",
    placeholder: "tailscale",
    isOptional: true
  }
] satisfies readonly TTailscaleField[];

const authKeyFields = [
  {
    name: "inputs.reusable",
    type: "switch",
    label: "可重复使用",
    description: "允许此认证密钥被多次使用。"
  },
  {
    name: "inputs.preauthorized",
    type: "switch",
    label: "预授权",
    description: "无需审批步骤即可授权设备。"
  }
] satisfies readonly TTailscaleField[];

function TailscaleFields() {
  const { watch } = useFormContext<TTailscaleFormValues>();
  const authMethod = watch("inputs.auth.method");
  const authType = watch("inputs.authType");

  return (
    <ProviderGroup id="tailscale-configuration">
      <ProviderFields
        fields={[
          methodField,
          ...(authMethod === TailscaleAuthMethod.ApiKey ? apiKeyFields : oauthFields),
          ...commonFields
        ]}
      />
      {authType !== TailscaleKeyAuthType.AuthKeys && <ProviderFields fields={scopesFields} />}
      {authType === TailscaleKeyAuthType.FederatedKeys && (
        <ProviderFields fields={federatedFields} />
      )}
      {authType === TailscaleKeyAuthType.AuthKeys && <ProviderFields fields={authKeyFields} />}
    </ProviderGroup>
  );
}

export const tailscaleFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Tailscale,
  label: "Tailscale",
  schema: tailscaleCreateFormSchema,
  getDefaultValues: getTailscaleCreateDefaultValues,
  toPayload: getTailscaleCreatePayload,
  Renderer: TailscaleFields,
  submitLabel: "Submit",
  edit: {
    schema: tailscaleEditFormSchema,
    getDefaultValues: getTailscaleEditDefaultValues,
    toPayload: getTailscaleEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

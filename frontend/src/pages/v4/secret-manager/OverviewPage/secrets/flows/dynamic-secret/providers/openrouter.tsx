import {
  getOpenRouterCreateDefaultValues,
  getOpenRouterCreatePayload,
  getOpenRouterEditDefaultValues,
  getOpenRouterEditPayload,
  OPEN_ROUTER_NO_LIMIT_RESET,
  openRouterCreateFormSchema,
  openRouterEditFormSchema,
  type TOpenRouterFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/openRouterContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders, OpenRouterLimitReset } from "@app/hooks/api/dynamicSecret/types";

import { ProviderFields, ProviderGroup, usernameTemplateFieldDefinition } from "../fields";
import { type DynamicSecretRendererProps, defineFlowProvider } from "../types";

type TOpenRouterField = TDynamicSecretProviderField<TOpenRouterFormValues>;

const createKeyField: TOpenRouterField = {
  name: "inputs.managementKey",
  type: "secret",
  label: "管理密钥",
  placeholder: "sk-or-v1-...",
  autoComplete: "new-password",
  description:
    "OpenRouter 管理 API 密钥。Infisical 使用它为每个租约创建和删除 API 密钥。"
};

const editKeyField: TOpenRouterField = {
  name: "inputs.managementKey",
  type: "secret",
  label: "管理密钥",
  placeholder: "••••••••",
  autoComplete: "new-password",
  isOptional: true,
  description: "留空以保留当前管理密钥。"
};

const keySettingsFields = [
  {
    name: "inputs.workspaceId",
    type: "text",
    label: "工作空间 ID",
    placeholder: "0df9e665-d932-5740-b2c7-b52af166bc11",
    description: "要在其中创建密钥的 OpenRouter 工作空间，默认为默认工作空间。",
    isOptional: true
  },
  {
    name: "inputs.limit",
    type: "text",
    label: "信用额度 (USD)",
    placeholder: "无限制",
    isOptional: true,
    layout: "half"
  },
  {
    name: "inputs.limitReset",
    type: "select",
    label: "限制重置",
    layout: "half",
    options: [
      { label: "从不", value: OPEN_ROUTER_NO_LIMIT_RESET },
      { label: "每日", value: OpenRouterLimitReset.Daily },
      { label: "每周", value: OpenRouterLimitReset.Weekly },
      { label: "每月", value: OpenRouterLimitReset.Monthly }
    ]
  },
  {
    name: "inputs.includeByokInLimit",
    type: "switch",
    label: "将 BYOK 用量计入限额",
    description: "将通过您自有提供程序密钥产生的用量计入额度上限。"
  }
] satisfies readonly TOpenRouterField[];

const advancedFields = [
  {
    ...usernameTemplateFieldDefinition,
    label: "密钥名称模板",
    description: "分配给 OpenRouter 中每个 API 密钥的名称。"
  }
] satisfies readonly TOpenRouterField[];

function OpenRouterFields({ mode }: DynamicSecretRendererProps) {
  return (
    <>
      <ProviderGroup id="openrouter-configuration">
        <ProviderFields
          fields={[mode === "edit" ? editKeyField : createKeyField, ...keySettingsFields]}
        />
      </ProviderGroup>
      <ProviderGroup id="openrouter-advanced" presentation="collapse" title="高级">
        <ProviderFields fields={advancedFields} />
      </ProviderGroup>
    </>
  );
}

const commonFields = {
  ttlDescription: "OpenRouter keys expire at the end of the lease and cannot be renewed."
};

export const openRouterFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.OpenRouter,
  label: "OpenRouter",
  schema: openRouterCreateFormSchema,
  getDefaultValues: getOpenRouterCreateDefaultValues,
  toPayload: getOpenRouterCreatePayload,
  Renderer: OpenRouterFields,
  commonFields,
  submitLabel: "Submit",
  edit: {
    schema: openRouterEditFormSchema,
    getDefaultValues: getOpenRouterEditDefaultValues,
    toPayload: getOpenRouterEditPayload,
    Renderer: OpenRouterFields,
    commonFields,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

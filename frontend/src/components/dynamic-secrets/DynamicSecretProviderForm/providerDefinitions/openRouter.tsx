import { DynamicSecretProviders, OpenRouterLimitReset } from "@app/hooks/api/dynamicSecret/types";

import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderFormItem
} from "../types";
import {
  getOpenRouterCreateDefaultValues,
  getOpenRouterCreatePayload,
  getOpenRouterEditDefaultValues,
  getOpenRouterEditPayload,
  OPEN_ROUTER_NO_LIMIT_RESET,
  openRouterCreateFormSchema,
  openRouterEditFormSchema,
  TOpenRouterFormValues
} from "./openRouterContract";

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
] satisfies readonly TDynamicSecretProviderField<TOpenRouterFormValues>[];

const advancedFields = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "密钥名称模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE,
    description: "分配给 OpenRouter 中每个 API 密钥的名称。"
  }
] satisfies readonly TDynamicSecretProviderField<TOpenRouterFormValues>[];

const getFields = (mode: "create" | "edit") =>
  [
    {
      kind: "group",
      id: "openrouter-configuration",
      presentation: "panel",
      fields: [
        {
          name: "inputs.managementKey",
          type: "secret",
          label: "管理密钥",
          placeholder: mode === "edit" ? "••••••••" : "sk-or-v1-...",
          autoComplete: "new-password",
          ...(mode === "edit"
            ? { isOptional: true, description: "留空以保留当前管理密钥。" }
            : {
                description:
                  "OpenRouter 管理 API 密钥。Infisical 使用它为每个租约创建和删除 API 密钥。"
              })
        },
        ...keySettingsFields
      ]
    },
    {
      kind: "group",
      id: "openrouter-advanced",
      presentation: "collapse",
      title: "高级",
      fields: advancedFields
    }
  ] satisfies readonly TDynamicSecretProviderFormItem<TOpenRouterFormValues>[];

const noRenewalTtlDescription =
  "OpenRouter keys expire at the end of the lease and cannot be renewed.";

export const openRouterDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.OpenRouter,
  label: "OpenRouter",
  create: {
    schema: openRouterCreateFormSchema,
    getDefaultValues: getOpenRouterCreateDefaultValues,
    toPayload: getOpenRouterCreatePayload,
    fields: getFields("create"),
    commonFields: { ttlDescription: noRenewalTtlDescription },
    submitLabel: "Submit"
  },
  edit: {
    schema: openRouterEditFormSchema,
    getDefaultValues: getOpenRouterEditDefaultValues,
    toPayload: getOpenRouterEditPayload,
    fields: getFields("edit"),
    commonFields: { ttlDescription: noRenewalTtlDescription },
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

import { useFormContext } from "react-hook-form";

import { DynamicSecretProviders, NeonLeaseType } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderRendererProps
} from "../types";
import {
  getNeonCreateDefaultValues,
  getNeonCreatePayload,
  getNeonEditDefaultValues,
  getNeonEditPayload,
  NEON_CUSTOM_RENDERER_REASONS,
  neonCreateFormSchema,
  neonEditFormSchema,
  TNeonFormValues
} from "./neonContract";

const getNeonConnectionFields = (mode: TDynamicSecretProviderRendererProps["mode"]) =>
  [
    {
      name: "inputs.apiKey",
      type: "secret",
      label: "API 密钥",
      placeholder: mode === "edit" ? "••••••••" : "napi_...",
      autoComplete: "new-password",
      description:
        mode === "edit"
          ? "留空以保留当前 API 密钥。"
          : "具有该项目访问权限的 Neon API 密钥。组织或项目级 API 密钥均可使用。",
      isOptional: mode === "edit"
    },
    {
      name: "inputs.projectId",
      type: "text",
      label: "项目 ID",
      placeholder: "shiny-wind-028834",
      description: "可在 Neon 控制台的 Settings 下找到。",
      layout: "half"
    },
    {
      name: "inputs.leaseType",
      type: "select",
      label: "每次租约创建",
      layout: "half",
      options: [
        { label: "PostgreSQL 角色", value: NeonLeaseType.Role },
        { label: "数据库分支", value: NeonLeaseType.Branch }
      ]
    }
  ] satisfies readonly TDynamicSecretProviderField<TNeonFormValues>[];

const databaseNameField = {
  name: "inputs.databaseName",
  type: "text",
  label: "数据库",
  placeholder: "neondb",
  description: "返回的连接字符串中使用的数据库。",
  layout: "half"
} as const satisfies TDynamicSecretProviderField<TNeonFormValues>;

const pooledField = {
  name: "inputs.pooled",
  type: "switch",
  label: "池化连接",
  description: "返回 PgBouncer (-pooler) 连接字符串。"
} as const satisfies TDynamicSecretProviderField<TNeonFormValues>;

const neonRoleFields = [
  {
    name: "inputs.branchId",
    type: "text",
    label: "分支 ID",
    placeholder: "br-aged-salad-637688",
    description: "用于创建每个租约角色的分支。",
    layout: "half"
  },
  databaseNameField,
  pooledField
] as const satisfies readonly TDynamicSecretProviderField<TNeonFormValues>[];

const neonBranchFields = [
  {
    name: "inputs.parentBranchId",
    type: "text",
    label: "父分支 ID",
    placeholder: "br-aged-salad-637688",
    description:
      "每个租约均从此分支派生。留空则使用项目的默认分支。",
    isOptional: true
  },
  databaseNameField,
  {
    name: "inputs.roleName",
    type: "text",
    label: "角色",
    placeholder: "neondb_owner",
    description: "为新分支返回凭据的现有角色。",
    layout: "half"
  },
  pooledField,
  {
    name: "inputs.resetRolePassword",
    type: "switch",
    label: "轮换角色密码",
    description:
      "分支会继承父分支的密码。请在每个新分支上重置角色密码，以免租约被用于访问父分支。"
  },
  {
    name: "inputs.setBranchExpiration",
    type: "switch",
    label: "设置 Neon 分支过期时间",
    description:
      "同时计划在租约到期时于 Neon 中删除该分支，作为吊销失败时的后备方案。需要具备 Neon 分支过期功能的访问权限。"
  }
] as const satisfies readonly TDynamicSecretProviderField<TNeonFormValues>[];

const NeonFields = ({ mode }: TDynamicSecretProviderRendererProps) => {
  const { watch } = useFormContext<TNeonFormValues>();
  const leaseType = watch("inputs.leaseType");

  return (
    <DynamicSecretProviderGroup id="neon-configuration" presentation="panel">
      <DynamicSecretProviderFields fields={getNeonConnectionFields(mode)} />
      <DynamicSecretProviderFields
        fields={leaseType === NeonLeaseType.Branch ? neonBranchFields : neonRoleFields}
      />
      <DynamicSecretProviderFields
        fields={[
          {
            name: "usernameTemplate",
            type: "text",
            label:
              leaseType === NeonLeaseType.Branch ? "分支名称模板" : "角色名称模板",
            placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE,
            isOptional: true
          }
        ]}
      />
    </DynamicSecretProviderGroup>
  );
};

export const neonDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Neon,
  label: "Neon",
  customRenderer: {
    reasons: NEON_CUSTOM_RENDERER_REASONS,
    Component: NeonFields
  },
  create: {
    schema: neonCreateFormSchema,
    getDefaultValues: getNeonCreateDefaultValues,
    toPayload: getNeonCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: neonEditFormSchema,
    getDefaultValues: getNeonEditDefaultValues,
    toPayload: getNeonEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

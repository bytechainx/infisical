import {
  DynamicSecretProviders,
  PlanetScalePasswordRole
} from "@app/hooks/api/dynamicSecret/types";

import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import { defineDynamicSecretProvider, TDynamicSecretProviderFormItem } from "../types";
import {
  getPlanetScaleCreateDefaultValues,
  getPlanetScaleCreatePayload,
  getPlanetScaleEditDefaultValues,
  getPlanetScaleEditPayload,
  planetScaleCreateFormSchema,
  planetScaleEditFormSchema,
  TPlanetScaleFormValues
} from "./planetScaleContract";

const getFields = (mode: "create" | "edit") =>
  [
    {
      kind: "group",
      id: "planetscale-configuration",
      presentation: "panel",
      fields: [
        {
          name: "inputs.serviceTokenId",
          type: "text",
          label: "服务令牌 ID",
          description:
            "在数据库上具有 connect_branch 和 delete_branch_password 权限的 PlanetScale 服务令牌（若用于生产分支，则需 connect_production_branch 和 delete_production_branch_password 权限）。"
        },
        {
          name: "inputs.serviceToken",
          type: "secret",
          label: "服务令牌",
          placeholder: mode === "edit" ? "••••••••" : undefined,
          autoComplete: "new-password",
          ...(mode === "edit"
            ? { isOptional: true, description: "留空以保留当前服务令牌。" }
            : {})
        },
        {
          name: "inputs.organization",
          type: "text",
          label: "组织",
          layout: "half"
        },
        {
          name: "inputs.database",
          type: "text",
          label: "数据库",
          layout: "half"
        },
        {
          name: "inputs.branch",
          type: "text",
          label: "分支",
          placeholder: "main",
          layout: "half"
        },
        {
          name: "inputs.role",
          type: "select",
          label: "角色",
          layout: "half",
          options: [
            { label: "只读", value: PlanetScalePasswordRole.Reader },
            { label: "仅写入", value: PlanetScalePasswordRole.Writer },
            { label: "Read/write", value: PlanetScalePasswordRole.ReadWriter },
            { label: "管理员", value: PlanetScalePasswordRole.Admin }
          ]
        }
      ]
    },
    {
      kind: "group",
      id: "planetscale-advanced",
      presentation: "collapse",
      title: "高级",
      fields: [
        {
          name: "usernameTemplate",
          type: "text",
          label: "密码名称模板",
          placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE,
          description: "在 PlanetScale 中为每个密码指定的名称。"
        }
      ]
    }
  ] satisfies readonly TDynamicSecretProviderFormItem<TPlanetScaleFormValues>[];

const noRenewalTtlDescription =
  "PlanetScale passwords expire at the end of the lease and cannot be renewed.";

export const planetScaleDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.PlanetScale,
  label: "PlanetScale Vitess",
  create: {
    schema: planetScaleCreateFormSchema,
    getDefaultValues: getPlanetScaleCreateDefaultValues,
    toPayload: getPlanetScaleCreatePayload,
    fields: getFields("create"),
    commonFields: { ttlDescription: noRenewalTtlDescription },
    submitLabel: "Submit"
  },
  edit: {
    schema: planetScaleEditFormSchema,
    getDefaultValues: getPlanetScaleEditDefaultValues,
    toPayload: getPlanetScaleEditPayload,
    fields: getFields("edit"),
    commonFields: { ttlDescription: noRenewalTtlDescription },
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

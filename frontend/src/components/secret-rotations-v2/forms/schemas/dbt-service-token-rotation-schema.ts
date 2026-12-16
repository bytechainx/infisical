import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export enum DbtPermissionsSet {
  AccountAdmin = "account_admin",
  AccountViewer = "account_viewer",
  Admin = "admin",
  Analyst = "analyst",
  BillingAdmin = "billing_admin",
  CostInsightsAdmin = "cost_insights_admin",
  ConstInsightViewer = "cost_insights_viewer",
  CostManagementAdmin = "cost_management_admin",
  CostManagementViewer = "cost_management_viewer",
  DatabaseAdmin = "database_admin",
  Developer = "developer",
  FusionAdmin = "fusion_admin",
  GitAdmin = "git_admin",
  JobAdmin = "job_admin",
  JobRunner = "job_runner",
  JobViewer = "job_viewer",
  ManageMarketplaceApps = "manage_marketplace_apps",
  Member = "member",
  MetadataOnly = "metadata_only",
  Owner = "owner",
  ProjectCreator = "project_creator",
  Readonly = "readonly",
  ScimOnly = "scim_only",
  SecurityAdmin = "security_admin",
  SemanticLayerOnly = "semantic_layer_only",
  Stakeholder = "stakeholder",
  TeamAdmin = "team_admin",
  WebhooksOnly = "webhooks_only"
}

export const DBT_PERMISSION_SET_MAP: Record<
  DbtPermissionsSet,
  {
    label: string;
    isEnterpriseOnly: boolean;
  }
> = {
  [DbtPermissionsSet.AccountAdmin]: {
    label: "账户管理员",
    isEnterpriseOnly: false
  },
  [DbtPermissionsSet.JobAdmin]: {
    label: "任务管理员",
    isEnterpriseOnly: false
  },

  [DbtPermissionsSet.Member]: {
    label: "成员",
    isEnterpriseOnly: false
  },

  [DbtPermissionsSet.MetadataOnly]: {
    label: "仅元数据",
    isEnterpriseOnly: false
  },
  [DbtPermissionsSet.Readonly]: {
    label: "只读",
    isEnterpriseOnly: false
  },
  [DbtPermissionsSet.SemanticLayerOnly]: {
    label: "仅语义层",
    isEnterpriseOnly: false
  },

  [DbtPermissionsSet.Owner]: {
    label: "所有者",
    isEnterpriseOnly: true
  },

  [DbtPermissionsSet.AccountViewer]: {
    label: "账户查看者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.Admin]: {
    label: "管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.Analyst]: {
    label: "分析师",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.BillingAdmin]: {
    label: "账单管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.CostInsightsAdmin]: {
    label: "成本洞察管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.ConstInsightViewer]: {
    label: "成本洞察查看者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.CostManagementAdmin]: {
    label: "成本管理管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.CostManagementViewer]: {
    label: "成本管理查看者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.DatabaseAdmin]: {
    label: "数据库管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.Developer]: {
    label: "开发者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.FusionAdmin]: {
    label: "Fusion 管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.GitAdmin]: {
    label: "Git 管理员",
    isEnterpriseOnly: true
  },

  [DbtPermissionsSet.JobRunner]: {
    label: "任务执行者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.JobViewer]: {
    label: "任务查看者",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.ManageMarketplaceApps]: {
    label: "管理 Marketplace 应用",
    isEnterpriseOnly: true
  },

  [DbtPermissionsSet.ProjectCreator]: {
    label: "项目创建者",
    isEnterpriseOnly: true
  },

  [DbtPermissionsSet.ScimOnly]: {
    label: "仅 SCIM",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.SecurityAdmin]: {
    label: "安全管理员",
    isEnterpriseOnly: true
  },

  [DbtPermissionsSet.Stakeholder]: {
    label: "相关方",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.TeamAdmin]: {
    label: "团队管理员",
    isEnterpriseOnly: true
  },
  [DbtPermissionsSet.WebhooksOnly]: {
    label: "仅 Webhook",
    isEnterpriseOnly: true
  }
};

export const DbtTokenPermissionsSchema = z.object({
  permissionSet: z.nativeEnum(DbtPermissionsSet),
  projectId: z.number().optional()
});

export const DbtServiceTokenRotationSchema = z
  .object({
    type: z.literal(SecretRotation.DbtServiceToken),
    parameters: z.object({
      permissionGrants: DbtTokenPermissionsSchema.array(),
      tokenName: z.string().trim().min(1, "令牌名称为必填项")
    }),
    secretsMapping: z.object({
      serviceToken: z.string().trim().min(1, "必须提供服务令牌")
    })
  })
  .merge(BaseSecretRotationSchema);

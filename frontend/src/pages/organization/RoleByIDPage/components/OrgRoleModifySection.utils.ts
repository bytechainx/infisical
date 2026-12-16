import { z } from "zod";

import { OrgPermissionSubjects } from "@app/context";
import {
  OrgGatewayPermissionActions,
  OrgGatewayPoolPermissionActions,
  OrgKmipServerPermissionActions,
  OrgPermissionActions,
  OrgPermissionAdminConsoleAction,
  OrgPermissionAppConnectionActions,
  OrgPermissionAuditLogsActions,
  OrgPermissionBillingActions,
  OrgPermissionEmailDomainActions,
  OrgPermissionGroupActions,
  OrgPermissionHoneyTokenActions,
  OrgPermissionIdentityActions,
  OrgPermissionKmipActions,
  OrgPermissionMachineIdentityAuthTemplateActions,
  OrgPermissionMemberActions,
  OrgPermissionProjectActions,
  OrgPermissionSecretShareAction,
  OrgPermissionSecretsManagementInsightsActions,
  OrgPermissionSsoActions,
  OrgPermissionSubOrgActions,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import { TPermission } from "@app/hooks/api/roles/types";

const generalPermissionSchema = z
  .array(
    z.object({
      read: z.boolean().optional(),
      edit: z.boolean().optional(),
      delete: z.boolean().optional(),
      create: z.boolean().optional()
    })
  )
  .optional();

const auditLogsPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionAuditLogsActions.Read]: z.boolean().optional(),
      [OrgPermissionAuditLogsActions.Edit]: z.boolean().optional()
    })
  )
  .optional();

const billingPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionBillingActions.Read]: z.boolean().optional(),
      [OrgPermissionBillingActions.ManageBilling]: z.boolean().optional()
    })
  )
  .optional();

const emailDomainPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionEmailDomainActions.Read]: z.boolean().optional(),
      [OrgPermissionEmailDomainActions.Create]: z.boolean().optional(),
      [OrgPermissionEmailDomainActions.VerifyDomain]: z.boolean().optional(),
      [OrgPermissionEmailDomainActions.Delete]: z.boolean().optional()
    })
  )
  .optional();

const appConnectionsPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionAppConnectionActions.Read]: z.boolean().optional(),
      [OrgPermissionAppConnectionActions.Edit]: z.boolean().optional(),
      [OrgPermissionAppConnectionActions.Create]: z.boolean().optional(),
      [OrgPermissionAppConnectionActions.Delete]: z.boolean().optional(),
      [OrgPermissionAppConnectionActions.Connect]: z.boolean().optional(),
      [OrgPermissionAppConnectionActions.RotateCredentials]: z.boolean().optional()
    })
  )
  .optional();

const kmipPermissionSchema = z
  .array(z.object({ [OrgPermissionKmipActions.Proxy]: z.boolean().optional() }))
  .optional();

const memberPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionMemberActions.Read]: z.boolean().optional(),
      [OrgPermissionMemberActions.Create]: z.boolean().optional(),
      [OrgPermissionMemberActions.Edit]: z.boolean().optional(),
      [OrgPermissionMemberActions.Delete]: z.boolean().optional(),
      [OrgPermissionMemberActions.GrantPrivileges]: z.boolean().optional()
    })
  )
  .optional();

const identityPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionIdentityActions.Read]: z.boolean().optional(),
      [OrgPermissionIdentityActions.Edit]: z.boolean().optional(),
      [OrgPermissionIdentityActions.Delete]: z.boolean().optional(),
      [OrgPermissionIdentityActions.Create]: z.boolean().optional(),
      [OrgPermissionIdentityActions.GrantPrivileges]: z.boolean().optional(),
      [OrgPermissionIdentityActions.RevokeAuth]: z.boolean().optional(),
      [OrgPermissionIdentityActions.EditAuth]: z.boolean().optional(),
      [OrgPermissionIdentityActions.CreateToken]: z.boolean().optional(),
      [OrgPermissionIdentityActions.GetToken]: z.boolean().optional(),
      [OrgPermissionIdentityActions.DeleteToken]: z.boolean().optional()
    })
  )
  .optional();

const groupPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionGroupActions.Read]: z.boolean().optional(),
      [OrgPermissionGroupActions.Create]: z.boolean().optional(),
      [OrgPermissionGroupActions.Edit]: z.boolean().optional(),
      [OrgPermissionGroupActions.Delete]: z.boolean().optional(),
      [OrgPermissionGroupActions.GrantPrivileges]: z.boolean().optional(),
      [OrgPermissionGroupActions.AddMembers]: z.boolean().optional(),
      [OrgPermissionGroupActions.RemoveMembers]: z.boolean().optional()
    })
  )
  .optional();

const orgGatewayPermissionSchema = z
  .array(
    z.object({
      [OrgGatewayPermissionActions.ListGateways]: z.boolean().optional(),
      [OrgGatewayPermissionActions.EditGateways]: z.boolean().optional(),
      [OrgGatewayPermissionActions.DeleteGateways]: z.boolean().optional(),
      [OrgGatewayPermissionActions.CreateGateways]: z.boolean().optional(),
      [OrgGatewayPermissionActions.AttachGateways]: z.boolean().optional(),
      [OrgGatewayPermissionActions.RevokeGatewayAccess]: z.boolean().optional()
    })
  )
  .optional();

const orgGatewayPoolPermissionSchema = z
  .array(
    z.object({
      [OrgGatewayPoolPermissionActions.ListGatewayPools]: z.boolean().optional(),
      [OrgGatewayPoolPermissionActions.CreateGatewayPools]: z.boolean().optional(),
      [OrgGatewayPoolPermissionActions.EditGatewayPools]: z.boolean().optional(),
      [OrgGatewayPoolPermissionActions.DeleteGatewayPools]: z.boolean().optional(),
      [OrgGatewayPoolPermissionActions.AttachGatewayPools]: z.boolean().optional()
    })
  )
  .optional();

const orgRelayPermissionSchema = z
  .array(
    z.object({
      [OrgRelayPermissionActions.ListRelays]: z.boolean().optional(),
      [OrgRelayPermissionActions.EditRelays]: z.boolean().optional(),
      [OrgRelayPermissionActions.DeleteRelays]: z.boolean().optional(),
      [OrgRelayPermissionActions.CreateRelays]: z.boolean().optional(),
      [OrgRelayPermissionActions.RevokeRelayAccess]: z.boolean().optional()
    })
  )
  .optional();

const orgKmipServerPermissionSchema = z
  .array(
    z.object({
      [OrgKmipServerPermissionActions.ListKmipServers]: z.boolean().optional(),
      [OrgKmipServerPermissionActions.EditKmipServers]: z.boolean().optional(),
      [OrgKmipServerPermissionActions.DeleteKmipServers]: z.boolean().optional(),
      [OrgKmipServerPermissionActions.CreateKmipServers]: z.boolean().optional(),
      [OrgKmipServerPermissionActions.RevokeKmipServerAccess]: z.boolean().optional()
    })
  )
  .optional();

const machineIdentityAuthTemplatePermissionSchema = z
  .array(
    z.object({
      [OrgPermissionMachineIdentityAuthTemplateActions.ListTemplates]: z.boolean().optional(),
      [OrgPermissionMachineIdentityAuthTemplateActions.EditTemplates]: z.boolean().optional(),
      [OrgPermissionMachineIdentityAuthTemplateActions.DeleteTemplates]: z.boolean().optional(),
      [OrgPermissionMachineIdentityAuthTemplateActions.CreateTemplates]: z.boolean().optional(),
      [OrgPermissionMachineIdentityAuthTemplateActions.UnlinkTemplates]: z.boolean().optional(),
      [OrgPermissionMachineIdentityAuthTemplateActions.AttachTemplates]: z.boolean().optional()
    })
  )
  .optional();

const adminConsolePermissionSchmea = z
  .array(z.object({ "access-all-projects": z.boolean().optional() }))
  .optional();

const secretSharingPermissionSchema = z
  .array(z.object({ [OrgPermissionSecretShareAction.ManageSettings]: z.boolean().optional() }))
  .optional();

const subOrganizationPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionSubOrgActions.Create]: z.boolean().optional(),
      [OrgPermissionSubOrgActions.Edit]: z.boolean().optional(),
      [OrgPermissionSubOrgActions.Delete]: z.boolean().optional(),
      [OrgPermissionSubOrgActions.DirectAccess]: z.boolean().optional(),
      [OrgPermissionSubOrgActions.LinkGroup]: z.boolean().optional(),
      [OrgPermissionSubOrgActions.LinkIdentity]: z.boolean().optional()
    })
  )
  .optional();

const honeyTokenPermissionSchema = z
  .array(z.object({ [OrgPermissionHoneyTokenActions.Setup]: z.boolean().optional() }))
  .optional();

const secretsManagementInsightsPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionSecretsManagementInsightsActions.Read]: z.boolean().optional(),
      [OrgPermissionSecretsManagementInsightsActions.GenerateReport]: z.boolean().optional(),
      [OrgPermissionSecretsManagementInsightsActions.DeleteReport]: z.boolean().optional(),
      [OrgPermissionSecretsManagementInsightsActions.SearchAllSecretValues]: z.boolean().optional()
    })
  )
  .optional();

const projectPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionProjectActions.Create]: z.boolean().optional(),
      [OrgPermissionProjectActions.RequestAccess]: z.boolean().optional()
    })
  )
  .optional();

const ssoPermissionSchema = z
  .array(
    z.object({
      [OrgPermissionSsoActions.Read]: z.boolean().optional(),
      [OrgPermissionSsoActions.Create]: z.boolean().optional(),
      [OrgPermissionSsoActions.Edit]: z.boolean().optional(),
      [OrgPermissionSsoActions.Delete]: z.boolean().optional(),
      [OrgPermissionSsoActions.BypassSsoEnforcement]: z.boolean().optional()
    })
  )
  .optional();

export const formSchema = z.object({
  name: z.string().trim(),
  description: z.string().trim().nullish(),
  slug: z
    .string()
    .trim()
    .refine((val) => val !== "custom", { message: "不能使用 custom，因为它是关键字" }),
  permissions: z
    .object({
      project: projectPermissionSchema,
      "audit-logs": auditLogsPermissionSchema,
      "audit-log-streams": auditLogsPermissionSchema,
      member: memberPermissionSchema,
      groups: groupPermissionSchema,
      role: generalPermissionSchema,
      settings: generalPermissionSchema,
      "service-account": generalPermissionSchema,
      "incident-contact": generalPermissionSchema,
      "secret-scanning": generalPermissionSchema,
      sso: ssoPermissionSchema,
      scim: generalPermissionSchema,
      "github-org-sync": generalPermissionSchema,

      ldap: generalPermissionSchema,
      billing: billingPermissionSchema,
      identity: identityPermissionSchema,
      "organization-admin-console": adminConsolePermissionSchmea,
      [OrgPermissionSubjects.Kms]: generalPermissionSchema,
      [OrgPermissionSubjects.ProjectTemplates]: generalPermissionSchema,
      "app-connections": appConnectionsPermissionSchema,
      kmip: kmipPermissionSchema,
      gateway: orgGatewayPermissionSchema,
      "gateway-pool": orgGatewayPoolPermissionSchema,
      relay: orgRelayPermissionSchema,
      [OrgPermissionSubjects.KmipServer]: orgKmipServerPermissionSchema,
      "machine-identity-auth-template": machineIdentityAuthTemplatePermissionSchema,
      "secret-share": secretSharingPermissionSchema,
      "sub-organization": subOrganizationPermissionSchema,
      "email-domains": emailDomainPermissionSchema,
      "honey-tokens": honeyTokenPermissionSchema,
      [OrgPermissionSubjects.SecretsManagementInsights]: secretsManagementInsightsPermissionSchema
    })
    .optional()
    .superRefine((permissions, ctx) => {
      if (!permissions) return;

      Object.entries(permissions).forEach(([subject, rules]) => {
        if (!Array.isArray(rules)) return;
        rules.forEach((rule, ruleIndex) => {
          if (!rule || typeof rule !== "object") return;
          const hasAction = Object.values(rule).some((value) => value === true);
          if (!hasAction) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "At least one action is required",
              path: [subject, ruleIndex, "actionRequired"]
            });
          }
        });
      });
    })
});

export type TFormSchema = z.infer<typeof formSchema>;
export type TPermissionsKey = keyof NonNullable<TFormSchema["permissions"]>;

export const rolePermission2Form = (permissions: TPermission[] = []) => {
  const formVal: Record<string, any> = {};
  permissions.forEach((permission) => {
    const actions = Array.isArray(permission.action) ? permission.action : [permission.action];
    let { subject } = permission;
    if (subject === OrgPermissionSubjects.Workspace) {
      subject = OrgPermissionSubjects.Project;
    }
    if (!formVal?.[subject]) formVal[subject] = [{}];
    actions.forEach((action) => {
      formVal[subject][0][action] = true;
    });
  });

  return formVal;
};

export type TOrgPermissionAction = {
  value: string;
  label: string;
  description?: string;
};

export type TOrgPermissionConfig = {
  title: string;
  description: string;
  actions: readonly TOrgPermissionAction[];
};

export const ORG_PERMISSION_OBJECT: Record<string, TOrgPermissionConfig> = {
  [OrgPermissionSubjects.Member]: {
    title: "用户管理",
    description: "管理组织成员的访问权限和角色分配",
    actions: [
      {
        value: OrgPermissionMemberActions.Read,
        label: "查看所有成员",
        description: "查看组织成员及其角色"
      },
      {
        value: OrgPermissionMemberActions.Create,
        label: "邀请成员",
        description: "邀请新用户加入组织"
      },
      {
        value: OrgPermissionMemberActions.Edit,
        label: "编辑成员",
        description: "更新成员属性和激活状态"
      },
      {
        value: OrgPermissionMemberActions.Delete,
        label: "移除成员",
        description: "从组织中移除成员"
      },
      {
        value: OrgPermissionMemberActions.GrantPrivileges,
        label: "授予权限",
        description: "分配并更改组织成员所持有的角色"
      }
    ]
  },
  [OrgPermissionSubjects.Role]: {
    title: "角色管理",
    description: "定义并配置自定义组织级权限角色",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看组织角色及其权限"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "创建新的自定义组织角色"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "修改",
        description: "更新角色权限和设置"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "删除组织角色"
      }
    ]
  },
  [OrgPermissionSubjects.IncidentAccount]: {
    title: "事件联系人",
    description: "管理安全事件发生时接收通知的联系人",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看联系人",
        description: "查看安全事件期间接收通知的联系人"
      },
      {
        value: OrgPermissionActions.Create,
        label: "添加新联系人",
        description: "添加用于事件通知的新联系人"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "编辑联系人",
        description: "更新现有联系信息"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除联系人",
        description: "从事件通知中移除联系人"
      }
    ]
  },
  [OrgPermissionSubjects.Settings]: {
    title: "组织资料",
    description: "配置组织级设置和偏好",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看组织设置和配置"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "配置新组织设置"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "修改",
        description: "更新组织资料和设置"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "移除组织配置条目"
      }
    ]
  },
  [OrgPermissionSubjects.SecretScanning]: {
    title: "密钥扫描",
    description: "配置泄露密钥的自动扫描",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看风险",
        description: "查看检测到的密钥泄露风险"
      },
      {
        value: OrgPermissionActions.Create,
        label: "添加集成",
        description: "连接新的密钥扫描集成"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "编辑风险状态",
        description: "更新已发现风险的状态"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除集成",
        description: "断开密钥扫描集成"
      }
    ]
  },
  [OrgPermissionSubjects.Ldap]: {
    title: "LDAP",
    description: "配置用于身份验证的 LDAP 目录集成",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看 LDAP 目录配置"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "配置 LDAP 集成"
      },
      { value: OrgPermissionActions.Edit, label: "修改", description: "更新 LDAP 设置" },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "移除 LDAP 配置"
      }
    ]
  },
  [OrgPermissionSubjects.Scim]: {
    title: "SCIM",
    description: "管理用于自动化用户生命周期管理的 SCIM 预配",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看 SCIM 预配配置"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "设置 SCIM 预配"
      },
      { value: OrgPermissionActions.Edit, label: "修改", description: "更新 SCIM 设置" },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "移除 SCIM 配置"
      }
    ]
  },
  [OrgPermissionSubjects.GithubOrgSync]: {
    title: "GitHub 组织同步",
    description: "将 GitHub 组织团队与 Infisical 用户组同步",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看 GitHub 组织同步配置"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "设置 GitHub 组织团队同步"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "修改",
        description: "更新同步配置"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "移除 GitHub 组织同步"
      }
    ]
  },
  [OrgPermissionSubjects.Kms]: {
    title: "外部 KMS",
    description: "配置用于加密的外部密钥管理系统",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看",
        description: "查看外部 KMS 配置"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "配置外部密钥管理系统"
      },
      { value: OrgPermissionActions.Edit, label: "修改", description: "更新 KMS 设置" },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "移除外部 KMS 配置"
      }
    ]
  },
  [OrgPermissionSubjects.ProjectTemplates]: {
    title: "密钥管理项目模板",
    description: "管理创建新项目时应用的可复用模板",
    actions: [
      {
        value: OrgPermissionActions.Read,
        label: "查看并应用",
        description: "在创建项目时查看并应用模板"
      },
      {
        value: OrgPermissionActions.Create,
        label: "创建",
        description: "创建新的项目模板"
      },
      {
        value: OrgPermissionActions.Edit,
        label: "修改",
        description: "更新现有项目模板"
      },
      {
        value: OrgPermissionActions.Delete,
        label: "移除",
        description: "删除项目模板"
      }
    ]
  },
  [OrgPermissionSubjects.Sso]: {
    title: "SSO",
    description: "为组织配置并强制启用单点登录 (SSO) 身份验证",
    actions: [
      { value: OrgPermissionSsoActions.Read, label: "查看", description: "查看 SSO 配置" },
      {
        value: OrgPermissionSsoActions.Create,
        label: "创建",
        description: "设置新的 SSO 提供商"
      },
      {
        value: OrgPermissionSsoActions.Edit,
        label: "修改",
        description: "更新 SSO 配置"
      },
      {
        value: OrgPermissionSsoActions.Delete,
        label: "移除",
        description: "移除 SSO 提供商"
      },
      {
        value: OrgPermissionSsoActions.BypassSsoEnforcement,
        label: "绕过 SSO 强制要求",
        description: "启用强制执行时允许不使用 SSO 登录"
      }
    ]
  },
  [OrgPermissionSubjects.AuditLogs]: {
    title: "审计日志",
    description: "查看组织活动和审计追踪，并选择要记录的事件",
    actions: [
      {
        value: OrgPermissionAuditLogsActions.Read,
        label: "读取",
        description: "查看组织活动和审计事件"
      },
      {
        value: OrgPermissionAuditLogsActions.Edit,
        label: "编辑",
        description: "选择组织要记录的审计日志事件类别"
      }
    ]
  },
  [OrgPermissionSubjects.AuditLogStreams]: {
    title: "审计日志流",
    description: "管理接收组织审计日志的外部目标",
    actions: [
      {
        value: OrgPermissionAuditLogsActions.Read,
        label: "读取",
        description: "读取审计日志流及其告警"
      },
      {
        value: OrgPermissionAuditLogsActions.Edit,
        label: "编辑",
        description: "创建、更新和删除审计日志流，并管理其告警"
      }
    ]
  },
  [OrgPermissionSubjects.Identity]: {
    title: "机器身份管理",
    description: "管理组织内的机器身份及其访问权限",
    actions: [
      {
        value: OrgPermissionIdentityActions.Read,
        label: "读取身份",
        description: "查看机器身份及其配置"
      },
      {
        value: OrgPermissionIdentityActions.Create,
        label: "创建身份",
        description: "创建新的机器身份"
      },
      {
        value: OrgPermissionIdentityActions.Edit,
        label: "编辑身份",
        description: "更新机器身份设置"
      },
      {
        value: OrgPermissionIdentityActions.Delete,
        label: "删除身份",
        description: "删除机器身份"
      },
      {
        value: OrgPermissionIdentityActions.GrantPrivileges,
        label: "授予权限",
        description: "为机器身份分配角色和附加特权"
      },
      {
        value: OrgPermissionIdentityActions.RevokeAuth,
        label: "吊销认证",
        description: "撤销机器身份的认证"
      },
      {
        value: OrgPermissionIdentityActions.EditAuth,
        label: "配置身份验证",
        description: "为机器身份添加或更新身份验证方式"
      },
      {
        value: OrgPermissionIdentityActions.CreateToken,
        label: "创建令牌",
        description: "为机器身份生成访问令牌"
      },
      {
        value: OrgPermissionIdentityActions.GetToken,
        label: "获取令牌",
        description: "查看现有访问令牌"
      },
      {
        value: OrgPermissionIdentityActions.DeleteToken,
        label: "删除令牌",
        description: "撤销访问令牌"
      }
    ]
  },
  [OrgPermissionSubjects.Groups]: {
    title: "用户组管理",
    description: "将用户组织到用户组中以便批量管理权限",
    actions: [
      {
        value: OrgPermissionGroupActions.Read,
        label: "读取用户组",
        description: "查看用户组及其成员"
      },
      {
        value: OrgPermissionGroupActions.Create,
        label: "创建用户组",
        description: "创建新用户组"
      },
      {
        value: OrgPermissionGroupActions.Edit,
        label: "编辑用户组",
        description: "更新用户组成员关系与设置"
      },
      {
        value: OrgPermissionGroupActions.Delete,
        label: "删除用户组",
        description: "删除用户组"
      },
      {
        value: OrgPermissionGroupActions.GrantPrivileges,
        label: "授予权限",
        description: "为用户组分配角色和附加特权"
      },
      {
        value: OrgPermissionGroupActions.AddMembers,
        label: "添加成员",
        description: "向用户组添加用户"
      },
      {
        value: OrgPermissionGroupActions.RemoveMembers,
        label: "移除成员",
        description: "从用户组中移除用户"
      }
    ]
  },
  [OrgPermissionSubjects.AppConnections]: {
    title: "应用连接",
    description: "管理与外部平台和服务的连接",
    actions: [
      {
        value: OrgPermissionAppConnectionActions.Read,
        label: "读取",
        description: "查看已配置的应用连接"
      },
      {
        value: OrgPermissionAppConnectionActions.Create,
        label: "创建",
        description: "创建到外部平台和服务的新连接"
      },
      {
        value: OrgPermissionAppConnectionActions.Edit,
        label: "修改",
        description: "修改应用连接设置"
      },
      {
        value: OrgPermissionAppConnectionActions.Delete,
        label: "移除",
        description: "移除应用连接"
      },
      {
        value: OrgPermissionAppConnectionActions.Connect,
        label: "连接",
        description: "在配置同步和集成时使用此连接"
      },
      {
        value: OrgPermissionAppConnectionActions.RotateCredentials,
        label: "轮换凭据",
        description: "轮换应用连接的凭据"
      }
    ]
  },
  [OrgPermissionSubjects.Gateway]: {
    title: "网关",
    description: "管理用于将 Infisical 安全连接到您的基础设施的网关",
    actions: [
      {
        value: OrgGatewayPermissionActions.ListGateways,
        label: "列出网关",
        description: "查看可用的网关"
      },
      {
        value: OrgGatewayPermissionActions.CreateGateways,
        label: "创建网关",
        description:
          "注册新网关，以将 Infisical 流量安全地代理到您的基础设施中"
      },
      {
        value: OrgGatewayPermissionActions.EditGateways,
        label: "编辑网关",
        description: "更新网关配置"
      },
      {
        value: OrgGatewayPermissionActions.DeleteGateways,
        label: "删除网关",
        description: "移除网关"
      },
      {
        value: OrgGatewayPermissionActions.AttachGateways,
        label: "附加网关",
        description: "将网关附加到组织资源"
      },
      {
        value: OrgGatewayPermissionActions.RevokeGatewayAccess,
        label: "撤销网关访问权限",
        description: "吊销对网关的访问权限"
      }
    ]
  },
  [OrgPermissionSubjects.GatewayPool]: {
    title: "网关池",
    description: "管理用于对网关分组的网关池",
    actions: [
      {
        value: OrgGatewayPoolPermissionActions.ListGatewayPools,
        label: "列出网关池",
        description: "查看可用的网关池"
      },
      {
        value: OrgGatewayPoolPermissionActions.CreateGatewayPools,
        label: "创建网关池",
        description: "创建新的网关池"
      },
      {
        value: OrgGatewayPoolPermissionActions.EditGatewayPools,
        label: "编辑网关池",
        description: "更新网关池配置"
      },
      {
        value: OrgGatewayPoolPermissionActions.DeleteGatewayPools,
        label: "删除网关池",
        description: "移除网关池"
      },
      {
        value: OrgGatewayPoolPermissionActions.AttachGatewayPools,
        label: "附加网关池",
        description: "将网关池附加到组织资源"
      }
    ]
  },
  [OrgPermissionSubjects.Relay]: {
    title: "中继",
    description: "管理用于安全网络隧道的中继服务器",
    actions: [
      {
        value: OrgRelayPermissionActions.ListRelays,
        label: "列出中继",
        description: "查看可用的中继服务器"
      },
      {
        value: OrgRelayPermissionActions.CreateRelays,
        label: "创建中继",
        description: "添加用于网络隧道的新中继服务器"
      },
      {
        value: OrgRelayPermissionActions.EditRelays,
        label: "编辑中继",
        description: "更新中继服务器配置"
      },
      {
        value: OrgRelayPermissionActions.DeleteRelays,
        label: "删除中继",
        description: "移除中继服务器"
      },
      {
        value: OrgRelayPermissionActions.RevokeRelayAccess,
        label: "撤销中继访问权限",
        description: "吊销对中继服务器的访问权限"
      }
    ]
  },
  [OrgPermissionSubjects.KmipServer]: {
    title: "KMIP 服务器",
    description: "管理将 KMIP 请求代理至 Infisical KMS 的 KMIP 服务器",
    actions: [
      {
        value: OrgKmipServerPermissionActions.ListKmipServers,
        label: "列出 KMIP 服务器",
        description: "查看可用的 KMIP 服务器"
      },
      {
        value: OrgKmipServerPermissionActions.CreateKmipServers,
        label: "创建 KMIP 服务器",
        description: "添加新的 KMIP 服务器"
      },
      {
        value: OrgKmipServerPermissionActions.EditKmipServers,
        label: "编辑 KMIP 服务器",
        description: "更新 KMIP 服务器配置和认证方式"
      },
      {
        value: OrgKmipServerPermissionActions.DeleteKmipServers,
        label: "删除 KMIP 服务器",
        description: "移除 KMIP 服务器"
      },
      {
        value: OrgKmipServerPermissionActions.RevokeKmipServerAccess,
        label: "撤销 KMIP 服务器访问权限",
        description: "吊销对 KMIP 服务器的访问权限"
      }
    ]
  },
  [OrgPermissionSubjects.Billing]: {
    title: "账单",
    description: "查看和管理账单详情、发票及付款方式",
    actions: [
      {
        value: OrgPermissionBillingActions.Read,
        label: "查看账单",
        description: "查看发票和账单历史"
      },
      {
        value: OrgPermissionBillingActions.ManageBilling,
        label: "管理账单",
        description: "更新付款方式和账单设置"
      }
    ]
  },
  [OrgPermissionSubjects.EmailDomains]: {
    title: "邮箱域名",
    description: "管理组织电子邮件域名的验证和配置",
    actions: [
      {
        value: OrgPermissionEmailDomainActions.Read,
        label: "查看域名",
        description: "查看组织邮箱域名"
      },
      {
        value: OrgPermissionEmailDomainActions.Create,
        label: "添加域名",
        description: "向组织添加新的电子邮件域名"
      },
      {
        value: OrgPermissionEmailDomainActions.VerifyDomain,
        label: "验证域名",
        description: "验证邮箱域名所有权"
      },
      {
        value: OrgPermissionEmailDomainActions.Delete,
        label: "删除域名",
        description: "从组织中移除邮箱域名"
      }
    ]
  },
  [OrgPermissionSubjects.SecretShare]: {
    title: "密钥管理密钥共享",
    description: "配置对外密钥共享设置",
    actions: [
      {
        value: OrgPermissionSecretShareAction.ManageSettings,
        label: "管理设置",
        description: "配置对外密钥共享设置"
      }
    ]
  },
  [OrgPermissionSubjects.SecretsManagementInsights]: {
    title: "密钥管理洞察",
    description: "查看全组织密钥管理洞察与报告",
    actions: [
      {
        value: OrgPermissionSecretsManagementInsightsActions.Read,
        label: "读取",
        description: "查看密钥管理洞察"
      },
      {
        value: OrgPermissionSecretsManagementInsightsActions.GenerateReport,
        label: "生成报告",
        description: "生成新的密钥管理洞察报告"
      },
      {
        value: OrgPermissionSecretsManagementInsightsActions.DeleteReport,
        label: "删除报告",
        description: "删除密钥管理洞察报告"
      },
      {
        value: OrgPermissionSecretsManagementInsightsActions.SearchAllSecretValues,
        label: "搜索所有密钥值",
        description:
          "定位在任意项目中共享同一值的密钥，包括用户未加入的项目"
      }
    ]
  },
  [OrgPermissionSubjects.HoneyTokens]: {
    title: "密钥管理蜜罐令牌",
    description: "为组织配置蜜罐令牌设置",
    actions: [
      {
        value: OrgPermissionHoneyTokenActions.Setup,
        label: "设置",
        description: "为组织设置蜜罐令牌"
      }
    ]
  },
  [OrgPermissionSubjects.Project]: {
    title: "项目",
    description: "在组织内创建新项目",
    actions: [
      {
        value: OrgPermissionProjectActions.Create,
        label: "创建项目",
        description: "在组织内创建新项目"
      },
      {
        value: OrgPermissionProjectActions.RequestAccess,
        label: "请求访问权限",
        description: "请求访问组织中的项目"
      }
    ]
  },
  [OrgPermissionSubjects.AdminConsole]: {
    title: "组织管理控制台",
    description: "绕过项目成员身份限制，访问组织中的所有项目",
    actions: [
      {
        value: OrgPermissionAdminConsoleAction.AccessAllProjects,
        label: "访问所有组织项目",
        description: "绕过项目成员身份限制，访问组织中的所有项目"
      }
    ]
  },
  [OrgPermissionSubjects.MachineIdentityAuthTemplate]: {
    title: "机器身份认证模板",
    description: "管理适用于机器身份的可复用身份验证配置模板",
    actions: [
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.ListTemplates,
        label: "列出模板",
        description: "查看可用的身份验证模板"
      },
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.CreateTemplates,
        label: "创建模板",
        description: "创建可复用的身份验证配置模板"
      },
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.EditTemplates,
        label: "编辑模板",
        description: "更新认证模板设置"
      },
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.DeleteTemplates,
        label: "删除模板",
        description: "移除身份验证模板"
      },
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.UnlinkTemplates,
        label: "取消关联模板",
        description: "从机器身份分离身份验证模板"
      },
      {
        value: OrgPermissionMachineIdentityAuthTemplateActions.AttachTemplates,
        label: "附加模板",
        description: "将身份验证模板应用于机器身份"
      }
    ]
  },
  // NOTE: The "KMIP" (proxy) org permission is deprecated — KMIP servers now authenticate via
  // enrollment-based access tokens, so the permission is no longer needed and is intentionally
  // not surfaced here. The schema still accepts it so existing roles that carry it keep working.
  [OrgPermissionSubjects.SubOrganization]: {
    title: "子组织",
    description: "在组织内创建并管理命名空间",
    actions: [
      {
        value: OrgPermissionSubOrgActions.Create,
        label: "创建",
        description: "创建新的子组织"
      },
      {
        value: OrgPermissionSubOrgActions.Edit,
        label: "编辑",
        description: "更新子组织设置"
      },
      {
        value: OrgPermissionSubOrgActions.Delete,
        label: "删除",
        description: "移除子组织"
      },
      {
        value: OrgPermissionSubOrgActions.DirectAccess,
        label: "直接访问",
        description: "无需成员身份即可直接访问子组织"
      },
      {
        value: OrgPermissionSubOrgActions.LinkGroup,
        label: "关联用户组",
        description: "将组织用户组关联至子组织"
      },
      {
        value: OrgPermissionSubOrgActions.LinkIdentity,
        label: "关联身份",
        description: "将组织机器身份关联至子组织"
      }
    ]
  }
};

export const formRolePermission2API = (formVal: TFormSchema["permissions"]) => {
  const permissions: TPermission[] = [];
  Object.entries(formVal || {}).forEach(([rule, ruleArr]) => {
    if (!ruleArr?.[0]) return;
    Object.entries(ruleArr[0]).forEach(([action, isAllowed]) => {
      if (isAllowed) {
        permissions.push({ subject: rule, action });
      }
    });
  });

  return permissions;
};

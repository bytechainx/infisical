import { BillingProduct } from "./upgrade-intents";

export type CapabilityUpgradeIntent = {
  scope: "platform" | "instance" | "product";
  featureKey:
    | "groups"
    | "rbac"
    | "instance_user_management"
    | "hsm"
    | "workspace_limit"
    | "sub_organization"
    | "external_kms"
    | "kmip"
    | "audit_logs"
    | "audit_log_retention_days"
    | "audit_log_streams"
    | "gateway_pool"
    | "project_templates"
    | "enterprise_app_connections"
    | "enforce_mfa"
    | "github_org_sync"
    | "scim"
    | "ldap"
    | "saml_sso"
    | "oidc_sso"
    | "sso_enforcement"
    | "machine_identity_auth_templates"
    | "identity_auth"
    | "agent_vault_byo_s3"
    | "agent_vault_managed_storage";
  productName?: string;
  // The Billing product a product-scoped paywall opens, like the product upgrade dialogs do.
  productKey?: (typeof BillingProduct)[keyof typeof BillingProduct];
  title: string;
  description: string;
  isEnterpriseFeature: boolean;
};

export type CapabilityUpgradeAlternative = {
  title: string;
  description: string;
  actionLabel: string;
  onSelect: () => void;
};

export const CONTACT_SALES_URL = "https://infisical.com/talk-to-us";

export const getCapabilityUpgradeUrl = (
  intent: CapabilityUpgradeIntent,
  organization: { id: string; rootOrgId?: string | null }
) =>
  intent.scope === "instance"
    ? CONTACT_SALES_URL
    : `/organizations/${organization.rootOrgId ?? organization.id}/billing${
        intent.productKey
          ? `?${new URLSearchParams({ upgradeProduct: intent.productKey }).toString()}`
          : ""
      }`;

export const GroupsUpgradeIntent = {
  scope: "platform",
  featureKey: "groups",
  title: "解锁用户组",
  description: "通过将成员编入用户组来管理团队的访问权限。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const CustomRolesUpgradeIntent = {
  scope: "platform",
  featureKey: "rbac",
  title: "解锁自定义角色",
  description: "通过自定义角色和精细权限控制访问。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const InstanceUserManagementUpgradeIntent = {
  scope: "instance",
  featureKey: "instance_user_management",
  title: "解锁实例用户管理",
  description: "管理您的 Infisical 实例中的服务器管理员和用户访问权限。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const InstanceHsmUpgradeIntent = {
  scope: "instance",
  featureKey: "hsm",
  title: "解锁硬件安全模块 (HSM)",
  description: "使用硬件安全模块 (HSM) 保护实例的加密密钥。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const SubOrganizationsUpgradeIntent = {
  scope: "platform",
  featureKey: "sub_organization",
  title: "解锁子组织",
  description: "在同一组织下划分不同团队，并共享账单。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const ExternalKmsUpgradeIntent = {
  scope: "platform",
  featureKey: "external_kms",
  title: "解锁外部 KMS",
  description: "使用您自己的密钥管理系统加密组织和项目数据。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const HsmConnectorsUpgradeIntent = {
  scope: "platform",
  featureKey: "hsm",
  title: "解锁 HSM 连接器",
  description: "连接硬件安全模块 (HSM) 以执行受保护的加密操作。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const KmipUpgradeIntent = {
  scope: "platform",
  featureKey: "kmip",
  title: "解锁 KMIP",
  description: "通过兼容 KMIP 的客户端管理加密密钥。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const AuditLogsUpgradeIntent = {
  scope: "platform",
  featureKey: "audit_logs",
  title: "解锁审计日志",
  description: "查看您组织各产品中的活动。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const AuditRetentionUpgradeIntent = {
  scope: "platform",
  featureKey: "audit_log_retention_days",
  title: "解锁审计日志保留",
  description: "延长组织活动历史记录的保留时间。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const AuditLogStreamsUpgradeIntent = {
  scope: "platform",
  featureKey: "audit_log_streams",
  title: "解锁审计日志流式传输",
  description: "将审计活动发送至外部监控系统。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const GatewayPoolsUpgradeIntent = {
  scope: "platform",
  featureKey: "gateway_pool",
  title: "解锁网关池",
  description: "通过共享网关池连接私有基础设施。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const ProjectTemplatesUpgradeIntent = {
  scope: "platform",
  featureKey: "project_templates",
  title: "解锁项目模板",
  description: "在整个组织中复用项目配置。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const EnterpriseAppConnectionsUpgradeIntent = {
  scope: "platform",
  featureKey: "enterprise_app_connections",
  title: "解锁企业级应用连接",
  description: "为您组织的产品连接企业级提供商。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const MfaEnforcementUpgradeIntent = {
  scope: "platform",
  featureKey: "enforce_mfa",
  title: "解锁 MFA 强制执行",
  description: "要求组织成员使用多因素认证 (MFA)。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const GithubSyncUpgradeIntent = {
  scope: "platform",
  featureKey: "github_org_sync",
  title: "解锁 GitHub 组织同步",
  description: "从 GitHub 同步组织成员关系。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const ScimUpgradeIntent = {
  scope: "platform",
  featureKey: "scim",
  title: "解锁 SCIM 置备",
  description: "从您的身份提供商预配和取消预配用户。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const LdapUpgradeIntent = {
  scope: "platform",
  featureKey: "ldap",
  title: "解锁 LDAP 认证",
  description: "连接您的目录以实现集中式身份管理。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const SamlSsoUpgradeIntent = {
  scope: "platform",
  featureKey: "saml_sso",
  title: "解锁 SAML SSO",
  description: "连接 SAML 身份提供商以用于组织登录。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const OidcSsoUpgradeIntent = {
  scope: "platform",
  featureKey: "oidc_sso",
  title: "解锁 OIDC SSO",
  description: "连接 OIDC 身份提供商以用于组织登录。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const SsoEnforcementUpgradeIntent = {
  scope: "platform",
  featureKey: "sso_enforcement",
  title: "解锁 SSO 强制执行",
  description: "为您的组织配置必需的登录方式。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const MachineIdentityTemplatesUpgradeIntent = {
  scope: "platform",
  featureKey: "machine_identity_auth_templates",
  title: "解锁机器身份认证模板",
  description: "在多个机器身份之间复用身份验证配置。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const IdentityAuthUpgradeIntent = {
  scope: "platform",
  featureKey: "identity_auth",
  title: "解锁机器身份认证",
  description: "查看此机器身份验证方式的订阅选项。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

export const AgentVaultSessionLogsUpgradeIntent = {
  scope: "product",
  productName: "Agent Vault",
  productKey: BillingProduct.AgentVault,
  featureKey: "agent_vault_byo_s3",
  title: "解锁 Agent Vault 会话日志",
  description: "将 Agent 请求记录到您自己的存储中，以便审查和调查。",
  isEnterpriseFeature: true
} satisfies CapabilityUpgradeIntent;

export const AgentVaultSessionLogDefaultStorageUpgradeIntent = {
  scope: "product",
  productName: "Agent Vault",
  productKey: BillingProduct.AgentVault,
  featureKey: "agent_vault_managed_storage",
  title: "解锁 Agent Vault 会话日志",
  description: "无需任何配置即可记录您的 Agent 的操作。",
  isEnterpriseFeature: false
} satisfies CapabilityUpgradeIntent;

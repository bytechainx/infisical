export const BillingProduct = {
  SecretsManagement: "secrets_manager",
  CertificateManagement: "cert_management",
  Pam: "pam",
  AgentVault: "agent_vault"
} as const;

export const BillingPlan = {
  Pro: "pro",
  Advanced: "advanced",
  Enterprise: "enterprise"
} as const;

export const UpgradeFeature = {
  SecretsManagement: "secrets-management",
  DynamicSecrets: "dynamic-secrets",
  SecretRotations: "secret-rotations",
  HoneyTokens: "honey-tokens",
  SecretsBrokering: "secrets-brokering",
  PointInTimeRecovery: "point-in-time-recovery",
  FolderAccessControls: "folder-access-controls",
  SecretImportReplication: "secret-import-replication",
  SecretAccessInsights: "secret-access-insights",
  EnterpriseSecretSyncs: "enterprise-secret-syncs",
  SecretApprovalPolicies: "secret-approval-policies",
  SecretAccessRequests: "secret-access-requests",
  CrossProjectSecretSharing: "cross-project-secret-sharing",
  EnvironmentLimit: "environment-limit",
  SecretScanning: "secret-scanning",
  CertificateManagement: "certificate-management",
  CertificateSyncs: "certificate-syncs",
  CertificateApprovalPolicies: "certificate-approval-policies",
  CertificateRevocationLists: "certificate-revocation-lists",
  CodeSigning: "code-signing",
  CertificateDiscovery: "certificate-discovery",
  CertificateEnrollment: "certificate-enrollment",
  CertificateEnterpriseAlerting: "certificate-enterprise-alerting",
  CertificateAuthorities: "certificate-authorities",
  ExternalCertificateAuthorities: "external-certificate-authorities",
  CrossSignedCertificates: "cross-signed-certificates",
  PostQuantumCertificates: "post-quantum-certificates",
  CertificateIssuanceLimits: "certificate-issuance-limits",
  Pam: "pam",
  PamAccountLimit: "pam-account-limit",
  PamEnterpriseAlerting: "pam-enterprise-alerting",
  EnterprisePamAccounts: "enterprise-pam-accounts",
  AgentVault: "agent-vault",
  AgentVaultHooks: "agent-vault-hooks"
} as const;

export type UpgradeIntent = {
  featureKey: (typeof UpgradeFeature)[keyof typeof UpgradeFeature];
  productKey: (typeof BillingProduct)[keyof typeof BillingProduct];
  planKey: (typeof BillingPlan)[keyof typeof BillingPlan];
  upgradeLabel?: string;
  title: string;
  description: string;
  quotaNotice?: string;
  quota?: { used: number; limit: number };
};

export const SecretsManagementUpgradeIntent = {
  featureKey: UpgradeFeature.SecretsManagement,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Secrets Management",
  title: "打开密钥管理",
  description:
    "密钥管理包含在 Pro 方案中。请查看方案或开始免费试用。"
} satisfies UpgradeIntent;

export const DynamicSecretsUpgradeIntent = {
  featureKey: UpgradeFeature.DynamicSecrets,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Advanced,
  upgradeLabel: "Unlock Dynamic Secrets",
  title: "添加动态密钥",
  description:
    "动态密钥包含在 Secrets Management Advanced 方案中。请查看方案或开始免费试用后继续。"
} satisfies UpgradeIntent;

export const EnvironmentLimitUpgradeIntent = {
  featureKey: UpgradeFeature.EnvironmentLimit,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock More Environments",
  title: "创建环境",
  description: "对比密钥管理套餐以提升项目的环境配额。"
} satisfies UpgradeIntent;

export const SecretScanningUpgradeIntent = {
  featureKey: UpgradeFeature.SecretScanning,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Secret Scanning",
  title: "添加密钥扫描数据源",
  description: "查看密钥管理套餐以启用密钥扫描数据源。"
} satisfies UpgradeIntent;

export const SecretRotationsUpgradeIntent = {
  featureKey: UpgradeFeature.SecretRotations,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Secret Rotations",
  title: "添加密钥轮换",
  description:
    "密钥轮换包含在密钥管理 Pro 中。请查看方案或开始免费试用。"
} satisfies UpgradeIntent;

export const HoneyTokensUpgradeIntent = {
  featureKey: UpgradeFeature.HoneyTokens,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Honey Tokens",
  title: "添加蜜罐令牌",
  description:
    "蜜罐令牌包含在密钥管理 Pro 套餐中。请查看套餐或开始免费试用后继续。"
} satisfies UpgradeIntent;

export const PointInTimeRecoveryUpgradeIntent = {
  featureKey: UpgradeFeature.PointInTimeRecovery,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Point-in-Time Recovery",
  title: "查看提交历史",
  description:
    "时间点恢复包含在 Secrets Management Pro 套餐中。请查看套餐或开始免费试用以继续。"
} satisfies UpgradeIntent;

export const FolderAccessControlsUpgradeIntent = {
  featureKey: UpgradeFeature.FolderAccessControls,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Folder Access Controls",
  title: "管理文件夹访问权限",
  description:
    "文件夹级访问控制包含在密钥管理 Pro 套餐中。请查看套餐或开始免费试用后继续。"
} satisfies UpgradeIntent;

export const SecretImportReplicationUpgradeIntent = {
  featureKey: UpgradeFeature.SecretImportReplication,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Secret Import Replication",
  title: "复制密钥导入",
  description:
    "密钥导入复制包含在密钥管理 Pro 中。请查看方案或开始免费试用。"
} satisfies UpgradeIntent;

export const SecretAccessInsightsUpgradeIntent = {
  featureKey: UpgradeFeature.SecretAccessInsights,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Secret Access Insights",
  title: "查看密钥访问权限",
  description:
    "密钥访问洞察包含在密钥管理 Pro 中。请查看方案或开始免费试用。"
} satisfies UpgradeIntent;

export const EnterpriseSecretSyncsUpgradeIntent = {
  featureKey: UpgradeFeature.EnterpriseSecretSyncs,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Enterprise Secret Syncs",
  title: "选择企业版密钥同步",
  description:
    "企业级密钥同步目标包含在密钥管理企业版中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const SecretApprovalPoliciesUpgradeIntent = {
  featureKey: UpgradeFeature.SecretApprovalPolicies,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Approval Policies",
  title: "添加审批策略",
  description:
    "审批策略包含在密钥管理 Pro 版中。请查看套餐方案以继续。"
} satisfies UpgradeIntent;

export const SecretAccessRequestsUpgradeIntent = {
  featureKey: UpgradeFeature.SecretAccessRequests,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Access Requests",
  title: "请求密钥访问权限",
  description:
    "访问请求功能包含在 Secrets Management Pro 方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CrossProjectSecretSharingUpgradeIntent = {
  featureKey: UpgradeFeature.CrossProjectSecretSharing,
  productKey: BillingProduct.SecretsManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Cross-Project Secret Sharing",
  title: "跨项目共享密钥",
  description:
    "跨项目密钥共享包含在 Secrets Management Pro 方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CertificateManagementUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateManagement,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Certificate Management",
  title: "打开证书管理",
  description:
    "证书管理功能包含在 Pro 方案中。请查看方案或开启免费试用后继续。"
} satisfies UpgradeIntent;

export const CertificateSyncsUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateSyncs,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Certificate Syncs",
  title: "添加证书同步",
  description:
    "证书同步功能包含在 Enterprise 方案中。请查看方案后继续。"
} satisfies UpgradeIntent;

export const CertificateApprovalPoliciesUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateApprovalPolicies,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Approval Policies",
  title: "创建审批策略",
  description:
    "证书审批策略包含在 Enterprise 方案中。请查看方案后继续。"
} satisfies UpgradeIntent;

export const CertificateRevocationListsUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateRevocationLists,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock CRL Distribution Points",
  title: "添加 CRL 分发点",
  description:
    "自定义 CRL 分发点包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CodeSigningUpgradeIntent = {
  featureKey: UpgradeFeature.CodeSigning,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Code Signing",
  title: "创建代码签名者",
  description: "代码签名包含在 Enterprise 套餐中。请查看套餐以继续。"
} satisfies UpgradeIntent;

export const CertificateDiscoveryUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateDiscovery,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Certificate Discovery",
  title: "添加发现任务",
  description:
    "证书发现功能包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CertificateEnrollmentUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateEnrollment,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Certificate Enrollment",
  title: "管理证书注册",
  description:
    "高级证书注册方式包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CertificateEnterpriseAlertingUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateEnterpriseAlerting,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Enterprise Alert Channels",
  title: "添加企业告警渠道",
  description:
    "企业版方案包含 Webhook、Slack、Microsoft Teams 和 PagerDuty 的证书告警渠道。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CertificateAuthoritiesUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateAuthorities,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock More Certificate Authorities",
  title: "创建证书颁发机构",
  description:
    "对比证书管理套餐以提升证书颁发机构配额。"
} satisfies UpgradeIntent;

export const ExternalCertificateAuthoritiesUpgradeIntent = {
  featureKey: UpgradeFeature.ExternalCertificateAuthorities,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock External Certificate Authorities",
  title: "配置外部证书颁发机构",
  description:
    "外部证书颁发机构集成包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const CrossSignedCertificatesUpgradeIntent = {
  featureKey: UpgradeFeature.CrossSignedCertificates,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Cross-Signed Certificates",
  title: "导入交叉签名证书",
  description:
    "交叉签名证书包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const PostQuantumCertificatesUpgradeIntent = {
  featureKey: UpgradeFeature.PostQuantumCertificates,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Post-Quantum Certificates",
  title: "选择后量子算法",
  description:
    "后量子证书算法包含在 Enterprise 套餐中。请查看套餐以继续。"
} satisfies UpgradeIntent;

export const CertificateIssuanceLimitsUpgradeIntent = {
  featureKey: UpgradeFeature.CertificateIssuanceLimits,
  productKey: BillingProduct.CertificateManagement,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Certificate Issuance",
  title: "配置证书名称",
  description:
    "对比证书管理套餐以提升证书和使用者可选名称配额。"
} satisfies UpgradeIntent;

export const PamUpgradeIntent = {
  featureKey: UpgradeFeature.Pam,
  productKey: BillingProduct.Pam,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Privileged Access Management",
  title: "打开特权访问管理 (PAM)",
  description:
    "特权访问管理 (PAM) 包含在 Pro 套餐中。请查看套餐或开始免费试用以继续。"
} satisfies UpgradeIntent;

export const AgentVaultUpgradeIntent = {
  featureKey: UpgradeFeature.AgentVault,
  productKey: BillingProduct.AgentVault,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Agent Vault",
  title: "将 Agent Vault 添加到您的方案",
  description:
    "Agent Vault 属于 Pro 方案功能。请添加付款方式以在免费请求额度用尽后继续代理转发。"
} satisfies UpgradeIntent;

export const AgentVaultHooksUpgradeIntent = {
  featureKey: UpgradeFeature.AgentVaultHooks,
  productKey: BillingProduct.AgentVault,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock Hooks",
  title: "将 Hooks 添加到您的方案",
  description:
    "Hook 功能包含在 Pro 套餐中。升级后即可通过您自己的服务器允许或拒绝 Agent 请求。"
} satisfies UpgradeIntent;

export const PamAccountLimitUpgradeIntent = {
  featureKey: UpgradeFeature.PamAccountLimit,
  productKey: BillingProduct.Pam,
  planKey: BillingPlan.Pro,
  upgradeLabel: "Unlock More PAM Accounts",
  title: "添加 PAM 账户",
  description: "对比 PAM 套餐以提升整个组织的账户配额。"
} satisfies UpgradeIntent;

export const PamEnterpriseAlertingUpgradeIntent = {
  featureKey: UpgradeFeature.PamEnterpriseAlerting,
  productKey: BillingProduct.Pam,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Enterprise Alert Channels",
  title: "添加企业告警渠道",
  description:
    "企业版方案包含 Webhook、Slack、Microsoft Teams 和 PagerDuty 的 PAM 告警渠道。请查看方案以继续。"
} satisfies UpgradeIntent;

export const EnterprisePamAccountsUpgradeIntent = {
  featureKey: UpgradeFeature.EnterprisePamAccounts,
  productKey: BillingProduct.Pam,
  planKey: BillingPlan.Enterprise,
  upgradeLabel: "Unlock Enterprise Accounts",
  title: "添加企业账户",
  description:
    "企业账户类型包含在企业版方案中。请查看方案以继续。"
} satisfies UpgradeIntent;

export const buildUpgradeReturnPath = (location: Location) => {
  const search = new URLSearchParams(location.search);
  search.delete("checkout");
  search.delete("card");
  search.delete("upgradeContinuation");
  search.delete("upgradeEnvironment");
  search.delete("upgradeFolderPath");
  const query = search.toString();
  const fullPath = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
  return fullPath.length <= 2048 ? fullPath : location.pathname;
};

export const getSafeUpgradeReturnPath = (returnPath: string | null, origin: string) => {
  if (!returnPath || returnPath.length > 2048 || !returnPath.startsWith("/")) {
    return null;
  }

  const hasUnsafeCharacter = [...returnPath].some((character) => {
    const codePoint = character.charCodeAt(0);
    return codePoint <= 31 || codePoint === 127 || character === "\\";
  });
  if (hasUnsafeCharacter) {
    return null;
  }

  try {
    const url = new URL(returnPath, origin);
    if (url.origin !== new URL(origin).origin || url.pathname.includes("//")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
};

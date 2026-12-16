import type { IconName } from "@infisical/cipher/ui/icon";

import { allResourcesSearch } from "@app/helpers/agentVaultResourceView";
import { AgentVaultVariableScope } from "@app/hooks/api/agentVault/enums";
import { ProjectType } from "@app/hooks/api/projects/types";

export type ShellLevel =
  | "org"
  | "product"
  | "project"
  | "pki"
  | "kms"
  | "scanning"
  | "pam"
  | "agent-vault"
  | "infra";

export type ShellNavItem = {
  id: string;
  label: string;
  icon: IconName;
  path: string;
  search?: Record<string, string>;
  count?: number;
  drillIn?: boolean;
  children?: readonly ShellNavItem[];
};

export type ShellNavSection = {
  label?: string;
  items: readonly ShellNavItem[];
};

export type ShellProductNavItem = {
  id: string;
  type: ProjectType;
  label: string;
  icon: IconName;
  hue: number;
  path: string;
  children?: readonly ShellNavItem[];
};

export const SECRETS_HUE = 113.8;
export const ORG_HUE = 250;

export const products = [
  {
    type: ProjectType.SecretManager,
    slug: "secret-management",
    keywords: ["sm", "secrets", "secret manager"],
    label: "密钥管理",
    sidebarLabel: "Secrets Management",
    icon: "key",
    folder: "folder-secrets",
    blurb: "Store, sync, and rotate secrets across environments.",
    hue: SECRETS_HUE
  },
  {
    type: ProjectType.CertificateManager,
    slug: "cert-manager",
    keywords: ["cert", "certs", "certificates", "certificate manager", "pki", "tls"],
    label: "证书管理",
    sidebarLabel: "Certificates (PKI)",
    icon: "cert",
    folder: "folder-cert",
    blurb: "Issue and renew certificates for TLS and code signing.",
    hue: 56
  },
  {
    type: ProjectType.KMS,
    slug: "kms",
    keywords: ["kms", "keys", "encryption"],
    label: "密钥管理 (KMS)",
    sidebarLabel: "Keys (KMS)",
    icon: "keyhole",
    folder: "folder-kms",
    blurb: "Manage keys to encrypt, decrypt, and sign data.",
    hue: 172
  },
  {
    type: ProjectType.SecretScanning,
    slug: "secret-scanning",
    keywords: ["scanning", "leaks", "findings"],
    label: "密钥扫描",
    sidebarLabel: "Secret Scanning",
    icon: "scan-key",
    folder: "folder-scanning",
    blurb: "Find leaked secrets in repositories and other sources.",
    hue: 305
  },
  {
    type: ProjectType.PAM,
    slug: "pam",
    keywords: ["pam", "privileged access"],
    label: "特权访问管理 (PAM)",
    sidebarLabel: "Privileged Access (PAM)",
    icon: "terminal-key",
    folder: "folder-pam",
    blurb: "Broker and record access to databases and servers.",
    hue: 18
  },
  {
    type: ProjectType.AgentVault,
    slug: "agent-vault",
    keywords: ["ai", "agents"],
    label: "代理保险库",
    sidebarLabel: "Agent Vault",
    icon: "agent-lock",
    folder: "folder-agent",
    blurb: "Give AI agents scoped access to secrets and services.",
    hue: 152
  },
  {
    type: ProjectType.InfraManager,
    slug: "infra-management",
    keywords: ["iac", "terraform", "opentofu", "tofu", "infrastructure", "state"],
    label: "基础设施管理",
    sidebarLabel: "Infrastructure (IaC)",
    icon: "layers",
    folder: "folder",
    blurb: "Provision and manage infrastructure as code",
    hue: 295
  }
] as const satisfies readonly {
  type: ProjectType;
  slug: string;
  label: string;
  sidebarLabel: string;
  icon: IconName;
  folder: IconName;
  blurb: string;
  hue: number;
  keywords: readonly string[];
}[];

export type ShellProduct = (typeof products)[number];

export const productOf = (type: ProjectType) =>
  products.find((product) => product.type === type) ?? products[0];

export const hueOf = (product: ShellProduct | undefined) =>
  product
    ? { hue: product.hue, level: "pop" as const }
    : { hue: ORG_HUE, level: "subtle" as const };

export const productHome = (product: ShellProduct) => {
  if (product.type === ProjectType.CertificateManager) return "/cert-manager/overview";
  if (product.type === ProjectType.SecretScanning) return "/secret-scanning/data-sources";
  if (product.type === ProjectType.PAM) return "/pam/accounts";
  return `/projects/${product.slug}`;
};

export const projectBase = (type: ProjectType, projectId: string) =>
  `/projects/${productOf(type).slug}/${projectId}`;

// Agent Vault's index route picks the page, since members and admins start in different places.
export const projectHome = (type: ProjectType, projectId: string) =>
  type === ProjectType.AgentVault
    ? projectBase(type, projectId)
    : `${projectBase(type, projectId)}/overview`;

const access = (path: string): ShellNavItem => ({
  id: "access",
  label: "访问控制",
  icon: "shield-user",
  path: `${path}/access-management`
});
const audit = (path: string): ShellNavItem => ({
  id: "audit",
  label: "审计日志",
  icon: "history",
  path: `${path}/audit-logs`
});
type SettingsTab = (id: string, label: string, icon: IconName, selectedTab: string) => ShellNavItem;

/** A scope's Settings row. With more than one settings page it expands in place to them, the same rule as the org's Products section. */
const settings = (base: string, pages?: (tab: SettingsTab) => ShellNavItem[]): ShellNavItem => {
  const path = `${base}/settings`;
  const children = pages?.((id, label, icon, selectedTab) => ({
    id,
    label,
    icon,
    path,
    search: { selectedTab }
  }));
  return {
    id: "settings",
    label: "设置",
    icon: "settings",
    path,
    children: children && children.length > 1 ? children : undefined
  };
};

export const orgSections = (isSubOrganization: boolean): readonly ShellNavSection[] => [
  {
    items: [
      { id: "home", label: "首页", icon: "home", path: "/projects" },
      {
        id: "integrations",
        label: "集成",
        icon: "apps",
        path: "/integrations"
      }
    ]
  },
  {
    label: "管理",
    items: [
      access(""),
      ...(isSubOrganization
        ? []
        : [
            {
              id: "billing",
              label: "用量与账单",
              icon: "credit-card" as const,
              path: "/billing"
            }
          ]),
      audit(""),
      settings("", (tab) => [
        tab("general", "General", "settings", "tab-org-general"),
        ...(isSubOrganization
          ? []
          : [
              {
                id: "sso",
                label: "SSO 与预配",
                icon: "sign-in" as const,
                path: "/sso"
              },
              {
                id: "oauth",
                label: "OAuth 应用",
                icon: "app-window" as const,
                path: "/oauth-applications"
              }
            ]),
        {
          id: "networking",
          label: "网络",
          icon: "network",
          path: "/networking"
        },
        ...(isSubOrganization
          ? []
          : [tab("security", "Security", "shield-check", "tab-org-security")]),
        tab("encryption", "Encryption", "key", "tab-org-encryption"),
        tab("product", "Products", "settings", "product-settings"),
        ...(isSubOrganization
          ? []
          : [tab("sub-orgs", "Sub-organizations", "building", "tab-sub-organizations")])
      ])
    ]
  }
];

export const productSections = (product: ShellProduct): readonly ShellNavSection[] => {
  const base = `/projects/${product.slug}`;
  const items: ShellNavItem[] = [
    {
      id: "projects",
      label: "项目",
      icon: product.folder,
      path: base,
      drillIn: true
    }
  ];
  if (product.type === ProjectType.SecretManager) {
    items.push(
      {
        id: "product-insights",
        label: "洞察",
        icon: "chart-column",
        path: `${base}/insights`
      },
      {
        id: "secret-sharing",
        label: "密钥共享",
        icon: "send",
        path: `${base}/secret-sharing`
      },
      {
        id: "product-settings",
        label: "产品设置",
        icon: "settings",
        path: `${base}/product-settings`
      }
    );
  } else if (product.type === ProjectType.KMS) {
    items.push(
      {
        id: "kmip-servers",
        label: "KMIP 服务器",
        icon: "server",
        path: `${base}/kmip-servers`
      },
      {
        id: "product-settings",
        label: "产品设置",
        icon: "settings",
        path: `/projects/product-settings/${product.slug}`
      }
    );
  }
  return [{ items }];
};

/** The org sidebar's Products section. A product with product-level pages expands in place to them; the rest link to their home. */
export const productNavItems = (blocked: ReadonlySet<ProjectType>): ShellProductNavItem[] =>
  products
    .filter((product) => !blocked.has(product.type))
    .map((product) => {
      const pages = productSections(product)[0].items;
      return {
        id: product.slug,
        type: product.type,
        label: product.sidebarLabel,
        icon: product.icon,
        hue: product.hue,
        path: productHome(product),
        children: pages.length > 1 ? pages : undefined
      };
    });

export const projectSections = (base: string): readonly ShellNavSection[] => [
  {
    items: [
      {
        id: "secrets",
        label: "密钥",
        icon: "key",
        path: `${base}/overview`
      },
      access(base),
      {
        id: "integrations",
        label: "集成",
        icon: "apps",
        path: `${base}/integrations`
      },
      {
        id: "insights",
        label: "洞察",
        icon: "chart-column",
        path: `${base}/insights`
      },
      {
        id: "approvals",
        label: "审批",
        icon: "inbox",
        path: `${base}/approval`
      }
    ]
  },
  {
    label: "管理",
    items: [
      audit(base),
      settings(base, (tab) => [
        tab("general", "General", "settings", "tab-project-general"),
        tab("environments", "Environments", "layers", "tab-secret-environments"),
        tab("tags", "Tags", "tag", "tab-secret-tags"),
        tab("policies", "Policies", "shield-check", "tab-secret-policies"),
        tab("encryption", "Encryption", "lock", "tab-project-encryption"),
        tab("workflow", "Workflow integrations", "apps", "tab-workflow-integrations"),
        tab("webhooks", "Webhooks", "webhook", "tab-project-webhooks"),
        tab("audit-log-settings", "Audit logs", "history", "tab-audit-logs")
      ])
    ]
  }
];

export const infraSections = (base: string): readonly ShellNavSection[] => [
  {
    items: [
      { id: "overview", label: "概览", icon: "layout-grid", path: `${base}/overview` },
      { id: "runs", label: "运行", icon: "list-checks", path: `${base}/runs` },
      { id: "state", label: "状态", icon: "layers", path: `${base}/state` },
      { id: "variables", label: "变量", icon: "braces", path: `${base}/variables` }
    ]
  },
  {
    label: "管理",
    items: [
      access(base),
      settings(base, (tab) => [
        tab("execution", "Execution", "server", "tab-execution"),
        tab("version-control", "Version control", "git", "tab-version-control"),
        tab("general", "General", "settings", "tab-project-general")
      ])
    ]
  }
];

export const kmsSections = (base: string): readonly ShellNavSection[] => [
  {
    items: [
      { id: "keys", label: "密钥", icon: "key", path: `${base}/overview` },
      { id: "kmip", label: "KMIP", icon: "server", path: `${base}/kmip` }
    ]
  },
  {
    label: "管理",
    items: [
      access(base),
      audit(base),
      settings(base, (tab) => [
        tab("general", "General", "settings", "tab-project-general"),
        tab("audit-log-settings", "Audit logs", "history", "tab-audit-logs")
      ])
    ]
  }
];

const pki = "/cert-manager";
export const pkiSections: readonly ShellNavSection[] = [
  {
    items: [
      {
        id: "dashboard",
        label: "仪表盘",
        icon: "chart-column",
        path: `${pki}/overview`
      },
      {
        id: "inventory",
        label: "资产清单",
        icon: "cert",
        path: `${pki}/inventory`
      },
      {
        id: "discovery",
        label: "发现",
        icon: "radar",
        path: `${pki}/discovery`
      },
      {
        id: "requests",
        label: "请求",
        icon: "inbox",
        path: `${pki}/requests`
      }
    ]
  },
  {
    label: "资源",
    items: [
      {
        id: "applications",
        label: "应用",
        icon: "app-window",
        path: `${pki}/applications`
      },
      {
        id: "syncs",
        label: "证书同步",
        icon: "sync",
        path: `${pki}/integrations`
      },
      {
        id: "signers",
        label: "签名者",
        icon: "pen-nib",
        path: `${pki}/code-signing`
      }
    ]
  },
  {
    label: "配置",
    items: [
      {
        id: "authorities",
        label: "证书颁发机构",
        icon: "landmark",
        path: `${pki}/certificate-authorities`
      },
      {
        id: "policies",
        label: "证书策略",
        icon: "shield-check",
        path: `${pki}/certificate-policies`
      },
      {
        id: "profiles",
        label: "证书配置文件",
        icon: "file-badge",
        path: `${pki}/certificate-profiles`
      }
    ]
  },
  {
    label: "管理",
    items: [
      access(pki),
      audit(pki),
      settings(pki, (tab) => [
        tab("app-connections", "App connections", "cable", "app-connections"),
        tab("hsm-connectors", "HSM connectors", "server", "hsm-connectors"),
        tab("cleanup", "Cleanup", "trash", "cleanup"),
        tab("alerts", "Alerts", "bell", "alerts"),
        tab("audit-log-settings", "Audit logs", "history", "audit-logs")
      ])
    ]
  }
];

const scanning = "/secret-scanning";
export const scanningSections: readonly ShellNavSection[] = [
  {
    items: [
      {
        id: "data-sources",
        label: "数据源",
        icon: "git",
        path: `${scanning}/data-sources`
      },
      {
        id: "findings",
        label: "发现项",
        icon: "alert",
        path: `${scanning}/findings`
      },
      {
        id: "app-connections",
        label: "应用连接",
        icon: "cable",
        path: `${scanning}/app-connections`
      }
    ]
  },
  {
    label: "管理",
    items: [
      access(scanning),
      audit(scanning),
      settings(scanning, (tab) => [
        tab("scanning-settings", "Scanning settings", "scan-key", "scanning-settings"),
        tab("audit-log-settings", "Audit logs", "history", "audit-logs")
      ])
    ]
  }
];

const pam = "/pam";
export const pamSections: readonly ShellNavSection[] = [
  {
    items: [
      {
        id: "accounts",
        label: "账户",
        icon: "user-key",
        path: `${pam}/accounts`
      }
    ]
  },
  {
    label: "管理",
    items: [
      {
        id: "templates",
        label: "账户模板",
        icon: "clipboard-list",
        path: `${pam}/templates`
      },
      {
        id: "discovery",
        label: "发现",
        icon: "radar",
        path: `${pam}/discovery`
      }
    ]
  },
  {
    label: "监控",
    items: [
      {
        id: "sessions",
        label: "会话",
        icon: "monitor",
        path: `${pam}/sessions`
      },
      {
        id: "approval-requests",
        label: "审批请求",
        icon: "inbox",
        path: `${pam}/approval-requests`
      },
      audit(pam)
    ]
  },
  { label: "配置", items: [access(pam)] }
];

export const agentVaultSections = (base: string): readonly ShellNavSection[] => [
  {
    label: "我的资源",
    items: [
      { id: "services", label: "服务", icon: "proxy", path: `${base}/services` },
      { id: "skills", label: "技能", icon: "book", path: `${base}/skills` },
      {
        id: "access-bundles",
        label: "访问包",
        icon: "package",
        path: `${base}/access-bundles`
      },
      {
        id: "personal-variables",
        label: "个人变量",
        icon: "braces",
        path: `${base}/variables`,
        search: { selectedTab: AgentVaultVariableScope.Personal }
      }
    ]
  },
  {
    label: "管理",
    items: [
      {
        id: "sessions",
        label: "会话",
        icon: "id-card",
        path: `${base}/sessions`
      },
      {
        id: "all-resources",
        label: "所有资源",
        icon: "layers",
        path: `${base}/access-bundles`,
        search: allResourcesSearch,
        children: [
          {
            id: "all-access-bundles",
            label: "访问包",
            icon: "package",
            path: `${base}/access-bundles`,
            search: allResourcesSearch
          },
          {
            id: "all-services",
            label: "服务",
            icon: "proxy",
            path: `${base}/services`,
            search: allResourcesSearch
          },
          {
            id: "all-skills",
            label: "技能",
            icon: "book",
            path: `${base}/skills`,
            search: allResourcesSearch
          }
        ]
      },
      {
        id: "infrastructure",
        label: "基础设施",
        icon: "network",
        path: `${base}/proxies`,
        children: [
          {
            id: "proxies",
            label: "代理",
            icon: "server",
            path: `${base}/proxies`
          },
          {
            id: "mcp-gateways",
            label: "MCP 网关",
            icon: "globe",
            path: `${base}/mcp-gateways`
          }
        ]
      },
      {
        id: "global-variables",
        label: "全局变量",
        icon: "braces",
        path: `${base}/variables`,
        search: { selectedTab: AgentVaultVariableScope.Global }
      },
      { id: "hooks", label: "钩子", icon: "webhook", path: `${base}/hooks` },
      access(base),
      audit(base),
      settings(base, (tab) => [
        tab("general", "General", "settings", "tab-project-general"),
        tab("session-logs", "Session logs", "history", "tab-session-logs"),
        tab("audit-log-settings", "Audit logs", "history", "tab-audit-logs")
      ])
    ]
  }
];

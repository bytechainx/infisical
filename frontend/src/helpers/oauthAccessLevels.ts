// The Secrets Management access levels a user picks from when authorizing an OAuth application. A level is offered
// when the application asked for the scope it's named by (`requires`).
export const SECRETS_MANAGEMENT_ACCESS_LEVELS = [
  {
    level: "describe",
    title: "仅描述",
    badge: { label: "元数据", variant: "neutral" },
    requires: "secrets:describe",
    scopes: ["secrets:describe"],
    description:
      "查看项目、环境、文件夹以及密钥的元数据。密钥值始终不可读取。"
  },
  {
    level: "read",
    title: "只读",
    badge: { label: "读取值", variant: "info" },
    requires: "secrets:read",
    scopes: ["secrets:read"],
    description:
      "包含“仅描述”的所有权限，外加读取密钥（包括其值）的能力。"
  },
  {
    level: "full",
    title: "完全访问",
    badge: { label: "读 + 写", variant: "warning" },
    requires: "secrets:write",
    scopes: ["secrets:describe", "secrets:read", "secrets:write"],
    description:
      "包含“只读”的所有权限，外加创建、修改和删除密钥、环境、密钥导入及动态密钥，为动态密钥关联网关，创建、续期和吊销动态密钥租约，创建文件夹以及创建项目的能力。"
  }
] as const;

// The highest level a set of granted scopes reaches.
export const getSecretsManagementAccessLevel = (scopes: string[]) =>
  [...SECRETS_MANAGEMENT_ACCESS_LEVELS]
    .reverse()
    .find(({ requires }) => scopes.includes(requires)) ?? SECRETS_MANAGEMENT_ACCESS_LEVELS[0];

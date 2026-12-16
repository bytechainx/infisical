import type { IconName } from "@infisical/cipher/ui/icon";

export type AdminNavItem = {
  id: string;
  label: string;
  icon: IconName;
  path: string;
  tab?: string;
};

export const RESOURCES_PATH = "/admin/resources/overview";

export const resourceTabs = [
  {
    id: "organizations",
    label: "组织",
    icon: "building",
    path: RESOURCES_PATH,
    tab: "organizations"
  },
  { id: "users", label: "用户", icon: "user", path: RESOURCES_PATH, tab: "users" },
  {
    id: "identities",
    label: "机器身份",
    icon: "machine",
    path: RESOURCES_PATH,
    tab: "identities"
  },
  {
    id: "emailDomains",
    label: "邮箱域名",
    icon: "globe",
    path: RESOURCES_PATH,
    tab: "emailDomains"
  }
] as const satisfies readonly AdminNavItem[];

export const adminNav = [
  { id: "general", label: "常规", icon: "settings", path: "/admin" },
  { id: "resources", label: "资源概览", icon: "apps", path: RESOURCES_PATH },
  { id: "access", label: "访问控制", icon: "shield-user", path: "/admin/access-management" },
  { id: "encryption", label: "加密", icon: "lock", path: "/admin/encryption" },
  { id: "authentication", label: "认证", icon: "key", path: "/admin/authentication" },
  { id: "integrations", label: "集成", icon: "link", path: "/admin/integrations" },
  { id: "caching", label: "缓存", icon: "sync", path: "/admin/caching" },
  {
    id: "environment",
    label: "环境变量",
    icon: "terminal",
    path: "/admin/environment"
  }
] as const satisfies readonly AdminNavItem[];

export const adminLocation = (pathname: string, selectedTab?: string) => {
  const path = pathname.replace(/(.)\/$/, "$1");
  if (path === RESOURCES_PATH) {
    const tab = resourceTabs.find((entry) => entry.tab === selectedTab) ?? resourceTabs[0];
    return { level: "resources" as const, item: tab };
  }
  return { level: "admin" as const, item: adminNav.find((entry) => entry.path === path) };
};

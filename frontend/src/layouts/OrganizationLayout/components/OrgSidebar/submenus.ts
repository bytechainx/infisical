import {
  ArrowLeftRight,
  Cable,
  ClipboardList,
  Cog,
  FileCheck,
  FileKey,
  HardDrive,
  IdCardLanyard,
  Layers,
  Lock,
  MapPin,
  Plug,
  ScanSearch,
  ScrollText,
  Search,
  Shield,
  Tag,
  User,
  Users,
  Webhook
} from "lucide-react";

import type { Submenu } from "./types";

// --- Shared submenu definitions ---

export const PROJECT_ACCESS_CONTROL_SUBMENU: Submenu = {
  title: "访问控制",
  pathSuffix: "access-management",
  defaultTab: "members",
  activeMatch: /\/members\/|\/groups\/|\/identities\/|\/roles\//,
  items: [
    { label: "用户", icon: User, tab: "members", activeMatch: /\/members\// },
    { label: "组", icon: Users, tab: "groups", activeMatch: /\/groups\// },
    {
      label: "机器身份",
      icon: HardDrive,
      tab: "identities",
      activeMatch: /\/identities\//
    },
    { label: "角色", icon: IdCardLanyard, tab: "roles", activeMatch: /\/roles\// }
  ]
};

export const INFRA_MANAGER_ACCESS_CONTROL_SUBMENU: Submenu = {
  ...PROJECT_ACCESS_CONTROL_SUBMENU,
  activeMatch: /\/members\/|\/groups\/|\/roles\//,
  items: PROJECT_ACCESS_CONTROL_SUBMENU.items.filter((item) => item.tab !== "identities")
};

export const CERT_MANAGER_ACCESS_CONTROL_SUBMENU: Submenu = {
  title: "访问控制",
  pathSuffix: "access-management",
  defaultTab: "members",
  activeMatch: /\/members\/|\/groups\/|\/identities\//,
  items: [
    { label: "用户", icon: User, tab: "members", activeMatch: /\/members\// },
    { label: "组", icon: Users, tab: "groups", activeMatch: /\/groups\// },
    {
      label: "机器身份",
      icon: HardDrive,
      tab: "identities",
      activeMatch: /\/identities\//
    }
  ]
};

export const SM_SETTINGS_SUBMENU: Submenu = {
  title: "设置",
  pathSuffix: "settings",
  defaultTab: "tab-project-general",
  items: [
    { label: "常规", icon: Cog, tab: "tab-project-general" },
    { label: "环境", icon: Layers, tab: "tab-secret-environments" },
    { label: "标签", icon: Tag, tab: "tab-secret-tags" },
    { label: "策略", icon: Shield, tab: "tab-secret-policies" },
    { label: "加密", icon: Lock, tab: "tab-project-encryption" },
    { label: "工作流集成", icon: Plug, tab: "tab-workflow-integrations" },
    { label: "Webhooks", icon: Webhook, tab: "tab-project-webhooks" }
  ]
};

export const AGENT_VAULT_SETTINGS_SUBMENU: Submenu = {
  title: "设置",
  pathSuffix: "settings",
  defaultTab: "tab-project-general",
  items: [
    { label: "常规", icon: Cog, tab: "tab-project-general" },
    { label: "会话日志", icon: ScrollText, tab: "tab-session-logs" }
  ]
};

// --- Cert manager submenus ---

export const CERT_CERTIFICATES_SUBMENU: Submenu = {
  title: "证书",
  pathSuffix: "policies",
  defaultTab: "certificates",
  items: [
    { label: "证书", icon: FileKey, tab: "certificates" },
    { label: "证书请求", icon: FileCheck, tab: "certificate-requests" },
    { label: "证书配置文件", icon: ClipboardList, tab: "profiles" },
    { label: "证书策略", icon: Shield, tab: "policies" }
  ]
};

export const CERT_DISCOVERY_SUBMENU: Submenu = {
  title: "发现",
  pathSuffix: "discovery",
  defaultTab: "jobs",
  items: [
    { label: "作业", icon: Search, tab: "jobs" },
    { label: "安装", icon: MapPin, tab: "installations" }
  ]
};

export const CERT_APPROVALS_SUBMENU: Submenu = {
  title: "审批",
  pathSuffix: "approvals",
  defaultTab: "requests",
  items: [
    { label: "请求", icon: FileCheck, tab: "requests" },
    { label: "策略", icon: Shield, tab: "policies" }
  ]
};

export const CERT_INTEGRATIONS_SUBMENU: Submenu = {
  title: "集成",
  pathSuffix: "integrations",
  defaultTab: "app-connections",
  items: [
    { label: "应用连接", icon: Cable, tab: "app-connections" },
    { label: "证书同步", icon: ArrowLeftRight, tab: "pki-syncs" }
  ]
};

// --- Secret scanning submenus ---

export const SECRET_SCANNING_SETTINGS_SUBMENU: Submenu = {
  title: "设置",
  pathSuffix: "settings",
  defaultTab: "general",
  items: [
    { label: "常规", icon: Cog, tab: "general" },
    { label: "扫描设置", icon: ScanSearch, tab: "scanning-settings" }
  ]
};

// With a single project there is no project to rename or delete, so General is left out.
const SECRET_SCANNING_SINGLE_PROJECT_SETTINGS_SUBMENU: Submenu = {
  title: "设置",
  pathSuffix: "settings",
  defaultTab: "scanning-settings",
  items: [{ label: "扫描设置", icon: ScanSearch, tab: "scanning-settings" }]
};

export const getSecretScanningSettingsSubmenu = (hasMultipleProjects: boolean): Submenu =>
  hasMultipleProjects
    ? SECRET_SCANNING_SETTINGS_SUBMENU
    : SECRET_SCANNING_SINGLE_PROJECT_SETTINGS_SUBMENU;

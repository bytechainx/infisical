import {
  FolderOpen,
  History,
  type LucideIcon,
  RotateCcw,
  Settings,
  Settings2,
  ShieldCheck,
  TriangleAlert,
  Users
} from "lucide-react";

import { PamResourcePermissionActions } from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";

export type PamResourceTab = {
  value: PamSheetTab;
  label: string;
  icon: LucideIcon;
  action?: PamResourcePermissionActions;
};

export const PAM_ACCOUNT_TABS: PamResourceTab[] = [
  {
    value: PamSheetTab.Permissions,
    label: "权限",
    icon: Users,
    action: PamResourcePermissionActions.ManageMembers
  },
  {
    value: PamSheetTab.Configuration,
    label: "配置",
    icon: Settings,
    action: PamResourcePermissionActions.EditAccounts
  },
  {
    value: PamSheetTab.Rotation,
    label: "轮换",
    icon: RotateCcw,
    action: PamResourcePermissionActions.ManageRotation
  },
  {
    value: PamSheetTab.Advanced,
    label: "高级",
    icon: Settings2,
    action: PamResourcePermissionActions.EditAccounts
  }
];

export const PAM_FOLDER_TABS: PamResourceTab[] = [
  {
    value: PamSheetTab.Permissions,
    label: "权限",
    icon: Users,
    action: PamResourcePermissionActions.ManageMembers
  },
  {
    value: PamSheetTab.Approvals,
    label: "审批",
    icon: ShieldCheck,
    action: PamResourcePermissionActions.ManagePolicies
  },
  {
    value: PamSheetTab.Configuration,
    label: "配置",
    icon: Settings,
    action: PamResourcePermissionActions.EditFolder
  }
];

export const PAM_TEMPLATE_TABS: PamResourceTab[] = [
  { value: PamSheetTab.General, label: "常规", icon: Settings2 },
  { value: PamSheetTab.Configuration, label: "配置", icon: Settings }
];

export const PAM_DISCOVERY_TABS: PamResourceTab[] = [
  { value: PamSheetTab.General, label: "暂存账户", icon: FolderOpen },
  { value: PamSheetTab.Stale, label: "陈旧账户", icon: TriangleAlert },
  { value: PamSheetTab.Runs, label: "运行", icon: History },
  { value: PamSheetTab.Configuration, label: "配置", icon: Settings }
];

export const visiblePamTabs = (
  tabs: PamResourceTab[],
  can: (action: PamResourcePermissionActions) => boolean
) => tabs.filter((tab) => !tab.action || can(tab.action));

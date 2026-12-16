import { isRotatablePamAccountType, PamResourcePermissionActions } from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";

const ACCOUNT_TABS = [
  {
    value: PamSheetTab.Permissions,
    label: "权限",
    action: PamResourcePermissionActions.ManageMembers
  },
  {
    value: PamSheetTab.Configuration,
    label: "配置",
    action: PamResourcePermissionActions.EditAccounts
  },
  {
    value: PamSheetTab.Rotation,
    label: "轮换",
    action: PamResourcePermissionActions.ManageRotation
  },
  {
    value: PamSheetTab.Advanced,
    label: "高级",
    action: PamResourcePermissionActions.EditAccounts
  }
];

export const visibleAccountTabs = (
  can: (action: PamResourcePermissionActions) => boolean,
  accountType: string
) =>
  ACCOUNT_TABS.filter(
    ({ value, action }) =>
      can(action) && (value !== PamSheetTab.Rotation || isRotatablePamAccountType(accountType))
  );

export const FOLDER_TABS = [
  {
    value: PamSheetTab.Permissions,
    label: "权限",
    action: PamResourcePermissionActions.ManageMembers
  },
  {
    value: PamSheetTab.Approvals,
    label: "审批",
    action: PamResourcePermissionActions.ManagePolicies
  },
  {
    value: PamSheetTab.Configuration,
    label: "配置",
    action: PamResourcePermissionActions.EditFolder
  }
];

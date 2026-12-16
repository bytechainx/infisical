import { Cable, Database, FileText, Search, Settings, Shield } from "lucide-react";

import { SidebarCollapsibleGroup } from "@app/components/v3";
import {
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { ProjectPermissionSecretScanningFindingActions } from "@app/context/ProjectPermissionContext/types";
import {
  useGetSecretScanningInstanceState,
  useGetSecretScanningUnresolvedFindingCount
} from "@app/hooks/api/secretScanningV2";

import { ProjectNavList } from "./ProjectNavLink";
import { getSecretScanningSettingsSubmenu, PROJECT_ACCESS_CONTROL_SUBMENU } from "./submenus";
import type { NavItem, Submenu } from "./types";

export const SecretScanningNav = ({
  onSubmenuOpen
}: {
  onSubmenuOpen: (submenu: Submenu) => void;
}) => {
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const { subscription } = useSubscription();
  const { data: instanceState } = useGetSecretScanningInstanceState(currentOrg.id);

  const { data: unresolvedFindings } = useGetSecretScanningUnresolvedFindingCount(
    currentProject.id,
    {
      enabled:
        subscription.secretScanning &&
        permission.can(
          ProjectPermissionSecretScanningFindingActions.Read,
          ProjectPermissionSub.SecretScanningFindings
        ),
      refetchInterval: 30000
    }
  );

  const generalItems: NavItem[] = [
    { label: "数据源", icon: Database, pathSuffix: "data-sources" },
    {
      label: "发现项",
      icon: Search,
      pathSuffix: "findings",
      badgeCount: unresolvedFindings || undefined,
      badgeVariant: "danger" as const
    },
    { label: "应用连接", icon: Cable, pathSuffix: "app-connections" }
  ];

  const administrationItems: NavItem[] = [
    {
      label: "访问控制",
      icon: Shield,
      pathSuffix: "access-management",
      activeMatch: /\/groups\/|\/identities\/|\/members\/|\/roles\//,
      submenu: PROJECT_ACCESS_CONTROL_SUBMENU
    },
    { label: "审计日志", icon: FileText, pathSuffix: "audit-logs" },
    {
      label: "设置",
      icon: Settings,
      pathSuffix: "settings",
      submenu: getSecretScanningSettingsSubmenu(Boolean(instanceState?.isMultiInstance))
    }
  ];

  return (
    <>
      <ProjectNavList items={generalItems} onSubmenuOpen={onSubmenuOpen} />
      <SidebarCollapsibleGroup label="管理">
        <ProjectNavList items={administrationItems} onSubmenuOpen={onSubmenuOpen} />
      </SidebarCollapsibleGroup>
    </>
  );
};

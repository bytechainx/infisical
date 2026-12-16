import { ActivityIcon, Blocks, BookCheck, FileText, Settings, Shield } from "lucide-react";

import { ProjectIcon, SidebarCollapsibleGroup } from "@app/components/v3";

import { ProjectNavList } from "./ProjectNavLink";
import { SM_SETTINGS_SUBMENU } from "./submenus";
import type { NavItem, Submenu } from "./types";
import { useApprovalSubmenu } from "./useApprovalSubmenu";

export const SecretManagerNav = ({
  onSubmenuOpen
}: {
  onSubmenuOpen: (submenu: Submenu) => void;
}) => {
  const { pendingRequestsCount } = useApprovalSubmenu();

  const generalItems: NavItem[] = [
    {
      label: "密钥",
      icon: ProjectIcon,
      pathSuffix: "overview",
      activeMatch: /\/secrets\//
    },
    {
      label: "访问控制",
      icon: Shield,
      pathSuffix: "access-management",
      activeMatch: /\/groups\/|\/identities\/|\/members\/|\/roles\//
    },
    {
      label: "集成",
      icon: Blocks,
      pathSuffix: "integrations",
      // Keep highlighted on integration detail pages and the standalone app-connections page
      activeMatch: /\/app-connections|\/integrations\//
    },
    {
      label: "洞察",
      icon: ActivityIcon,
      pathSuffix: "insights"
    },
    {
      label: "审批",
      icon: BookCheck,
      pathSuffix: "approval",
      badgeCount: pendingRequestsCount || undefined
    }
  ];

  const administrationItems: NavItem[] = [
    { label: "审计日志", icon: FileText, pathSuffix: "audit-logs" },
    { label: "设置", icon: Settings, pathSuffix: "settings", submenu: SM_SETTINGS_SUBMENU }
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

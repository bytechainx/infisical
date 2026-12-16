import { Database, LayoutDashboard, ListChecks, Settings, Shield, Variable } from "lucide-react";

import { ProjectNavList } from "./ProjectNavLink";
import { INFRA_MANAGER_ACCESS_CONTROL_SUBMENU } from "./submenus";
import type { NavItem, Submenu } from "./types";

export const InfraManagerNav = ({
  onSubmenuOpen
}: {
  onSubmenuOpen: (submenu: Submenu) => void;
}) => {
  const items: NavItem[] = [
    { label: "概览", icon: LayoutDashboard, pathSuffix: "overview" },
    { label: "运行", icon: ListChecks, pathSuffix: "runs" },
    { label: "状态", icon: Database, pathSuffix: "state" },
    { label: "变量", icon: Variable, pathSuffix: "variables" },
    {
      label: "访问控制",
      icon: Shield,
      pathSuffix: "access-management",
      activeMatch: /\/groups\/|\/members\/|\/roles\//,
      submenu: INFRA_MANAGER_ACCESS_CONTROL_SUBMENU
    },
    { label: "设置", icon: Settings, pathSuffix: "settings" }
  ];
  return <ProjectNavList items={items} onSubmenuOpen={onSubmenuOpen} />;
};

import {
  ClipboardList,
  FileText,
  FolderOpen,
  Radar,
  Shield,
  ShieldCheck,
  Video
} from "lucide-react";

import { SidebarCollapsibleGroup } from "@app/components/v3";
import { useGetPamAccessCapabilities, useGetPamAccessRequestCount } from "@app/hooks/api/pam";

import { ProjectNavList } from "./ProjectNavLink";
import type { NavItem, Submenu } from "./types";

export const PamNav = ({ onSubmenuOpen }: { onSubmenuOpen: (submenu: Submenu) => void }) => {
  const { data: capabilities } = useGetPamAccessCapabilities();
  const { data: accessRequestCount } = useGetPamAccessRequestCount();
  const isProductAdmin = Boolean(capabilities?.isProductAdmin);
  const canViewSessions = Boolean(capabilities?.canViewSessions);
  const canViewAuditLogs = Boolean(capabilities?.canViewAuditLogs);
  const isApprover = Boolean(accessRequestCount?.isApprover);
  const pendingCount = accessRequestCount?.pendingCount ?? 0;

  // Accounts is visible to all users - regular users see only their accessible accounts
  const accessItems: NavItem[] = [{ label: "账户", icon: FolderOpen, pathSuffix: "accounts" }];

  const manageItems: NavItem[] = [
    ...(isProductAdmin
      ? [{ label: "账户模板", icon: ClipboardList, pathSuffix: "templates" }]
      : []),
    ...(isProductAdmin ? [{ label: "发现", icon: Radar, pathSuffix: "discovery" }] : [])
  ];

  const monitorItems: NavItem[] = [
    ...(canViewSessions ? [{ label: "会话", icon: Video, pathSuffix: "sessions" }] : []),
    ...(isApprover
      ? [
          {
            label: "审批请求",
            icon: ShieldCheck,
            pathSuffix: "approval-requests",
            badgeCount: pendingCount,
            badgeVariant: "pam" as const
          }
        ]
      : []),
    ...(canViewAuditLogs ? [{ label: "审计日志", icon: FileText, pathSuffix: "audit-logs" }] : [])
  ];

  const configureItems: NavItem[] = [
    ...(isProductAdmin
      ? [
          {
            label: "访问控制",
            icon: Shield,
            pathSuffix: "access-management",
            activeMatch: /\/access-management|\/groups\/|\/identities\/|\/members\/|\/roles\//
          }
        ]
      : [])
  ];

  return (
    <>
      <ProjectNavList items={accessItems} onSubmenuOpen={onSubmenuOpen} />
      {manageItems.length > 0 && (
        <SidebarCollapsibleGroup label="管理">
          <ProjectNavList items={manageItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      )}
      {monitorItems.length > 0 && (
        <SidebarCollapsibleGroup label="监控">
          <ProjectNavList items={monitorItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      )}
      {configureItems.length > 0 && (
        <SidebarCollapsibleGroup label="配置">
          <ProjectNavList items={configureItems} onSubmenuOpen={onSubmenuOpen} />
        </SidebarCollapsibleGroup>
      )}
    </>
  );
};

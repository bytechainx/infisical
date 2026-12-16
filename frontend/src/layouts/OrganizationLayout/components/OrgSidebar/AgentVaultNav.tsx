import {
  BookOpenText,
  Braces,
  FileText,
  Globe,
  IdCard,
  Info,
  ListChecks,
  Plug,
  Package,
  Server,
  Settings,
  Shield,
  Webhook
} from "lucide-react";

import { useAgentVaultIntro } from "@app/components/agent-vault/AgentVaultIntro";
import { AgentVaultFreeUsageMeter } from "@app/components/agent-vault/FreeUsage";
import {
  SetupChecklist,
  useAgentVaultSetupProgress
} from "@app/components/agent-vault/SetupChecklist";
import {
  SidebarCollapsibleGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionAgentVaultHookActions,
  ProjectPermissionAuditLogsActions,
  ProjectPermissionIdentityActions,
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useProjectPermission,
  useSubscription,
  useProject
} from "@app/context";
import { canManageAgentVaultSkills } from "@app/helpers/agentVaultPermissions";
import { isAgentVaultSessionLogBlockedByPlan } from "@app/helpers/agentVaultSessionLogs";
import {
  useGetAgentVaultSessionLogHealth,
  useGetAgentVaultSessionLogSettings,
  useListAgentVaultVariables,
  useListGrantedAgentVaultServicesRequiringSetup
} from "@app/hooks/api/agentVault";

import { ProjectNavList } from "./ProjectNavLink";
import { AGENT_VAULT_SETTINGS_SUBMENU } from "./submenus";
import type { NavItem, Submenu } from "./types";

export const AgentVaultNav = ({ onSubmenuOpen }: { onSubmenuOpen: (submenu: Submenu) => void }) => {
  const { projectId } = useProject();
  const { permission } = useProjectPermission();
  const { setOpen: setIsIntroOpen } = useAgentVaultIntro();
  const canReadSessionLogSettings = permission.can(
    ProjectPermissionActions.Read,
    ProjectPermissionSub.Settings
  );
  const canReadMembers =
    permission.can(ProjectPermissionMemberActions.Read, ProjectPermissionSub.Member) ||
    permission.can(ProjectPermissionActions.Read, ProjectPermissionSub.Groups) ||
    permission.can(ProjectPermissionIdentityActions.Read, ProjectPermissionSub.Identity);
  const canReadAuditLogs = permission.can(
    ProjectPermissionAuditLogsActions.Read,
    ProjectPermissionSub.AuditLogs
  );
  const { data: sessionLogState } = useGetAgentVaultSessionLogSettings(
    projectId,
    canReadSessionLogSettings
  );
  const sessionLogSettings = sessionLogState?.settings ?? null;
  const { data: sessionLogHealth } = useGetAgentVaultSessionLogHealth(
    projectId,
    canReadSessionLogSettings
  );
  const { subscription } = useSubscription();
  // Services is where a member sets up their personal values. An admin can use any bundle, but the nav only nags about
  // services in the ones granted to them.
  const { data: grantedRequiringSetup } = useListGrantedAgentVaultServicesRequiringSetup(projectId);
  const needsSetup = Boolean(grantedRequiringSetup?.totalCount);
  // Variables are being retired, so the page shows only for someone who still has variables to look after.
  const { data: visibleVariables } = useListAgentVaultVariables(projectId, { limit: 1 });
  const hasVariables = Boolean(visibleVariables?.totalCount);
  const setupProgress = useAgentVaultSetupProgress();

  const accessItems: NavItem[] = [
    { label: "会话", icon: IdCard, pathSuffix: "sessions" },
    { label: "访问包", icon: Package, pathSuffix: "access-bundles" },
    {
      label: "服务",
      icon: Plug,
      pathSuffix: "services",
      alertVariant: needsSetup ? "warning" : undefined
    },
    { label: "变量", icon: Braces, pathSuffix: "variables", hidden: !hasVariables },
    {
      label: "技能",
      icon: BookOpenText,
      pathSuffix: "skills",
      hidden: !canManageAgentVaultSkills(permission)
    },
    {
      label: "钩子",
      icon: Webhook,
      pathSuffix: "hooks",
      hidden: !permission.can(
        ProjectPermissionAgentVaultHookActions.Read,
        ProjectPermissionSub.AgentVaultHooks
      )
    }
  ];

  const infrastructureItems: NavItem[] = [
    { label: "代理", icon: Server, pathSuffix: "proxies" },
    { label: "MCP 网关", icon: Globe, pathSuffix: "mcp-gateways" }
  ];

  let settingsAlert: NavItem["alertVariant"];
  if (sessionLogHealth?.connectionError) settingsAlert = "danger";
  else if (
    (sessionLogSettings && !sessionLogSettings.enabled) ||
    isAgentVaultSessionLogBlockedByPlan(sessionLogSettings, subscription)
  )
    settingsAlert = "warning";

  const administrationItems: NavItem[] = [
    {
      label: "访问控制",
      icon: Shield,
      pathSuffix: "access-management",
      activeMatch: /\/access-management|\/groups\/|\/identities\/|\/members\/|\/roles\//,
      hidden: !canReadMembers
    },
    { label: "审计日志", icon: FileText, pathSuffix: "audit-logs", hidden: !canReadAuditLogs },
    {
      label: "设置",
      icon: Settings,
      pathSuffix: "settings",
      alertVariant: canReadSessionLogSettings ? settingsAlert : undefined,
      // Without the session log settings only General is left, so the item goes straight to it instead of a submenu
      // with one entry.
      submenu: canReadSessionLogSettings ? AGENT_VAULT_SETTINGS_SUBMENU : undefined
    }
  ];

  return (
    <>
      <ProjectNavList items={accessItems} onSubmenuOpen={onSubmenuOpen} />
      <SidebarCollapsibleGroup label="基础设施">
        <ProjectNavList items={infrastructureItems} onSubmenuOpen={onSubmenuOpen} />
      </SidebarCollapsibleGroup>
      <SidebarCollapsibleGroup label="管理">
        <ProjectNavList items={administrationItems} onSubmenuOpen={onSubmenuOpen} />
      </SidebarCollapsibleGroup>
      <div className="mt-auto" />
      <SetupChecklist progress={setupProgress} />
      <AgentVaultFreeUsageMeter />
      <SidebarMenu>
        {setupProgress.canRestore && (
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="设置步骤"
              className="text-xs text-muted [&_svg]:size-3.5"
              onClick={setupProgress.restore}
            >
              <ListChecks className="mb-px" />
              <span>设置步骤</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            closeOnMobile
            tooltip="关于 Agent Vault"
            className="text-xs text-muted [&_svg]:size-3.5"
            onClick={() => setIsIntroOpen(true)}
          >
            <Info className="mb-px" />
            <span>关于 Agent Vault</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  );
};

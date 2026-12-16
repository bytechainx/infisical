import { useNavigate, useSearch } from "@tanstack/react-router";
import { ShieldIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@app/components/v3";
import {
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import { withProjectPermission } from "@app/hoc";
import { ProjectType } from "@app/hooks/api/projects/types";

import { GroupsTab } from "./components/GroupsTab";
import { IdentitiesTab } from "./components/IdentitiesTab";
import { MembersTab } from "./components/MembersTab";

export enum AgentVaultAccessControlTab {
  // "members" is the shared tab vocabulary (ProjectAccessControlTabs.Member) that both the access
  // request notification link and the member-details breadcrumb send; only the label says "Users".
  Users = "members",
  MachineIdentities = "identities",
  Groups = "groups"
}

const AgentVaultAccessControlTabs = () => {
  const { projectId } = useProject();
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();

  const selectedTab =
    useSearch({
      strict: false,
      select: (el) => (el as { selectedTab?: string })?.selectedTab
    }) || AgentVaultAccessControlTab.Users;

  const updateTab = (tab: string) => {
    navigate({
      to: "/organizations/$orgId/projects/agent-vault/$projectId/access-management",
      search: (prev) => ({ ...prev, selectedTab: tab }),
      params: { orgId: currentOrg.id, projectId }
    });
  };

  return (
    <Tabs value={selectedTab} onValueChange={updateTab}>
      <TabsList variant="av" aria-label="Agent Vault 访问控制部分">
        <TabsTrigger value={AgentVaultAccessControlTab.Users}>用户</TabsTrigger>
        <TabsTrigger value={AgentVaultAccessControlTab.MachineIdentities}>
          机器身份
        </TabsTrigger>
        <TabsTrigger value={AgentVaultAccessControlTab.Groups}>组</TabsTrigger>
      </TabsList>
      <TabsContent value={AgentVaultAccessControlTab.Users}>
        <MembersTab />
      </TabsContent>
      <TabsContent value={AgentVaultAccessControlTab.MachineIdentities}>
        <IdentitiesTab />
      </TabsContent>
      <TabsContent value={AgentVaultAccessControlTab.Groups}>
        <GroupsTab />
      </TabsContent>
    </Tabs>
  );
};

// Built at module scope: wrapping inside the render makes a new component type each pass, which
// remounts the tabs and replays the gate.
const AgentVaultAccessControlTabsWithPermission = withProjectPermission(
  AgentVaultAccessControlTabs,
  {
    action: ProjectPermissionMemberActions.Read,
    subject: ProjectPermissionSub.Member,
    accessRestrictedMode: "dialog"
  }
);

export const AgentVaultAccessControlPage = () => {
  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="访问控制" />
      <PageHeader
        scope={ProjectType.AgentVault}
        icon={ShieldIcon}
        title="访问控制"
        description="管理用户、机器身份和用户组的访问权限。"
      />
      <AgentVaultAccessControlTabsWithPermission />
    </div>
  );
};

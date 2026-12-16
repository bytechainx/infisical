import { useNavigate, useSearch } from "@tanstack/react-router";
import { BracesIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@app/components/v3";
import {
  ProjectPermissionAgentVaultVariableActions,
  ProjectPermissionSub,
  useOrganization,
  useProjectPermission,
  useProject
} from "@app/context";
import { AgentVaultVariableScope } from "@app/hooks/api/agentVault";
import { ProjectType } from "@app/hooks/api/projects/types";

import { VariablesCard } from "./components/VariablesCard";

// Without Read on global variables, a member sees only their personal ones, without tabs. Nobody can see anyone else's
// personal variables, admins included.
export const AgentVaultVariablesPage = () => {
  const { projectId } = useProject();
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const canReadGlobalVariables = permission.can(
    ProjectPermissionAgentVaultVariableActions.Read,
    ProjectPermissionSub.AgentVaultVariables
  );

  const selectedTab = useSearch({
    strict: false,
    select: (el) => (el as { selectedTab?: string })?.selectedTab
  });
  const tab =
    canReadGlobalVariables && selectedTab !== AgentVaultVariableScope.Personal
      ? AgentVaultVariableScope.Global
      : AgentVaultVariableScope.Personal;

  const updateTab = (value: string) => {
    navigate({
      to: "/organizations/$orgId/projects/agent-vault/$projectId/variables",
      search: (prev) => ({ ...prev, selectedTab: value }),
      params: { orgId: currentOrg.id, projectId }
    });
  };

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="变量" />

      <PageHeader
        scope={ProjectType.AgentVault}
        icon={BracesIcon}
        title="变量"
        description={
          tab === AgentVaultVariableScope.Personal
            ? "您自己的值。仅您本人可读取。"
            : "由此项目中的服务共享的登录信息和值。"
        }
      />
      {canReadGlobalVariables ? (
        <Tabs value={tab} onValueChange={updateTab}>
          <TabsList variant="av" aria-label="Agent Vault 变量列表">
            <TabsTrigger value={AgentVaultVariableScope.Global}>全局变量</TabsTrigger>
            <TabsTrigger value={AgentVaultVariableScope.Personal}>个人变量</TabsTrigger>
          </TabsList>
          <TabsContent value={AgentVaultVariableScope.Global}>
            <VariablesCard scope={AgentVaultVariableScope.Global} />
          </TabsContent>
          <TabsContent value={AgentVaultVariableScope.Personal}>
            <VariablesCard scope={AgentVaultVariableScope.Personal} />
          </TabsContent>
        </Tabs>
      ) : (
        <VariablesCard scope={AgentVaultVariableScope.Personal} />
      )}
    </div>
  );
};

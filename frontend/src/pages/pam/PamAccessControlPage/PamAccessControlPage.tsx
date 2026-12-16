import { useNavigate, useSearch } from "@tanstack/react-router";
import { Shield } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger } from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { useOrganization, useProject } from "@app/context";
import {
  useGetWorkspaceUsers,
  useListProjectIdentityMemberships,
  useListWorkspaceGroups
} from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";

import { GroupsTab } from "./components/GroupsTab";
import { IdentitiesTab } from "./components/IdentitiesTab";
import { MembersTab } from "./components/MembersTab";

export enum PamAccessControlTab {
  Members = "members",
  Groups = "groups",
  Identities = "identities"
}

export const PamAccessControlPage = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  const selectedTab =
    useSearch({
      strict: false,
      select: (el) => (el as { selectedTab?: string })?.selectedTab
    }) || PamAccessControlTab.Members;

  const { data: members = [] } = useGetWorkspaceUsers(currentProject.id);
  const { data: groups = [] } = useListWorkspaceGroups(currentProject.id);
  const { data: identitiesData } = useListProjectIdentityMemberships({
    projectId: currentProject.id,
    projectType: ProjectType.PAM
  });

  const updateTab = (tab: string) => {
    navigate({
      to: "/organizations/$orgId/pam/access-management",
      search: (prev) => ({ ...prev, selectedTab: tab }),
      params: { orgId: currentOrg.id }
    });
  };

  return (
    <div className="mx-auto mb-6 w-full max-w-8xl">
      <PageTitle title="访问控制" />
      <PageHeader
        scope={ProjectType.PAM}
        icon={Shield}
        title="访问控制"
        description="管理成员、用户组和身份。"
      />
      <Tabs value={selectedTab} onValueChange={updateTab}>
        <TabsList variant="pam" aria-label="PAM 访问控制分区">
          <TabsTrigger value={PamAccessControlTab.Members}>
            成员
            <Badge variant="pam">{members.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value={PamAccessControlTab.Groups}>
            组
            <Badge variant="pam">{groups.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value={PamAccessControlTab.Identities}>
            身份
            <Badge variant="pam">{identitiesData?.totalCount ?? 0}</Badge>
          </TabsTrigger>
        </TabsList>
        <TabsContent value={PamAccessControlTab.Members}>
          <MembersTab />
        </TabsContent>
        <TabsContent value={PamAccessControlTab.Groups}>
          <GroupsTab />
        </TabsContent>
        <TabsContent value={PamAccessControlTab.Identities}>
          <IdentitiesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

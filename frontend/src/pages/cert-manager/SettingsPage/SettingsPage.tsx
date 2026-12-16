import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub } from "@app/context";
import {
  ProjectPermissionAppConnectionActions,
  ProjectPermissionHsmConnectorActions
} from "@app/context/ProjectPermissionContext/types";
import { ProjectType } from "@app/hooks/api/projects/types";

import { AlertsTab } from "./components/AlertsTab";
import { AppConnectionsTab } from "./components/AppConnectionsTab";
import { CertificateCleanupTab } from "./components/CertificateCleanupTab";
import { HsmConnectorsTab } from "./components/HsmConnectorsTab";

export const SettingsPage = () => {
  const { orgId } = useParams({ strict: false });
  const search = useSearch({ strict: false }) as { selectedTab?: string };
  const navigate = useNavigate();
  const activeTab = search.selectedTab ?? "app-connections";

  return (
    <div className="flex h-full w-full justify-center bg-page text-foreground-inverse">
      <PageTitle title="设置" />
      <div className="flex w-full max-w-8xl flex-col">
        <PageHeader
          scope={ProjectType.CertificateManager}
          title="设置"
          description="配置应用连接、HSM 连接器、清理规则和告警。"
        />

        <Tabs
          value={activeTab}
          onValueChange={(v) =>
            navigate({
              to: "/organizations/$orgId/cert-manager/settings",
              params: { orgId: orgId ?? "" },
              search: { selectedTab: v }
            })
          }
        >
          <TabsList variant="project" aria-label="证书管理设置分区">
            <TabsTrigger value="app-connections">应用连接</TabsTrigger>
            <TabsTrigger value="hsm-connectors">HSM 连接器</TabsTrigger>
            <TabsTrigger value="cleanup">清理</TabsTrigger>
            <TabsTrigger value="alerts">告警</TabsTrigger>
          </TabsList>

          <TabsContent value="app-connections">
            <ProjectPermissionCan
              renderGuardBanner
              I={ProjectPermissionAppConnectionActions.Read}
              a={ProjectPermissionSub.AppConnections}
            >
              <AppConnectionsTab />
            </ProjectPermissionCan>
          </TabsContent>

          <TabsContent value="hsm-connectors">
            <ProjectPermissionCan
              renderGuardBanner
              I={ProjectPermissionHsmConnectorActions.Read}
              a={ProjectPermissionSub.HsmConnectors}
            >
              <HsmConnectorsTab />
            </ProjectPermissionCan>
          </TabsContent>

          <TabsContent value="cleanup">
            <CertificateCleanupTab />
          </TabsContent>

          <TabsContent value="alerts">
            <ProjectPermissionCan
              renderGuardBanner
              I={ProjectPermissionActions.Read}
              a={ProjectPermissionSub.PkiAlerts}
            >
              <AlertsTab />
            </ProjectPermissionCan>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

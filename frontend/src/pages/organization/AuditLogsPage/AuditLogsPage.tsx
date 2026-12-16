import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  LookingForOrgPageLink,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";

import { LogsSection } from "./components";
import { AuditLogSettingsTab } from "./components/AuditLogSettingsTab";
import { AuditLogStreamsTab } from "./components/AuditLogStreamTab";

enum AuditLogsPageTabs {
  AuditLogs = "audit-logs",
  Streams = "streams",
  Settings = "settings"
}

const AuditLogsTab = () => <LogsSection pageView />;

export const AuditLogsPage = () => {
  const navigate = useNavigate();
  const { isSubOrganization, currentOrg } = useOrganization();
  const { selectedTab } = useSearch({
    from: ROUTE_PATHS.Organization.AuditLogsPage.id
  });

  const tabs = [
    { key: AuditLogsPageTabs.AuditLogs, label: "审计日志", component: AuditLogsTab },
    {
      key: AuditLogsPageTabs.Streams,
      label: "外部日志流",
      component: AuditLogStreamsTab
    },
    { key: AuditLogsPageTabs.Settings, label: "设置", component: AuditLogSettingsTab }
  ];

  const activeTab = tabs.some((tab) => tab.key === selectedTab)
    ? selectedTab
    : AuditLogsPageTabs.AuditLogs;

  const updateSelectedTab = (tab: string) => {
    navigate({
      to: "/organizations/$orgId/audit-logs",
      params: { orgId: currentOrg.id },
      search: { selectedTab: tab }
    });
  };

  return (
    <div className="bg-page">
      <PageTitle title="审计日志" />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <div className="flex w-full justify-center bg-page pb-6 text-foreground-inverse">
        <div className="w-full max-w-8xl">
          <PageHeader
            scope={isSubOrganization ? "namespace" : "org"}
            title={`${isSubOrganization ? "Sub-Organization" : "Organization"} 审计日志`}
            description="供安全与合规团队监控信息访问的审计日志。"
          >
            <LookingForOrgPageLink page="auditLogs" target="root" />
          </PageHeader>
          <Tabs value={activeTab} onValueChange={updateSelectedTab}>
            <TabsList variant={isSubOrganization ? "sub-org" : "org"}>
              {tabs.map(({ key, label }) => (
                <TabsTrigger value={key} key={`tab-${key}`}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {tabs.map(({ key, component: Component }) => (
              <TabsContent value={key} key={`tab-panel-${key}`}>
                <Component />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
    </div>
  );
};

import { useEffect, useRef } from "react";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { Tooltip, TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { NATIVE_INTEGRATION_DEPRECATION_DATE } from "@app/const/nativeIntegrationDeprecation";

import { useProjectScope } from "../../access/project/scope";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { AppConnectionsTab } from "./app-connections";
import { DocsIntegrationsTab } from "./docs-integrations";
import { NativeIntegrationsTab } from "./native-integrations";
import { NATIVE_INTEGRATIONS_TAB, SECRET_SYNCS_TAB } from "./native-model";
import { SYNC_DOCS } from "./secret-syncs/model";
import { SecretSyncsTab } from "./secret-syncs/secret-syncs-tab";

const route = v4Path("/organizations/$orgId/projects/secret-management/$projectId/integrations/");
const path = v4Path("/organizations/$orgId/projects/secret-management/$projectId/integrations");

const APP_CONNECTIONS_TAB = "app-connections";

const documentationFor = (tab: string | undefined) => {
  if (tab === SECRET_SYNCS_TAB)
    return <DocumentationLink href={SYNC_DOCS} subject="secret syncs" />;
  if (tab === APP_CONNECTIONS_TAB)
    return (
      <DocumentationLink
        href="https://infisical.com/docs/integrations/app-connections/overview"
        subject="app connections"
      />
    );
  return null;
};

const IntegrationsPageContent = () => {
  const { orgId, projectId } = useProjectScope();
  const { selectedTab } = useSearch({ from: route });
  const navigate = useNavigate();
  const { data: project } = useV4Adapter("projectSettings").useProject(projectId);
  const native = useV4Adapter("projectIntegrations").useNativeIntegrations(projectId);
  const syncs = useV4Adapter("secrets").useSecretSyncs(projectId);
  const entryChecked = useRef(false);

  const select = (tab: string, replace = false) =>
    navigate({
      to: path,
      params: { orgId, projectId },
      search: { selectedTab: tab },
      replace
    });

  const integrationCount = native.data?.length ?? 0;
  const entryReady = !native.isPending && (selectedTab !== undefined || !syncs.isPending);

  useEffect(() => {
    if (entryChecked.current || !entryReady) return;
    entryChecked.current = true;
    if (!selectedTab) {
      if (syncs.data?.length) select(SECRET_SYNCS_TAB, true);
      else select(integrationCount ? NATIVE_INTEGRATIONS_TAB : APP_CONNECTIONS_TAB, true);
      return;
    }
    if (selectedTab === NATIVE_INTEGRATIONS_TAB && !integrationCount)
      select(APP_CONNECTIONS_TAB, true);
  }, [entryReady]);

  if (!entryChecked.current && !entryReady)
    return <Loader size="page" label="正在加载集成" />;

  const showNative = integrationCount > 0 || selectedTab === NATIVE_INTEGRATIONS_TAB;
  const tabs = [
    { value: APP_CONNECTIONS_TAB, label: "应用连接" },
    { value: SECRET_SYNCS_TAB, label: "密钥同步" },
    { value: "framework-integrations", label: "框架集成" },
    { value: "infrastructure-integrations", label: "基础设施集成" },
    ...(showNative
      ? [
          {
            value: NATIVE_INTEGRATIONS_TAB,
            label: (
              <Tooltip
                content={`将于 ${NATIVE_INTEGRATION_DEPRECATION_DATE} 停用。请迁移至密钥同步。`}
              >
                <Inline gap={4} align="center" wrap={false}>
                  原生集成
                  <Icon name="alert" size="var(--cipher-size-icon-small)" aria-label="正在停用" />
                </Inline>
              </Tooltip>
            )
          }
        ]
      : [])
  ];
  const activeTab = tabs.some((tab) => tab.value === selectedTab)
    ? selectedTab
    : APP_CONNECTIONS_TAB;

  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          title="集成"
          badges={documentationFor(activeTab)}
          tabs={
            <Tabs
              label="集成分区"
              value={activeTab}
              onValueChange={(next) => select(next)}
              tabs={tabs.map((tab) => ({ ...tab, content: null }))}
            />
          }
        />
        {activeTab === NATIVE_INTEGRATIONS_TAB && (
          <NativeIntegrationsTab
            orgId={orgId}
            projectId={projectId}
            environments={project?.environments ?? []}
          />
        )}
        {activeTab === APP_CONNECTIONS_TAB && (
          <AppConnectionsTab orgId={orgId} projectId={projectId} />
        )}
        {activeTab === "framework-integrations" && <DocsIntegrationsTab kind="frameworks" />}
        {activeTab === "infrastructure-integrations" && (
          <DocsIntegrationsTab kind="infrastructure" />
        )}
        {activeTab === SECRET_SYNCS_TAB && (
          <SecretSyncsTab
            orgId={orgId}
            projectId={projectId}
            environments={project?.environments ?? []}
          />
        )}
      </Stack>
    </TooltipProvider>
  );
};

export const IntegrationsPage = () => (
  <>
    <PageTitle title="集成" />
    <IntegrationsPageContent />
  </>
);

import { useEffect, useState } from "react";

import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  DocumentationLinkBadge,
  PageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { useListWorkspacePkiAlerts } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { PkiAlertsV2Page } from "@app/views/PkiAlertsV2Page";

import { PkiDocsUrls } from "../pki-docs-urls";
import { PkiAlertsSection, PkiCollectionSection } from "./components";

export const AlertingPage = () => {
  const { currentProject } = useProject();
  const [selectedTab, setSelectedTab] = useState("rule-based");
  const [tabsOrientation, setTabsOrientation] = useState<"horizontal" | "vertical">(() =>
    window.matchMedia("(min-width: 80rem)").matches ? "vertical" : "horizontal"
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 80rem)");
    const updateOrientation = () =>
      setTabsOrientation(mediaQuery.matches ? "vertical" : "horizontal");

    mediaQuery.addEventListener("change", updateOrientation);

    return () => mediaQuery.removeEventListener("change", updateOrientation);
  }, []);

  const { data: v1AlertsData } = useListWorkspacePkiAlerts({
    projectId: currentProject?.id || ""
  });

  const hasV1Alerts = v1AlertsData?.alerts && v1AlertsData.alerts.length > 0;

  return (
    <div className="mx-auto flex h-full flex-col justify-between bg-page text-foreground-inverse">
      <PageTitle title="告警" />
      <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
        <PageHeader
          scope={ProjectType.CertificateManager}
          title={
            <span className="inline-flex items-center gap-x-2">
              告警
              <span className="mt-0.5">
                <DocumentationLinkBadge href={PkiDocsUrls.applications.alerting.overview} />
              </span>
            </span>
          }
          description="配置即将过期证书和 CA 的告警，以保障安全与合规。"
        />
        <ProjectPermissionCan
          renderGuardBanner
          I={ProjectPermissionActions.Read}
          a={ProjectPermissionSub.PkiAlerts}
        >
          {!hasV1Alerts ? (
            <div>
              <PkiAlertsV2Page hideContainer />
            </div>
          ) : (
            <Tabs orientation={tabsOrientation} value={selectedTab} onValueChange={setSelectedTab}>
              <TabsList variant="project" aria-label="告警部分">
                <TabsTrigger value="rule-based">证书告警</TabsTrigger>
                <TabsTrigger value="legacy">集合告警（旧版）</TabsTrigger>
              </TabsList>

              <TabsContent value="rule-based">
                <PkiAlertsV2Page />
              </TabsContent>

              <TabsContent value="legacy">
                <div className="space-y-6">
                  <PkiAlertsSection />
                  <PkiCollectionSection />
                </div>
              </TabsContent>
            </Tabs>
          )}
        </ProjectPermissionCan>
      </div>
    </div>
  );
};

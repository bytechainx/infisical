import { Link, useSearch } from "@tanstack/react-router";
import { InfoIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  AlertDescription,
  AlertTitle,
  DismissableAlert,
  LookingForOrgPageLink,
  PageHeader
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useSubscription } from "@app/context";

import { OrgEncryptionTab } from "../OrgEncryptionTab";
import { OrgGeneralTab } from "../OrgGeneralTab";
import { OrgSecurityTab } from "../OrgSecurityTab";
import { OrgSubOrgsTab } from "../OrgSubOrgsTab";

export const OrgTabGroup = () => {
  const search = useSearch({
    from: ROUTE_PATHS.Organization.SettingsPage.id
  });
  const { currentOrg, isSubOrganization } = useOrganization();
  const { subscription } = useSubscription();

  const tabs = [
    {
      name: "General",
      key: "tab-org-general",
      component: OrgGeneralTab,
      description: isSubOrganization
        ? "更新您子组织的名称及其他常规设置。"
        : "更新您组织的名称、事件联系人及其他常规设置。"
    },
    {
      name: "Security",
      key: "tab-org-security",
      component: OrgSecurityTab,
      description:
        "为您的组织配置身份验证要求和访问令牌限制。",
      isHidden: isSubOrganization
    },
    {
      name: "Encryption",
      key: "tab-org-encryption",
      component: OrgEncryptionTab,
      description: `配置用于加密您${isSubOrganization ? "sub-" : ""}组织数据的密钥管理系统 (KMS)。`
    },
    {
      name: "Sub Organizations",
      key: "tab-sub-organizations",
      component: OrgSubOrgsTab,
      description: "创建并管理子组织以隔离团队、环境和数据。",
      isHidden: isSubOrganization,
      requiresFeature: !subscription?.subOrganization
    }
  ];

  const visibleTabs = tabs.filter((el) => !el.isHidden);
  const defaultTab = visibleTabs.find((item) => !item.requiresFeature)?.key ?? visibleTabs[0].key;
  const selectedTab = search.selectedTab
    ? (visibleTabs.find((item) => item.key === search.selectedTab && !item.requiresFeature)?.key ??
      defaultTab)
    : defaultTab;
  const activeTab = visibleTabs.find((item) => item.key === selectedTab);
  const ActiveTabComponent = activeTab?.component;
  const selectedTabName = activeTab?.name;
  const settingsTitle = `${isSubOrganization ? "Sub-Organization" : "Organization"} Settings`;
  const pageTitle = selectedTabName ? `${selectedTabName} - ${settingsTitle}` : settingsTitle;

  return (
    <div className="flex w-full flex-col">
      <PageTitle title={pageTitle} />
      <PageHeader
        scope={isSubOrganization ? "namespace" : "org"}
        description={
          activeTab?.description ??
          `配置${isSubOrganization ? "sub-" : ""}组织范围的设置`
        }
        title={selectedTabName ?? settingsTitle}
      >
        <LookingForOrgPageLink page="settings" target="root" />
      </PageHeader>
      <div className="flex flex-col gap-6">
        {selectedTab === "tab-org-general" && (
          <DismissableAlert variant="info" actionKey="org_general_settings_moved_banner_dismissed">
            <InfoIcon />
            <AlertTitle>部分设置已移动</AlertTitle>
            <AlertDescription>
              <p>
                审计日志流现已移至{" "}
                <Link
                  to="/organizations/$orgId/audit-logs"
                  params={{ orgId: currentOrg.id }}
                  search={{ selectedTab: "streams" }}
                  className="underline hover:opacity-80"
                >
                  审计日志
                </Link>
                ，而工作流集成、OAuth 应用和外部迁移已移至{" "}
                <Link
                  to="/organizations/$orgId/integrations"
                  params={{ orgId: currentOrg.id }}
                  className="underline hover:opacity-80"
                >
                  集成
                </Link>
                .
              </p>
            </AlertDescription>
          </DismissableAlert>
        )}
        {ActiveTabComponent && <ActiveTabComponent />}
      </div>
    </div>
  );
};

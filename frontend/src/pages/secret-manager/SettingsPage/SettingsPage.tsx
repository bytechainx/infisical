import { useTranslation } from "react-i18next";
import { useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { LookingForOrgPageLink } from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import { useProject } from "@app/context";
import { ProjectType, ProjectVersion } from "@app/hooks/api/projects/types";
import { ProjectGeneralTab } from "@app/pages/project/SettingsPage/components/ProjectGeneralTab";

import { EncryptionTab } from "./components/EncryptionTab";
import { EnvironmentsTab } from "./components/EnvironmentsTab";
import { PoliciesTab } from "./components/PoliciesTab";
import { TagsTab } from "./components/TagsTab";
import { WebhooksTab } from "./components/WebhooksTab";
import { WorkflowIntegrationTab } from "./components/WorkflowIntegrationSection";

export const SettingsPage = () => {
  const { t } = useTranslation();
  const { currentProject } = useProject();

  const { selectedTab } = useSearch({
    from: ROUTE_PATHS.SecretManager.SettingsPage.id
  });

  const tabs = [
    {
      name: "General",
      description: "管理您的项目名称、审计日志保留期和删除保护。",
      key: "tab-project-general",
      Component: ProjectGeneralTab
    },
    {
      name: "Environments",
      description:
        "定义密钥所在的环境，例如开发环境、预发布环境和生产环境。",
      key: "tab-secret-environments",
      Component: EnvironmentsTab
    },
    {
      name: "Tags",
      description: "使用标签整理密钥，使其更易于查找和治理。",
      key: "tab-secret-tags",
      Component: TagsTab
    },
    {
      name: "Policies",
      description:
        "配置校验规则、保留策略、跨项目共享以及其他管理本项目密钥的行为。",
      key: "tab-secret-policies",
      Component: PoliciesTab
    },
    {
      name: "Encryption",
      description: "选择用于加密此项目数据的密钥管理系统。",
      key: "tab-project-encryption",
      isHidden: currentProject?.version !== ProjectVersion.V3,
      Component: EncryptionTab
    },
    {
      name: "Workflow Integrations",
      description: "连接 Slack 和 Microsoft Teams 以支持审批和通知工作流。",
      key: "tab-workflow-integrations",
      Component: WorkflowIntegrationTab
    },
    {
      name: "Webhooks",
      description: "管理在密钥变更时通知外部服务的 Webhook。",
      key: "tab-project-webhooks",
      Component: WebhooksTab
    }
  ];

  const visibleTabs = tabs.filter((tab) => !tab.isHidden);
  const activeTab =
    visibleTabs.find((tab) => tab.key === selectedTab) ??
    visibleTabs.find((tab) => tab.key === "tab-project-general") ??
    visibleTabs[0];
  const baseTitle = t("settings.project.title");
  const pageTitle = activeTab ? `${activeTab.name} - ${baseTitle}` : baseTitle;
  const ActiveTabComponent = activeTab?.Component;

  return (
    <div className="flex h-full w-full justify-center bg-page text-foreground-inverse">
      <PageTitle title={pageTitle} />
      <div className="w-full max-w-8xl">
        <PageHeader
          scope={ProjectType.SecretManager}
          title={activeTab?.name ?? baseTitle}
          description={activeTab?.description}
        >
          <LookingForOrgPageLink page="settings" />
        </PageHeader>
        <div className="grow rounded-br-md rounded-bl-md pb-5 outline-hidden xl:overflow-x-hidden xl:pb-0">
          {ActiveTabComponent ? <ActiveTabComponent /> : null}
        </div>
      </div>
    </div>
  );
};

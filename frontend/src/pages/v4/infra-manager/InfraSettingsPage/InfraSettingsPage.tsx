import { useSearch } from "@tanstack/react-router";

import { useProjectScope } from "../../access/project/scope";
import { ProjectGeneralSettings } from "../../project/SettingsPage/general";
import { ProjectSettingsLayout } from "../../project/SettingsPage/layout";
import { infraHref } from "../resources/shared";
import { ExecutionSettings } from "./execution";
import { VersionControlSettings } from "./version-control";

export const InfraSettingsPage = () => {
  const { selectedTab, connectionId } = useSearch({
    from: "/v4/organizations/$orgId/projects/infra-management/$projectId/settings"
  });
  const { orgId, projectId } = useProjectScope();
  return (
    <ProjectSettingsLayout
      key={projectId}
      tabs={[
        {
          key: "tab-execution",
          name: "Execution",
          description: "此项目运行所使用的网关和引擎。",
          Body: ExecutionSettings
        },
        {
          key: "tab-version-control",
          name: "Version control",
          description:
            "存放此项目配置的仓库，以及其运行任务执行的操作。",
          Body: VersionControlSettings
        },
        { key: "tab-project-general", name: "General", Body: ProjectGeneralSettings }
      ]}
      selectedTab={selectedTab ?? (connectionId ? "tab-version-control" : "tab-execution")}
      generalHref={infraHref(orgId, projectId, "/settings?selectedTab=tab-project-general")}
    />
  );
};

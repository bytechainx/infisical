import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import {
  GitLabDataSourceScope,
  TGitLabDataSource
} from "@app/hooks/api/secretScanningV2/types/gitlab-data-source";

type Props = {
  dataSource: TGitLabDataSource;
};

export const GitLabDataSourceConfigDisplay = ({ dataSource }: Props) => {
  const { config } = dataSource;

  if (config.scope === GitLabDataSourceScope.Project) {
    const { projectName, projectId } = config;
    return (
      <>
        <Detail>
          <DetailLabel>范围</DetailLabel>
          <DetailValue className="capitalize">{config.scope}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>项目</DetailLabel>
          <DetailValue>{projectName || projectId}</DetailValue>
        </Detail>
      </>
    );
  }

  return (
    <Detail>
      <DetailLabel>组</DetailLabel>
      <DetailValue>
        {config.scope === GitLabDataSourceScope.Group
          ? config.groupName || config.groupId
          : "无（所有可访问的项目）"}
      </DetailValue>
    </Detail>
  );
};

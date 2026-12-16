import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { GitLabSyncScope, TGitLabSync } from "@app/hooks/api/secretSyncs/types/gitlab-sync";

type Props = {
  secretSync: TGitLabSync;
};

export const GitLabSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: {
      targetEnvironment,
      shouldProtectSecrets,
      shouldMaskSecrets,
      shouldHideSecrets
    }
  } = secretSync;

  return (
    <>
      {secretSync.destinationConfig.scope === GitLabSyncScope.Project && (
        <>
          <Detail>
            <DetailLabel>项目名称</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.projectName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>项目 ID</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.projectId}</DetailValue>
          </Detail>
        </>
      )}
      {secretSync.destinationConfig.scope === GitLabSyncScope.Group && (
        <>
          <Detail>
            <DetailLabel>用户组名称</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.groupName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>用户组 ID</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.groupId}</DetailValue>
          </Detail>
        </>
      )}
      {targetEnvironment && (
        <Detail>
          <DetailLabel>环境</DetailLabel>
          <DetailValue>{targetEnvironment}</DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>保护密钥</DetailLabel>
        <DetailValue>{shouldProtectSecrets ? "是" : "否"}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>掩码密钥</DetailLabel>
        <DetailValue>{shouldMaskSecrets ? "是" : "否"}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>隐藏密钥</DetailLabel>
        <DetailValue>{shouldHideSecrets ? "是" : "否"}</DetailValue>
      </Detail>
    </>
  );
};

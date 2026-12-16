import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { GitLabSyncScope } from "@app/hooks/api/secretSyncs/types/gitlab-sync";

export const GitLabSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.GitLab }>();
  const projectName = watch("destinationConfig.projectName");
  const targetEnvironment = watch("destinationConfig.targetEnvironment");
  const groupName = watch("destinationConfig.groupName");
  const scope = watch("destinationConfig.scope");
  const shouldProtectSecrets = watch("destinationConfig.shouldProtectSecrets");
  const shouldMaskSecrets = watch("destinationConfig.shouldMaskSecrets");
  const shouldHideSecrets = watch("destinationConfig.shouldHideSecrets");

  return (
    <>
      <Detail>
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{scope}</DetailValue>
      </Detail>
      {scope === GitLabSyncScope.Project && (
        <Detail>
          <DetailLabel>项目名称</DetailLabel>
          <DetailValue>{projectName}</DetailValue>
        </Detail>
      )}
      {scope === GitLabSyncScope.Group && (
        <Detail>
          <DetailLabel>用户组名称</DetailLabel>
          <DetailValue>{groupName}</DetailValue>
        </Detail>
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

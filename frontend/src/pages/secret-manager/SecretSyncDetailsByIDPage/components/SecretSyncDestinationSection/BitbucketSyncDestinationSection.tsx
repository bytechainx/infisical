import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TBitbucketSync } from "@app/hooks/api/secretSyncs/types/bitbucket-sync";

type Props = {
  secretSync: TBitbucketSync;
};

export const BitbucketSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { workspaceSlug, repositorySlug, environmentId }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>工作区</DetailLabel>
        <DetailValue>{workspaceSlug}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>仓库</DetailLabel>
        <DetailValue>{repositorySlug}</DetailValue>
      </Detail>
      {environmentId && (
        <Detail>
          <DetailLabel>部署环境</DetailLabel>
          <DetailValue>{environmentId}</DetailValue>
        </Detail>
      )}
    </>
  );
};

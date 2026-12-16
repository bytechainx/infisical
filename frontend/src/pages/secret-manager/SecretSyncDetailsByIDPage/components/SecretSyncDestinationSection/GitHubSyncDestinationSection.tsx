import { ReactNode } from "react";
import { InfoIcon } from "lucide-react";

import { GitHubSyncSelectedRepositoriesTooltipContent } from "@app/components/secret-syncs/github";
import {
  Detail,
  DetailLabel,
  DetailValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { getGitHubSyncSecretTypeName } from "@app/helpers/secretSyncs";
import {
  GitHubSyncScope,
  GitHubSyncVisibility,
  TGitHubSync
} from "@app/hooks/api/secretSyncs/types/github-sync";

type Props = {
  secretSync: TGitHubSync;
};

export const GitHubSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  let Components: ReactNode;
  switch (destinationConfig.scope) {
    case GitHubSyncScope.Organization:
      Components = (
        <>
          <Detail>
            <DetailLabel>组织</DetailLabel>
            <DetailValue>{destinationConfig.org}</DetailValue>
          </Detail>
          <Detail className="capitalize">
            <DetailLabel>可见性</DetailLabel>
            <DetailValue>{destinationConfig.visibility} 代码仓库</DetailValue>
          </Detail>
          {destinationConfig.visibility === GitHubSyncVisibility.Selected && (
            <Detail>
              <DetailLabel>已选仓库</DetailLabel>
              <DetailValue>
                {destinationConfig.selectedRepositoryIds?.length ?? 0} 代码仓库
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InfoIcon className="ml-1 inline size-3 text-label-secondary" />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <GitHubSyncSelectedRepositoriesTooltipContent secretSync={secretSync} />
                  </TooltipContent>
                </Tooltip>
              </DetailValue>
            </Detail>
          )}
        </>
      );
      break;
    case GitHubSyncScope.Repository:
      Components = (
        <Detail>
          <DetailLabel>仓库</DetailLabel>
          <DetailValue>
            {destinationConfig.owner}/{destinationConfig.repo}
          </DetailValue>
        </Detail>
      );
      break;
    case GitHubSyncScope.RepositoryEnvironment:
      Components = (
        <>
          <Detail>
            <DetailLabel>仓库</DetailLabel>
            <DetailValue>
              {destinationConfig.owner}/{destinationConfig.repo}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>环境</DetailLabel>
            <DetailValue>{destinationConfig.env}</DetailValue>
          </Detail>
        </>
      );
      break;
    default:
      throw new Error(
        `Uhandled GitHub Sync Destination Section Scope ${secretSync.destinationConfig.scope}`
      );
  }

  return (
    <>
      <Detail>
        <DetailLabel>密钥类型</DetailLabel>
        <DetailValue>{getGitHubSyncSecretTypeName(destinationConfig.secretType)}</DetailValue>
      </Detail>
      <Detail className="capitalize">
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{destinationConfig.scope.replace("-", " ")}</DetailValue>
      </Detail>
      {Components}
    </>
  );
};

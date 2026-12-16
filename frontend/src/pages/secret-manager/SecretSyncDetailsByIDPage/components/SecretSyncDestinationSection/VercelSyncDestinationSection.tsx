import { ReactNode, useMemo } from "react";

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { useVercelConnectionListOrganizations } from "@app/hooks/api/appConnections/vercel";
import {
  TVercelSync,
  VercelEnvironmentType,
  VercelSyncScope
} from "@app/hooks/api/secretSyncs/types/vercel-sync";

type Props = {
  secretSync: TVercelSync;
};

export const VercelSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  const { data: teams } = useVercelConnectionListOrganizations(
    secretSync.connection.id,
    undefined,
    {
      enabled: secretSync.destinationConfig.scope === VercelSyncScope.Team
    }
  );

  const selectedTeam = useMemo(() => {
    if (secretSync.destinationConfig.scope !== VercelSyncScope.Team) return undefined;

    return teams?.find((team) => team.id === secretSync.destinationConfig.teamId);
  }, [teams, secretSync.destinationConfig.teamId]);

  const selectedProjects = useMemo(() => {
    if (secretSync.destinationConfig.scope !== VercelSyncScope.Team) return undefined;

    return secretSync.destinationConfig.targetProjects?.map((projectId) =>
      selectedTeam?.apps.find((app) => app.id === projectId)
    );
  }, [selectedTeam, secretSync.destinationConfig]);

  if (destinationConfig.scope === VercelSyncScope.Team) {
    return (
      <>
        <Detail>
          <DetailLabel>范围</DetailLabel>
          <DetailValue>团队</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>Vercel 团队</DetailLabel>
          <DetailValue>{selectedTeam?.name}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>目标环境</DetailLabel>
          <DetailValue>
            {destinationConfig.targetEnvironments?.length
              ? destinationConfig.targetEnvironments
                  .map((env) => env.charAt(0).toUpperCase() + env.slice(1))
                  .join(", ")
              : "无"}
          </DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>所有自定义环境</DetailLabel>
          <DetailValue>{destinationConfig.applyToAllCustomEnvironments ? "是" : "否"}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>目标项目</DetailLabel>
          <DetailValue>{selectedProjects?.map((project) => project?.name).join(", ")}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>敏感</DetailLabel>
          <DetailValue>{destinationConfig.sensitive ? "是" : "否"}</DetailValue>
        </Detail>
      </>
    );
  }

  let Components: ReactNode;
  if (destinationConfig.env === VercelEnvironmentType.Preview && destinationConfig.branch) {
    Components = (
      <>
        <Detail>
          <DetailLabel>范围</DetailLabel>
          <DetailValue>项目</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>Vercel 项目</DetailLabel>
          <DetailValue>{destinationConfig.appName || destinationConfig.app}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>环境</DetailLabel>
          <DetailValue>{destinationConfig.env}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>预览分支</DetailLabel>
          <DetailValue>{destinationConfig.branch}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>敏感</DetailLabel>
          <DetailValue>{destinationConfig.sensitive ? "是" : "否"}</DetailValue>
        </Detail>
      </>
    );
  } else {
    Components = (
      <>
        <Detail>
          <DetailLabel>范围</DetailLabel>
          <DetailValue>项目</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>Vercel 项目</DetailLabel>
          <DetailValue>{destinationConfig.appName || destinationConfig.app}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>环境</DetailLabel>
          <DetailValue>{destinationConfig.env}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>敏感</DetailLabel>
          <DetailValue>{destinationConfig.sensitive ? "是" : "否"}</DetailValue>
        </Detail>
      </>
    );
  }

  return Components;
};

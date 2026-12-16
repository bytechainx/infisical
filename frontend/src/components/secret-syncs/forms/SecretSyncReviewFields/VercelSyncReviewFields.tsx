/* eslint-disable react/jsx-no-useless-fragment */
import { useMemo } from "react";
import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { useVercelConnectionListOrganizations } from "@app/hooks/api/appConnections/vercel";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import {
  VercelEnvironmentType,
  VercelSyncScope
} from "@app/hooks/api/secretSyncs/types/vercel-sync";

export const VercelSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Vercel }>();
  const envId = watch("destinationConfig.env");
  const branchId = watch("destinationConfig.branch");
  const appName = watch("destinationConfig.appName");
  const scope = watch("destinationConfig.scope");
  const teamId = watch("destinationConfig.teamId");
  const targetEnvironments = watch("destinationConfig.targetEnvironments");
  const applyToAllCustomEnvironments = watch("destinationConfig.applyToAllCustomEnvironments");
  const targetProjects = watch("destinationConfig.targetProjects");
  const sensitive = watch("destinationConfig.sensitive");
  const connectionId = watch("connection.id");

  const { data: teams } = useVercelConnectionListOrganizations(connectionId, undefined, {
    enabled: scope === VercelSyncScope.Team
  });

  const selectedTeam = useMemo(() => {
    if (scope !== VercelSyncScope.Team) return undefined;

    return teams?.find((team) => team.id === teamId);
  }, [teams, teamId]);

  const selectedProjects = useMemo(() => {
    if (scope !== VercelSyncScope.Team) return undefined;

    return targetProjects?.map((projectId) =>
      selectedTeam?.apps.find((app) => app.id === projectId)
    );
  }, [selectedTeam, targetProjects]);

  return (
    <>
      {scope === VercelSyncScope.Team ? (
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
            {targetEnvironments?.length ? (
              <DetailValue>
                {targetEnvironments
                  .map((env: string) => env.charAt(0).toUpperCase() + env.slice(1))
                  .join(", ")}
              </DetailValue>
            ) : (
              <DetailValue className="text-muted">—</DetailValue>
            )}
          </Detail>
          <Detail>
            <DetailLabel>所有自定义环境</DetailLabel>
            <DetailValue>{applyToAllCustomEnvironments ? "是" : "否"}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>目标项目</DetailLabel>
            <DetailValue>
              {selectedProjects?.map((project) => project?.name).join(", ")}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>敏感</DetailLabel>
            <DetailValue>{sensitive ? "是" : "否"}</DetailValue>
          </Detail>
        </>
      ) : (
        <>
          <Detail>
            <DetailLabel>范围</DetailLabel>
            <DetailValue>项目</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>Vercel 项目</DetailLabel>
            <DetailValue>{appName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>环境</DetailLabel>
            <DetailValue>{envId}</DetailValue>
          </Detail>
          {envId === VercelEnvironmentType.Preview && branchId && (
            <Detail>
              <DetailLabel>预览分支</DetailLabel>
              <DetailValue>{branchId}</DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>敏感</DetailLabel>
            <DetailValue>{sensitive ? "是" : "否"}</DetailValue>
          </Detail>
        </>
      )}
    </>
  );
};

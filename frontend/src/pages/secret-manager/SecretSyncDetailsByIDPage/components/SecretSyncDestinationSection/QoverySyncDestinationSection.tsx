import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TQoverySync } from "@app/hooks/api/secretSyncs/types/qovery-sync";

type Props = {
  secretSync: TQoverySync;
};

export const QoverySyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { organizationName, projectName, environmentId, environmentName }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>组织</DetailLabel>
        <DetailValue>{organizationName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>项目</DetailLabel>
        <DetailValue>{projectName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{environmentId ? `环境 (${environmentName})` : "项目"}</DetailValue>
      </Detail>
    </>
  );
};

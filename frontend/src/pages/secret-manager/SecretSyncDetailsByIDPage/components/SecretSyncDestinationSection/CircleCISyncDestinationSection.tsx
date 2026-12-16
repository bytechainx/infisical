import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TCircleCISync } from "@app/hooks/api/secretSyncs/types/circleci-sync";

type Props = {
  secretSync: TCircleCISync;
};

export const CircleCISyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { orgName, projectName }
  } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>组织</DetailLabel>
        <DetailValue>{orgName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>项目</DetailLabel>
        <DetailValue>{projectName}</DetailValue>
      </Detail>
    </>
  );
};

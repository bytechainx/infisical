import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TBuildkiteSync } from "@app/hooks/api/secretSyncs/types/buildkite-sync";

type Props = {
  secretSync: TBuildkiteSync;
};

export const BuildkiteSyncDestinationSection = ({ secretSync }: Props) => {
  const { organizationSlug, clusterName, pipelines } = secretSync.destinationConfig;

  return (
    <>
      <Detail>
        <DetailLabel>组织</DetailLabel>
        <DetailValue>{organizationSlug}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>集群</DetailLabel>
        <DetailValue>{clusterName}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>流水线</DetailLabel>
        <DetailValue>
          {pipelines?.length ? pipelines.map(({ name }) => name).join(", ") : "未选择"}
        </DetailValue>
      </Detail>
    </>
  );
};

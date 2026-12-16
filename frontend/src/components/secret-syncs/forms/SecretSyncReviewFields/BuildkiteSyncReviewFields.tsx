import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";

export const BuildkiteSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Buildkite }>();
  const { organizationSlug, clusterName, pipelines } = watch("destinationConfig");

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

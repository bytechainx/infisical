import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TerraformCloudSyncScope } from "@app/hooks/api/appConnections/terraform-cloud";
import { SecretSync } from "@app/hooks/api/secretSyncs";

export const TerraformCloudSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.TerraformCloud }>();
  const orgId = watch("destinationConfig.org");
  const variableSetName = watch("destinationConfig.variableSetName");
  const workspaceName = watch("destinationConfig.workspaceName");
  const scope = watch("destinationConfig.scope");
  const category = watch("destinationConfig.category");

  return (
    <>
      <Detail>
        <DetailLabel>组织</DetailLabel>
        <DetailValue>{orgId}</DetailValue>
      </Detail>
      {scope === TerraformCloudSyncScope.VariableSet && (
        <Detail>
          <DetailLabel>变量集</DetailLabel>
          <DetailValue>{variableSetName}</DetailValue>
        </Detail>
      )}
      {scope === TerraformCloudSyncScope.Workspace && (
        <Detail>
          <DetailLabel>工作区</DetailLabel>
          <DetailValue>{workspaceName}</DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>分类</DetailLabel>
        <DetailValue>{category}</DetailValue>
      </Detail>
    </>
  );
};

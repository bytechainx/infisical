import { useFormContext } from "react-hook-form";

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { QoveryVariableType } from "@app/hooks/api/secretSyncs/types/qovery-sync";

import { TSecretSyncForm } from "../schemas";

export const QoverySyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Qovery }>();

  const organizationName = watch("destinationConfig.organizationName");
  const projectName = watch("destinationConfig.projectName");
  const environmentId = watch("destinationConfig.environmentId");
  const environmentName = watch("destinationConfig.environmentName");
  const variableType = watch("destinationConfig.variableType");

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
      <Detail>
        <DetailLabel>变量类型</DetailLabel>
        <DetailValue>
          {variableType === QoveryVariableType.Variable
            ? "环境变量"
            : "环境密钥"}
        </DetailValue>
      </Detail>
    </>
  );
};

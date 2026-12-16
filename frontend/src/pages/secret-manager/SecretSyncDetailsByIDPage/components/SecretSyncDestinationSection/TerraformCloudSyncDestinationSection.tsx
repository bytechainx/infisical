import { ReactNode } from "react";

import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TerraformCloudSyncCategory } from "@app/hooks/api/appConnections/terraform-cloud";
import {
  TerraformCloudSyncScope,
  TTerraformCloudSync
} from "@app/hooks/api/secretSyncs/types/terraform-cloud-sync";

type Props = {
  secretSync: TTerraformCloudSync;
};

export const TerraformCloudSyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  let Components: ReactNode;
  switch (destinationConfig.scope) {
    case TerraformCloudSyncScope.VariableSet:
      Components = (
        <>
          <Detail>
            <DetailLabel>组织</DetailLabel>
            <DetailValue>{destinationConfig.org}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>变量集</DetailLabel>
            <DetailValue>{destinationConfig.variableSetName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>分类</DetailLabel>
            <DetailValue>
              {Object.keys(TerraformCloudSyncCategory).find(
                (key) =>
                  TerraformCloudSyncCategory[key as keyof typeof TerraformCloudSyncCategory] ===
                  destinationConfig.category
              )}
            </DetailValue>
          </Detail>
        </>
      );
      break;
    case TerraformCloudSyncScope.Workspace:
      Components = (
        <>
          <Detail>
            <DetailLabel>组织</DetailLabel>
            <DetailValue>{destinationConfig.org}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>工作区</DetailLabel>
            <DetailValue>{destinationConfig.workspaceName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>分类</DetailLabel>
            <DetailValue>
              {Object.keys(TerraformCloudSyncCategory).find(
                (key) =>
                  TerraformCloudSyncCategory[key as keyof typeof TerraformCloudSyncCategory] ===
                  destinationConfig.category
              )}
            </DetailValue>
          </Detail>
        </>
      );
      break;
    default:
      throw new Error(
        `Unhandled Terraform Cloud Sync Destination Section Scope ${secretSync.destinationConfig.scope}`
      );
  }

  return (
    <>
      <Detail className="capitalize">
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{destinationConfig.scope.replace("-", " ")}</DetailValue>
      </Detail>
      {Components}
    </>
  );
};

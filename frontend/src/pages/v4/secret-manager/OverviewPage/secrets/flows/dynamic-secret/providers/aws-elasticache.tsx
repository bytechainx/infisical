import {
  awsElastiCacheCreateFormSchema,
  awsElastiCacheEditFormSchema,
  getAwsElastiCacheCreateDefaultValues,
  getAwsElastiCacheCreatePayload,
  getAwsElastiCacheEditDefaultValues,
  getAwsElastiCacheEditPayload,
  type TAwsElastiCacheCreateValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/awsManagedStoresContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { buildStatementFields, ProviderFields, ProviderGroup, StatementAccordion } from "../fields";
import { defineFlowProvider } from "../types";

const connectionFields = [
  {
    name: "inputs.clusterName",
    type: "text",
    label: "集群名称",
    placeholder: "my-elasticache-cluster",
    layout: "half"
  },
  {
    name: "inputs.region",
    type: "text",
    label: "区域",
    placeholder: "us-east-1",
    layout: "half"
  },
  {
    name: "inputs.accessKeyId",
    type: "text",
    label: "访问密钥 ID",
    placeholder: "AKIA...",
    layout: "half"
  },
  {
    name: "inputs.secretAccessKey",
    type: "secret",
    label: "密钥访问密钥",
    placeholder: "输入私有访问密钥",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TAwsElastiCacheCreateValues>[];

const statementFields = buildStatementFields<TAwsElastiCacheCreateValues>({
  includeRenew: false,
  creationRows: 4
});

function AwsElastiCacheFields() {
  return (
    <>
      <ProviderGroup id="aws-managed-store-connection" presentation="panel">
        <ProviderFields fields={connectionFields} />
      </ProviderGroup>
      <StatementAccordion title="修改 ElastiCache 语句" fields={statementFields} />
    </>
  );
}

export const awsElastiCacheFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.AwsElastiCache,
  label: "AWS ElastiCache",
  schema: awsElastiCacheCreateFormSchema,
  getDefaultValues: getAwsElastiCacheCreateDefaultValues,
  toPayload: getAwsElastiCacheCreatePayload,
  Renderer: AwsElastiCacheFields,
  submitLabel: "Submit",
  edit: {
    schema: awsElastiCacheEditFormSchema,
    getDefaultValues: getAwsElastiCacheEditDefaultValues,
    toPayload: getAwsElastiCacheEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

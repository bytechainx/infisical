import {
  getSnowflakeCreateDefaultValues,
  getSnowflakeCreatePayload,
  getSnowflakeEditDefaultValues,
  getSnowflakeEditPayload,
  snowflakeCreateFormSchema,
  snowflakeEditFormSchema,
  type TSnowflakeCreateFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/snowflakeContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { buildStatementFields, ProviderFields, ProviderGroup, StatementAccordion } from "../fields";
import { defineFlowProvider } from "../types";

const connectionFields = [
  {
    name: "inputs.accountId",
    type: "text",
    label: "账户标识符",
    placeholder: "my-account",
    layout: "half"
  },
  {
    name: "inputs.orgId",
    type: "text",
    label: "组织标识符",
    placeholder: "my-organization",
    layout: "half"
  },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "INFISICAL_USER",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "编程访问令牌",
    placeholder: "输入编程访问令牌",
    description:
      "用户密码同样可用，但 Snowflake 正在逐步淘汰密码身份验证。",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TSnowflakeCreateFormValues>[];

const advancedFields = buildStatementFields<TSnowflakeCreateFormValues>();

function SnowflakeFields() {
  return (
    <>
      <ProviderGroup id="snowflake-connection" presentation="panel">
        <ProviderFields fields={connectionFields} />
      </ProviderGroup>
      <StatementAccordion title="修改 SQL 语句" fields={advancedFields} />
    </>
  );
}

export const snowflakeFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Snowflake,
  label: "Snowflake",
  schema: snowflakeCreateFormSchema,
  getDefaultValues: getSnowflakeCreateDefaultValues,
  toPayload: getSnowflakeCreatePayload,
  Renderer: SnowflakeFields,
  submitLabel: "Submit",
  edit: {
    schema: snowflakeEditFormSchema,
    getDefaultValues: getSnowflakeEditDefaultValues,
    toPayload: getSnowflakeEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

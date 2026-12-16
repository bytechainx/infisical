import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { buildStatementFields, StatementAccordion } from "../shared";
import { defineDynamicSecretProvider } from "../types";
import {
  getSnowflakeCreateDefaultValues,
  getSnowflakeCreatePayload,
  getSnowflakeEditDefaultValues,
  getSnowflakeEditPayload,
  SNOWFLAKE_CUSTOM_RENDERER_REASONS,
  snowflakeCreateFormSchema,
  snowflakeEditFormSchema
} from "./snowflakeContract";

const snowflakeConnectionFields = [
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
      "用于向 Snowflake 进行身份验证的编程访问令牌。目前仍支持用户密码，但 Snowflake 正逐步淘汰密码验证方式。",
    autoComplete: "new-password",
    layout: "half"
  }
] as const;

const snowflakeAdvancedFields = buildStatementFields();

const SnowflakeFields = () => (
  <>
    <DynamicSecretProviderGroup id="snowflake-connection" presentation="panel">
      <DynamicSecretProviderFields fields={snowflakeConnectionFields} />
    </DynamicSecretProviderGroup>
    <StatementAccordion title="修改 SQL 语句" fields={snowflakeAdvancedFields} />
  </>
);

export const snowflakeDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Snowflake,
  label: "Snowflake",
  customRenderer: {
    reasons: SNOWFLAKE_CUSTOM_RENDERER_REASONS,
    Component: SnowflakeFields
  },
  create: {
    schema: snowflakeCreateFormSchema,
    getDefaultValues: getSnowflakeCreateDefaultValues,
    toPayload: getSnowflakeCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: snowflakeEditFormSchema,
    getDefaultValues: getSnowflakeEditDefaultValues,
    toPayload: getSnowflakeEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

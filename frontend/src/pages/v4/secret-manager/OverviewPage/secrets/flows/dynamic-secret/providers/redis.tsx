import {
  getRedisCreateDefaultValues,
  getRedisCreatePayload,
  getRedisEditDefaultValues,
  getRedisEditPayload,
  redisCreateFormSchema,
  redisEditFormSchema,
  type TRedisCreateFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/redisContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import {
  buildStatementFields,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField,
  StatementAccordion
} from "../fields";
import { defineFlowProvider } from "../types";

const redisConnectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "redis.example.com",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", layout: "half" },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "default",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "密码",
    placeholder: "输入 Redis 密码",
    description: "如果您的 Redis 实例受密码保护，则此项为必填项。",
    autoComplete: "new-password",
    isOptional: true,
    layout: "half"
  },
  {
    name: "inputs.ca",
    type: "secret",
    label: "CA (SSL)",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TRedisCreateFormValues>[];

const redisStatementFields = buildStatementFields<TRedisCreateFormValues>();

function RedisFields() {
  return (
    <>
      <ProviderGroup id="redis-connection" presentation="panel">
        <ProviderFields fields={redisConnectionFields} />
        <SslRejectUnauthorizedField<TRedisCreateFormValues> fallbackChecked={false} />
      </ProviderGroup>
      <StatementAccordion title="修改 Redis 语句" fields={redisStatementFields} />
    </>
  );
}

export const redisFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Redis,
  label: "Redis",
  schema: redisCreateFormSchema,
  getDefaultValues: getRedisCreateDefaultValues,
  toPayload: getRedisCreatePayload,
  Renderer: RedisFields,
  submitLabel: "Submit",
  edit: {
    schema: redisEditFormSchema,
    getDefaultValues: getRedisEditDefaultValues,
    toPayload: getRedisEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

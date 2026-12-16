import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  clickHouseCreateFormSchema,
  clickHouseEditFormSchema,
  getClickHouseCreateDefaultValues,
  getClickHouseCreatePayload,
  getClickHouseEditDefaultValues,
  getClickHouseEditPayload,
  type TClickHouseFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/clickHouseContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import { fieldError, ProviderFields, ProviderGroup } from "../fields";
import { defineFlowProvider } from "../types";

const connectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "https://your-host.clickhouse.cloud",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", layout: "half" },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "default",
    autoComplete: "off",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "密码",
    placeholder: "输入数据库密码",
    autoComplete: "new-password",
    layout: "half"
  },
  { name: "inputs.database", type: "text", label: "数据库", placeholder: "default" },
  {
    name: "inputs.ca",
    type: "secret",
    label: "CA (SSL)",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    description: "自签名证书需要此项。",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TClickHouseFormValues>[];

const statementFields = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: "{{randomUsername}}"
  },
  { name: "inputs.creationStatement", type: "textarea", label: "创建语句", rows: 3 },
  { name: "inputs.revocationStatement", type: "textarea", label: "撤销语句", rows: 3 },
  { name: "inputs.renewStatement", type: "textarea", label: "续订声明", rows: 3 }
] satisfies readonly TDynamicSecretProviderField<TClickHouseFormValues>[];

const passwordRequirementFields = [
  { name: "inputs.passwordRequirements.length", type: "number", label: "密码长度" },
  {
    name: "inputs.passwordRequirements.required.lowercase",
    type: "number",
    label: "小写字母数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.uppercase",
    type: "number",
    label: "大写字母数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.digits",
    type: "number",
    label: "数字位数",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.symbols",
    type: "number",
    label: "符号数量",
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.allowedSymbols",
    type: "text",
    label: "允许的符号",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TClickHouseFormValues>[];

const ClickHouseMetadataFields = () => {
  const { control } = useFormContext<TClickHouseFormValues>();
  const metadata = useFieldArray({ control, name: "metadata" });
  const addEntry = (
    <Button
      variant="outline"
      type="button"
      size="sm"
      icon="plus"
      onClick={() => metadata.append({ key: "", value: "" })}
    >
      添加条目
    </Button>
  );
  return (
    <ProviderGroup id="clickhouse-metadata" surface title="元数据">
      {metadata.fields.length === 0 ? (
        <Empty size="sm">
          <EmptyHeader>
            <EmptyTitle>暂无元数据条目</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>{addEntry}</EmptyContent>
        </Empty>
      ) : (
        <Stack gap={12}>
          {metadata.fields.map(({ id }, index) => (
            <div key={id} className="flex items-end gap-3">
              <div className="grid flex-1 grid-cols-2 gap-3">
                <Controller
                  control={control}
                  name={`metadata.${index}.key`}
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="密钥" error={fieldError(error)}>
                      <Input {...field} invalid={Boolean(error)} />
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name={`metadata.${index}.value`}
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="值" optional error={fieldError(error)}>
                      <Input {...field} invalid={Boolean(error)} />
                    </Field>
                  )}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                icon="trash"
                iconOnly
                aria-label={`移除元数据条目 ${index + 1}`}
                onClick={() => metadata.remove(index)}
              />
            </div>
          ))}
          <div>{addEntry}</div>
        </Stack>
      )}
    </ProviderGroup>
  );
};

const ClickHouseFields = () => {
  const { control, setValue, watch } = useFormContext<TClickHouseFormValues>();
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  return (
    <>
      <ProviderGroup id="clickhouse-connection">
        <Controller
          control={control}
          name="inputs.gatewayId"
          render={({ fieldState: { error } }) => (
            <Field wide label="网关" error={fieldError(error)}>
              <GatewayPicker
                label="网关"
                invalid={Boolean(error)}
                value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
                  setValue("inputs.gatewayId", nextId ?? undefined, { shouldDirty: true });
                  setValue("inputs.gatewayPoolId", nextPoolId ?? undefined, {
                    shouldDirty: true
                  });
                }}
              />
            </Field>
          )}
        />
        <ProviderFields fields={connectionFields} />
      </ProviderGroup>

      <ProviderGroup
        id="clickhouse-statements"
        presentation="collapse"
        title="修改 SQL 语句"
      >
        <ProviderFields fields={statementFields} />
      </ProviderGroup>

      <ProviderGroup
        id="clickhouse-password"
        presentation="collapse"
        title="密码配置（可选）"
      >
        <ProviderFields fields={passwordRequirementFields} />
      </ProviderGroup>

      <ClickHouseMetadataFields />
    </>
  );
};

export const clickHouseFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Clickhouse,
  label: "ClickHouse",
  schema: clickHouseCreateFormSchema,
  getDefaultValues: getClickHouseCreateDefaultValues,
  toPayload: getClickHouseCreatePayload,
  Renderer: ClickHouseFields,
  submitLabel: "Submit",
  edit: {
    schema: clickHouseEditFormSchema,
    getDefaultValues: getClickHouseEditDefaultValues,
    toPayload: getClickHouseEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

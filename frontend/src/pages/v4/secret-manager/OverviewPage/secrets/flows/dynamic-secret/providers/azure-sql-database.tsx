import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  azureSqlCreateFormSchema,
  azureSqlEditFormSchema,
  getAzureSqlCreateDefaultValues,
  getAzureSqlCreatePayload,
  getAzureSqlEditDefaultValues,
  getAzureSqlEditPayload,
  normalizeAzureSqlGatewayValueForMode,
  type TAzureSqlCreateValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/azureSqlDatabaseContract";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/schemas";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import {
  fieldError,
  numberInput,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField
} from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const scalarFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "server.database.windows.net"
  },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "database-admin",
    layout: "half"
  },
  {
    name: "inputs.database",
    type: "text",
    label: "数据库",
    placeholder: "app-db",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TAzureSqlCreateValues>[];

const caFields = [
  {
    name: "inputs.ca",
    type: "secret",
    label: "CA (SSL)",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TAzureSqlCreateValues>[];

const statementFields = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  },
  {
    name: "inputs.masterCreationStatement",
    type: "textarea",
    label: "主创建语句",
    rows: 3
  },
  {
    name: "inputs.creationStatement",
    type: "textarea",
    label: "创建语句",
    rows: 3
  },
  {
    name: "inputs.revocationStatement",
    type: "textarea",
    label: "撤销语句",
    rows: 3
  },
  {
    name: "inputs.renewStatement",
    type: "textarea",
    label: "续订声明",
    description: "用户名和过期时间均为动态预配。",
    isOptional: true,
    rows: 3
  }
] satisfies readonly TDynamicSecretProviderField<TAzureSqlCreateValues>[];

const countFields = [
  ["lowercase", "Lowercase Count"],
  ["uppercase", "Uppercase Count"],
  ["digits", "Digit Count"],
  ["symbols", "Symbol Count"]
] as const;

const AzureSqlMetadataFields = () => {
  const { control } = useFormContext<TAzureSqlCreateValues>();
  const metadata = useFieldArray({ control, name: "metadata" });
  return (
    <ProviderGroup id="azure-sql-metadata" surface title="元数据">
      <Stack gap={12}>
        {metadata.fields.map(({ id }, index) => (
          <div key={id} className="flex items-end gap-3">
            <div className="grid flex-1 grid-cols-2 gap-3">
              {(["key", "value"] as const).map((key) => (
                <Controller
                  key={key}
                  control={control}
                  name={`metadata.${index}.${key}`}
                  render={({ field, fieldState: { error } }) => (
                    <Field
                      wide
                      label={key === "key" ? "密钥" : "值"}
                      optional={key === "value"}
                      error={fieldError(error)}
                    >
                      <Input {...field} invalid={Boolean(error)} />
                    </Field>
                  )}
                />
              ))}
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
        <div>
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            onClick={() => metadata.append({ key: "", value: "" })}
          >
            添加元数据
          </Button>
        </div>
      </Stack>
    </ProviderGroup>
  );
};

const AzureSqlPasswordRequirements = () => {
  const { control } = useFormContext<TAzureSqlCreateValues>();
  return (
    <div className="grid grid-cols-2 gap-4">
      <Controller
        control={control}
        name="inputs.passwordRequirements.length"
        render={({ field, fieldState: { error } }) => (
          <Field wide label="密码长度" error={fieldError(error)}>
            <Input
              ref={field.ref}
              name={field.name}
              type="number"
              min={1}
              max={250}
              value={field.value ?? ""}
              invalid={Boolean(error)}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(numberInput(event.currentTarget.value))}
            />
          </Field>
        )}
      />
      {countFields.map(([key, label]) => (
        <Controller
          key={key}
          control={control}
          name={`inputs.passwordRequirements.required.${key}`}
          render={({ field, fieldState: { error } }) => (
            <Field wide label={label} error={fieldError(error)}>
              <Input
                ref={field.ref}
                name={field.name}
                type="number"
                min={0}
                value={field.value ?? ""}
                invalid={Boolean(error)}
                onBlur={field.onBlur}
                onChange={(event) => field.onChange(numberInput(event.currentTarget.value))}
              />
            </Field>
          )}
        />
      ))}
      <Controller
        control={control}
        name="inputs.passwordRequirements.allowedSymbols"
        render={({ field, fieldState: { error } }) => (
          <Field
            wide
            className="col-span-2"
            label="密码中使用的符号"
            description="默认：-_.~!*"
            error={fieldError(error)}
          >
            <Input {...field} value={field.value ?? ""} invalid={Boolean(error)} />
          </Field>
        )}
      />
    </div>
  );
};

const AzureSqlFields = ({ mode }: Pick<DynamicSecretRendererProps, "mode">) => {
  const { control, setValue, watch } = useFormContext<TAzureSqlCreateValues>();
  const sslEnabled = watch("inputs.sslEnabled");
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  return (
    <>
      <ProviderGroup id="azure-sql-connection">
        <Controller
          control={control}
          name="inputs.gatewayId"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="网关" error={fieldError(error)}>
              <GatewayPicker
                label="网关"
                invalid={Boolean(error)}
                value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
                  field.onChange(normalizeAzureSqlGatewayValueForMode(mode, nextId));
                  setValue(
                    "inputs.gatewayPoolId",
                    normalizeAzureSqlGatewayValueForMode(mode, nextPoolId) ?? undefined,
                    { shouldDirty: true }
                  );
                }}
              />
            </Field>
          )}
        />
        <ProviderFields fields={scalarFields} />
        <Controller
          control={control}
          name="inputs.port"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="端口" error={fieldError(error)}>
              <Input
                ref={field.ref}
                name={field.name}
                type="number"
                value={field.value ?? ""}
                invalid={Boolean(error)}
                onBlur={field.onBlur}
                onChange={(event) => field.onChange(numberInput(event.currentTarget.value))}
              />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.password"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="密码" error={fieldError(error)}>
              <Input
                {...field}
                type="password"
                value={field.value ?? ""}
                placeholder="输入数据库密码"
                invalid={Boolean(error)}
              />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.sslEnabled"
          render={({ field }) => (
            <Switch
              ref={field.ref}
              layout="row"
              label="启用 SSL"
              checked={field.value ?? false}
              onBlur={field.onBlur}
              onCheckedChange={field.onChange}
            />
          )}
        />
        {sslEnabled && (
          <>
            <ProviderFields fields={caFields} />
            <SslRejectUnauthorizedField<TAzureSqlCreateValues> />
          </>
        )}
      </ProviderGroup>

      <AzureSqlMetadataFields />

      <ProviderGroup
        id="azure-sql-statements"
        presentation="collapse"
        title="语句与用户名模板"
      >
        <ProviderFields fields={statementFields} />
      </ProviderGroup>

      <ProviderGroup
        id="azure-sql-password"
        presentation="collapse"
        title="密码配置（可选）"
      >
        <AzureSqlPasswordRequirements />
      </ProviderGroup>
    </>
  );
};

export const azureSqlDatabaseFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.AzureSqlDatabase,
  label: "Azure SQL Database",
  schema: azureSqlCreateFormSchema,
  getDefaultValues: getAzureSqlCreateDefaultValues,
  toPayload: getAzureSqlCreatePayload,
  Renderer: AzureSqlFields,
  submitLabel: "Submit",
  edit: {
    schema: azureSqlEditFormSchema,
    getDefaultValues: getAzureSqlEditDefaultValues,
    toPayload: getAzureSqlEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

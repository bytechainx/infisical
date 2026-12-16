import { Controller, type Path, useFormContext } from "react-hook-form";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLegend,
  FieldSet
} from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  getSqlClientResetValues,
  getSqlDatabaseCreateDefaultValues,
  getSqlDatabaseCreatePayload,
  getSqlDatabaseEditDefaultValues,
  getSqlDatabaseEditPayload,
  normalizeSqlGatewayValueForMode,
  sqlDatabaseCreateFormSchema,
  sqlDatabaseEditFormSchema,
  type TSqlDatabaseFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/sqlDatabaseContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders, SqlProviders } from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import {
  fieldError,
  MetadataFields,
  numberInput,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField,
  usernameTemplateFieldDefinition
} from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const sqlConnectionFields = [
  { name: "inputs.host", type: "text", label: "主机", placeholder: "db.example.com" },
  {
    name: "inputs.username",
    type: "text",
    label: "用户",
    placeholder: "postgres",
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
  {
    name: "inputs.database",
    type: "text",
    label: "数据库名称",
    placeholder: "app_db",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TSqlDatabaseFormValues>[];

const sqlStatementFields = [
  {
    name: "inputs.creationStatement",
    type: "textarea",
    label: "创建语句",
    description: "用户名、密码和过期时间均动态预配。",
    rows: 3
  },
  {
    name: "inputs.revocationStatement",
    type: "textarea",
    label: "撤销语句",
    description: "用户名由系统动态预配。",
    rows: 3
  },
  {
    name: "inputs.renewStatement",
    type: "textarea",
    label: "续订声明",
    description: "用户名和过期时间均为动态预配。",
    rows: 3
  }
] satisfies readonly TDynamicSecretProviderField<TSqlDatabaseFormValues>[];

type NumericRequirement = "length" | "lowercase" | "uppercase" | "digits" | "symbols";

const requirementLabels: Record<NumericRequirement, string> = {
  length: "Password Length",
  lowercase: "Lowercase Count",
  uppercase: "Uppercase Count",
  digits: "Digit Count",
  symbols: "Symbol Count"
};

const SqlPasswordNumberField = ({ fieldName }: { fieldName: NumericRequirement }) => {
  const { control } = useFormContext<TSqlDatabaseFormValues>();
  const isLength = fieldName === "length";
  const name: Path<TSqlDatabaseFormValues> = isLength
    ? "inputs.passwordRequirements.length"
    : `inputs.passwordRequirements.required.${fieldName}`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field wide label={requirementLabels[fieldName]} error={fieldError(error)}>
          <Input
            ref={field.ref}
            name={field.name}
            type="number"
            min={isLength ? 1 : 0}
            max={isLength ? 250 : undefined}
            value={field.value ?? ""}
            invalid={Boolean(error)}
            onBlur={field.onBlur}
            onChange={(event) => field.onChange(numberInput(event.currentTarget.value))}
          />
        </Field>
      )}
    />
  );
};

const SqlPasswordConfiguration = () => {
  const { control, formState, watch } = useFormContext<TSqlDatabaseFormValues>();
  const required = watch("inputs.passwordRequirements.required");
  const length = watch("inputs.passwordRequirements.length") ?? 0;
  const total = Object.values(required ?? {}).reduce((sum, count) => sum + Number(count || 0), 0);
  const requirementsError = (
    formState.errors.inputs?.passwordRequirements as { message?: string } | undefined
  )?.message;
  const totalCopy = `Total required characters: ${total} ${total > length ? `(exceeds length of ${length})` : ""}`;

  return (
    <ProviderGroup
      id="sql-password-config"
      presentation="collapse"
      title="密码配置（可选）"
    >
      <SqlPasswordNumberField fieldName="length" />
      <FieldSet>
        <FieldLegend>所需最少字符数</FieldLegend>
        {total > length ? (
          <FieldError>{totalCopy}</FieldError>
        ) : (
          <FieldDescription>{totalCopy}</FieldDescription>
        )}
        <div className="grid grid-cols-2 gap-4">
          <SqlPasswordNumberField fieldName="lowercase" />
          <SqlPasswordNumberField fieldName="uppercase" />
          <SqlPasswordNumberField fieldName="digits" />
          <SqlPasswordNumberField fieldName="symbols" />
        </div>
        {requirementsError && <FieldError>{requirementsError}</FieldError>}
      </FieldSet>
      <Controller
        control={control}
        name="inputs.passwordRequirements.allowedSymbols"
        render={({ field, fieldState: { error } }) => (
          <Field
            wide
            label="密码中使用的符号"
            description="默认：-_.~!*"
            error={fieldError(error)}
          >
            <Input
              {...field}
              value={field.value ?? ""}
              placeholder="-_.~!*"
              invalid={Boolean(error)}
            />
          </Field>
        )}
      />
    </ProviderGroup>
  );
};

const SqlDatabaseFields = ({ mode }: Pick<DynamicSecretRendererProps, "mode">) => {
  const { control, setValue, watch } = useFormContext<TSqlDatabaseFormValues>();
  const selectedClient = watch("inputs.client") ?? SqlProviders.Postgres;
  const gatewayPoolId = watch("inputs.gatewayPoolId");

  return (
    <>
      <ProviderGroup id="sql-database-connection">
        <Controller
          control={control}
          name="inputs.gatewayId"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="网关" error={fieldError(error)}>
              <GatewayPicker
                label="网关"
                invalid={Boolean(error)}
                value={{ gatewayId: field.value ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId, gatewayPoolId: nextGatewayPoolId }) => {
                  field.onChange(normalizeSqlGatewayValueForMode(mode, gatewayId));
                  setValue(
                    "inputs.gatewayPoolId",
                    normalizeSqlGatewayValueForMode(mode, nextGatewayPoolId),
                    { shouldDirty: true }
                  );
                }}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="inputs.client"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="服务" error={fieldError(error)}>
              <Select
                value={field.value ?? SqlProviders.Postgres}
                disabled={mode === "edit"}
                invalid={Boolean(error)}
                options={[
                  { value: SqlProviders.Postgres, label: "PostgreSQL" },
                  { value: SqlProviders.MySql, label: "MySQL" },
                  { value: SqlProviders.Oracle, label: "Oracle" },
                  { value: SqlProviders.MsSQL, label: "Microsoft SQL Server" }
                ]}
                onValueChange={(value) => {
                  if (!value || value === field.value) return;
                  const client = value as SqlProviders;
                  field.onChange(client);
                  const resetValues = getSqlClientResetValues(client);
                  setValue("inputs.creationStatement", resetValues.creationStatement);
                  setValue("inputs.renewStatement", resetValues.renewStatement);
                  setValue("inputs.revocationStatement", resetValues.revocationStatement);
                  setValue("inputs.port", resetValues.port);
                  setValue("inputs.passwordRequirements.length", resetValues.passwordLength);
                }}
              />
            </Field>
          )}
        />

        <div className="grid grid-cols-5 gap-3">
          <div className="col-span-4">
            <ProviderFields fields={sqlConnectionFields.slice(0, 1)} />
          </div>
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
        </div>
        <ProviderFields fields={sqlConnectionFields.slice(1)} />

        {selectedClient === SqlProviders.MsSQL && (
          <Controller
            control={control}
            name="inputs.sslEnabled"
            render={({ field, fieldState: { error } }) => (
              <Stack gap={4}>
                <Switch
                  ref={field.ref}
                  layout="row"
                  label="加密连接 (SSL)"
                  checked={field.value ?? false}
                  onBlur={field.onBlur}
                  onCheckedChange={field.onChange}
                  aria-invalid={Boolean(error) || undefined}
                />
                {fieldError(error) && <FieldError>{fieldError(error)}</FieldError>}
              </Stack>
            )}
          />
        )}

        <Controller
          control={control}
          name="inputs.ca"
          render={({ field, fieldState: { error } }) => (
            <Field wide label="CA (SSL)" optional error={fieldError(error)}>
              <Textarea {...field} value={field.value ?? ""} />
            </Field>
          )}
        />

        <SslRejectUnauthorizedField<TSqlDatabaseFormValues> description="拒绝非由所提供 CA 签名的服务器证书。若使用自签名证书，请关闭此项。" />
      </ProviderGroup>

      <MetadataFields id="sql-metadata" />
      <ProviderGroup
        id="sql-statements"
        presentation="collapse"
        title="创建、吊销与续期语句（可选）"
      >
        <ProviderFields<TSqlDatabaseFormValues> fields={[usernameTemplateFieldDefinition]} />
        <ProviderFields fields={sqlStatementFields} />
      </ProviderGroup>
      <SqlPasswordConfiguration />
    </>
  );
};

export const sqlDatabaseFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.SqlDatabase,
  label: "SQL 数据库",
  schema: sqlDatabaseCreateFormSchema,
  getDefaultValues: getSqlDatabaseCreateDefaultValues,
  toPayload: getSqlDatabaseCreatePayload,
  Renderer: SqlDatabaseFields,
  submitLabel: "Submit",
  edit: {
    schema: sqlDatabaseEditFormSchema,
    getDefaultValues: getSqlDatabaseEditDefaultValues,
    toPayload: getSqlDatabaseEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

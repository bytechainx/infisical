import { useState } from "react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { InfoIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { VaultSqlDatabaseImportModal } from "@app/components/external-migrations";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import { ValidationRuleOverrideNotice } from "@app/components/secret-validation/ValidationRuleOverrideNotice";
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { SecretInput } from "@app/components/v3/platform/SecretInput";
import { ProjectPermissionSub, useProject } from "@app/context";
import { OrgPermissionSubjects } from "@app/context/OrgPermissionContext";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { useCanUseProjectAppConnectionImport } from "@app/hooks";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { DynamicSecretProviders, SqlProviders } from "@app/hooks/api/dynamicSecret/types";
import type { VaultDatabaseRole } from "@app/hooks/api/migration/types";
import {
  DynamicSecretRuleProvider,
  SecretValidationRuleType
} from "@app/hooks/api/secretValidationRules";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { parseDynamicSecretProviderNumberInput } from "../scalarValues";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderRendererProps
} from "../types";
import {
  getSqlClientResetValues,
  getSqlDatabaseCreateDefaultValues,
  getSqlDatabaseCreatePayload,
  getSqlDatabaseEditDefaultValues,
  getSqlDatabaseEditPayload,
  getSqlDatabaseVaultImportValues,
  normalizeSqlGatewayValueForMode,
  SQL_DATABASE_CUSTOM_RENDERER_REASONS,
  sqlDatabaseCreateFormSchema,
  sqlDatabaseEditFormSchema,
  TSqlDatabaseFormValues
} from "./sqlDatabaseContract";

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

const usernameTemplateField = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  }
] satisfies readonly TDynamicSecretProviderField<TSqlDatabaseFormValues>[];

const SqlVaultImport = ({ onImport }: { onImport: (role: VaultDatabaseRole) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { projectId } = useProject();
  const canUseAppConnectionImport = useCanUseProjectAppConnectionImport(
    ProjectPermissionSub.Secrets
  );
  const { data: vaultAppConnections = [] } = useListAvailableAppConnections(
    AppConnection.HCVault,
    projectId,
    { enabled: canUseAppConnectionImport }
  );

  if (!canUseAppConnectionImport || vaultAppConnections.length === 0) return null;

  return (
    <>
      <Alert variant="info">
        <InfoIcon />
        <AlertDescription>
          <span>从 HashiCorp Vault 加载值。</span>
          <AlertAction>
            <Button type="button" size="sm" variant="info" onClick={() => setIsOpen(true)}>
              <img src="/images/integrations/Vault.png" alt="" className="size-4" />
              从 Vault 加载
            </Button>
          </AlertAction>
        </AlertDescription>
      </Alert>
      <VaultSqlDatabaseImportModal
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        appConnections={vaultAppConnections}
        onImport={onImport}
      />
    </>
  );
};

const SqlMetadataFields = () => {
  const { control } = useFormContext<TSqlDatabaseFormValues>();
  const metadataFields = useFieldArray({ control, name: "metadata" });

  return (
    <DynamicSecretProviderGroup id="sql-metadata" presentation="panel" surface title="元数据">
      {metadataFields.fields.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border p-5 text-center">
          <FieldDescription>暂无元数据条目</FieldDescription>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => metadataFields.append({ key: "", value: "" })}
          >
            <PlusIcon />
            添加条目
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {metadataFields.fields.map((metadataField, index) => (
            <div
              key={metadataField.id}
              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              {(["key", "value"] as const).map((key) => (
                <Controller
                  key={key}
                  control={control}
                  name={`metadata.${index}.${key}`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`sql-metadata-${index}-${key}`}>
                        {key === "key" ? "密钥" : "值"}
                        {key === "value" && (
                          <span className="font-normal text-muted">（可选）</span>
                        )}
                      </FieldLabel>
                      <Input
                        {...field}
                        id={`sql-metadata-${index}-${key}`}
                        isError={Boolean(error)}
                        aria-describedby={error ? `sql-metadata-${index}-${key}-error` : undefined}
                      />
                      <FieldError id={`sql-metadata-${index}-${key}-error`}>
                        {error?.message}
                      </FieldError>
                    </Field>
                  )}
                />
              ))}
              <div className="flex flex-col gap-2">
                <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                  &nbsp;
                </FieldLabel>
                <IconButton
                  type="button"
                  variant="outline"
                  aria-label={`移除元数据条目 ${index + 1}`}
                  onClick={() => metadataFields.remove(index)}
                >
                  <Trash2Icon />
                </IconButton>
              </div>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() => metadataFields.append({ key: "", value: "" })}
          >
            <PlusIcon />
            添加条目
          </Button>
        </div>
      )}
    </DynamicSecretProviderGroup>
  );
};

type NumericRequirement = "length" | "lowercase" | "uppercase" | "digits" | "symbols";

const SqlPasswordNumberField = ({ fieldName }: { fieldName: NumericRequirement }) => {
  const { control } = useFormContext<TSqlDatabaseFormValues>();
  const isLength = fieldName === "length";
  const name = isLength
    ? ("inputs.passwordRequirements.length" as const)
    : (`inputs.passwordRequirements.required.${fieldName}` as const);
  const labels: Record<NumericRequirement, string> = {
    length: "Password Length",
    lowercase: "Lowercase Count",
    uppercase: "Uppercase Count",
    digits: "Digit Count",
    symbols: "Symbol Count"
  };
  const descriptions: Partial<Record<NumericRequirement, string>> = {
    lowercase: "Minimum number of lowercase letters",
    uppercase: "Minimum number of uppercase letters",
    digits: "Minimum number of digits",
    symbols: "Minimum number of symbols"
  };
  const feedbackId = descriptions[fieldName]
    ? `sql-password-${fieldName}-feedback`
    : `sql-password-${fieldName}-error`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor={`sql-password-${fieldName}`}>{labels[fieldName]}</FieldLabel>
          <Input
            ref={field.ref}
            id={`sql-password-${fieldName}`}
            name={field.name}
            type="number"
            min={isLength ? 1 : 0}
            max={isLength ? 250 : undefined}
            value={field.value ?? ""}
            onBlur={field.onBlur}
            onChange={(event) =>
              field.onChange(parseDynamicSecretProviderNumberInput(event.currentTarget.value))
            }
            isError={Boolean(error)}
            aria-describedby={feedbackId}
          />
          {descriptions[fieldName] ? (
            <FieldFeedback
              id={feedbackId}
              description={descriptions[fieldName]}
              error={error?.message}
            />
          ) : (
            <FieldError id={feedbackId}>{error?.message}</FieldError>
          )}
        </Field>
      )}
    />
  );
};

const SqlPasswordConfiguration = ({
  mode,
  secretPath
}: {
  mode: TDynamicSecretProviderRendererProps["mode"];
  secretPath: string;
}) => {
  const { control, formState, watch } = useFormContext<TSqlDatabaseFormValues>();
  const required = watch("inputs.passwordRequirements.required");
  const length = watch("inputs.passwordRequirements.length") ?? 0;
  const total = Object.values(required ?? {}).reduce((sum, count) => sum + Number(count || 0), 0);
  const requirementsError = (
    formState.errors.inputs?.passwordRequirements as { message?: string } | undefined
  )?.message;

  return (
    <DynamicSecretProviderGroup
      id="sql-password-config"
      presentation="collapse"
      title="密码配置（可选）"
    >
      {mode === "create" && (
        <ValidationRuleOverrideNotice
          type={SecretValidationRuleType.DynamicSecrets}
          provider={DynamicSecretRuleProvider.SqlDatabase}
          environmentSlug={watch("environment")?.slug}
          secretPath={secretPath}
        />
      )}
      <FieldDescription>对生成的数据库密码设置约束条件。</FieldDescription>
      <SqlPasswordNumberField fieldName="length" />
      <FieldSet>
        <FieldLegend variant="label">所需最少字符数</FieldLegend>
        <FieldDescription className={total > length ? "text-danger" : undefined}>
          所需总字符数： {total} {total > length ? `（超过 ${length} 的长度限制）` : ""}
        </FieldDescription>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SqlPasswordNumberField fieldName="lowercase" />
          <SqlPasswordNumberField fieldName="uppercase" />
          <SqlPasswordNumberField fieldName="digits" />
          <SqlPasswordNumberField fieldName="symbols" />
        </div>
        <FieldError>{requirementsError}</FieldError>
      </FieldSet>
      <Controller
        control={control}
        name="inputs.passwordRequirements.allowedSymbols"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="sql-password-allowed-symbols">
              密码中使用的符号
            </FieldLabel>
            <Input
              {...field}
              value={field.value ?? ""}
              id="sql-password-allowed-symbols"
              placeholder="-_.~!*"
              isError={Boolean(error)}
              aria-describedby="sql-password-allowed-symbols-feedback"
            />
            <FieldFeedback
              id="sql-password-allowed-symbols-feedback"
              description="默认：-_.~!*"
              error={error?.message}
            />
          </Field>
        )}
      />
    </DynamicSecretProviderGroup>
  );
};

const SqlAdvancedConfiguration = () => {
  const { control } = useFormContext<TSqlDatabaseFormValues>();
  const statements = [
    {
      name: "inputs.creationStatement" as const,
      label: "创建语句",
      description: "用户名、密码和过期时间将动态预配"
    },
    {
      name: "inputs.revocationStatement" as const,
      label: "撤销语句",
      description: "用户名将动态预配"
    },
    {
      name: "inputs.renewStatement" as const,
      label: "续订声明",
      description: "用户名和过期时间将动态创建"
    }
  ];

  return (
    <DynamicSecretProviderGroup
      id="sql-statements"
      presentation="collapse"
      title="创建、吊销与续期语句（可选）"
    >
      <DynamicSecretProviderFields fields={usernameTemplateField} />
      <FieldDescription>
        自定义用于管理数据库用户生命周期的 SQL 语句。
      </FieldDescription>
      {statements.map(({ name, label, description }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor={`sql-${name.split(".").at(-1)}`}>{label}</FieldLabel>
              <TextArea
                {...field}
                value={field.value ?? ""}
                id={`sql-${name.split(".").at(-1)}`}
                rows={3}
                isError={Boolean(error)}
                aria-describedby={`sql-${name.split(".").at(-1)}-feedback`}
              />
              <FieldFeedback
                id={`sql-${name.split(".").at(-1)}-feedback`}
                description={description}
                error={error?.message}
              />
            </Field>
          )}
        />
      ))}
    </DynamicSecretProviderGroup>
  );
};

const SqlDatabaseFields = ({
  mode,
  context
}: Pick<TDynamicSecretProviderRendererProps, "mode" | "context">) => {
  const { control, setValue, watch } = useFormContext<TSqlDatabaseFormValues>();
  const selectedClient = watch("inputs.client") ?? SqlProviders.Postgres;
  const gatewayPoolId = watch("inputs.gatewayPoolId");

  const handleVaultImport = (role: VaultDatabaseRole) => {
    try {
      const imported = getSqlDatabaseVaultImportValues(role);
      setValue("name", imported.name);
      setValue("inputs.client", imported.inputs.client);

      const importableInputKeys = [
        "host",
        "port",
        "database",
        "username",
        "ca",
        "creationStatement",
        "revocationStatement",
        "renewStatement"
      ] as const;
      importableInputKeys.forEach((key) => {
        const value = imported.inputs[key];
        if (value !== undefined) setValue(`inputs.${key}`, value);
      });
      if (imported.defaultTTL) setValue("defaultTTL", imported.defaultTTL);
      if (imported.maxTTL) setValue("maxTTL", imported.maxTTL);

      if (imported.connectionUrlParseFailed) {
        createNotification({
          type: "info",
          text: "无法解析连接 URL。可能需要手动填写主机、端口和数据库字段。"
        });
      }
      createNotification({
        type: "info",
        text: "已成功从 HashiCorp Vault 加载配置"
      });
    } catch {
      createNotification({
        type: "error",
        text: "从 HashiCorp Vault 加载配置失败"
      });
    }
  };

  return (
    <>
      {mode === "create" && <SqlVaultImport onImport={handleVaultImport} />}
      <DynamicSecretProviderGroup id="sql-database-connection" presentation="panel">
        <OrgPermissionCan
          I={OrgGatewayPermissionActions.AttachGateways}
          a={OrgPermissionSubjects.Gateway}
        >
          {(isAllowed) => (
            <Controller
              control={control}
              name="inputs.gatewayId"
              render={({ field, fieldState: { error } }) => {
                const description = !isAllowed
                  ? "You don't have permission to attach gateways to resources."
                  : undefined;
                const hasFeedback = Boolean(description || error?.message);

                return (
                  <Field data-invalid={Boolean(error)} data-disabled={!isAllowed}>
                    <FieldTitle>网关</FieldTitle>
                    <GatewayPicker
                      isDisabled={!isAllowed}
                      isError={Boolean(error)}
                      value={{
                        gatewayId: field.value ?? null,
                        gatewayPoolId: gatewayPoolId ?? null
                      }}
                      onChange={({ gatewayId, gatewayPoolId: nextGatewayPoolId }) => {
                        field.onChange(normalizeSqlGatewayValueForMode(mode, gatewayId));
                        setValue(
                          "inputs.gatewayPoolId",
                          normalizeSqlGatewayValueForMode(mode, nextGatewayPoolId),
                          { shouldDirty: true }
                        );
                      }}
                    />
                    {hasFeedback && (
                      <FieldFeedback
                        id="sql-database-gateway-feedback"
                        description={description}
                        error={error?.message}
                      />
                    )}
                  </Field>
                );
              }}
            />
          )}
        </OrgPermissionCan>

        <Controller
          control={control}
          name="inputs.client"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)} data-disabled={mode === "edit"}>
              <FieldLabel htmlFor="sql-database-service">服务</FieldLabel>
              <Select
                value={field.value ?? SqlProviders.Postgres}
                disabled={mode === "edit"}
                onValueChange={(value) => {
                  // Radix Select can emit a spurious empty onValueChange while options mount
                  // (esp. inside a <form>). Ignore it so create defaults don't trip the dirty guard.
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
              >
                <SelectTrigger
                  ref={field.ref}
                  id="sql-database-service"
                  className="w-full"
                  isError={Boolean(error)}
                  onBlur={field.onBlur}
                  aria-describedby={error ? "sql-database-service-error" : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SqlProviders.Postgres}>PostgreSQL</SelectItem>
                  <SelectItem value={SqlProviders.MySql}>MySQL</SelectItem>
                  <SelectItem value={SqlProviders.Oracle}>Oracle</SelectItem>
                  <SelectItem value={SqlProviders.MsSQL}>Microsoft SQL Server</SelectItem>
                </SelectContent>
              </Select>
              <FieldError id="sql-database-service-error">{error?.message}</FieldError>
            </Field>
          )}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <DynamicSecretProviderFields fields={sqlConnectionFields.slice(0, 1)} />
          <Controller
            control={control}
            name="inputs.port"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="sql-database-port">端口</FieldLabel>
                <Input
                  ref={field.ref}
                  id="sql-database-port"
                  name={field.name}
                  type="number"
                  value={field.value ?? ""}
                  onBlur={field.onBlur}
                  onChange={(event) =>
                    field.onChange(parseDynamicSecretProviderNumberInput(event.currentTarget.value))
                  }
                  isError={Boolean(error)}
                  aria-describedby={error ? "sql-database-port-error" : undefined}
                />
                <FieldError id="sql-database-port-error">{error?.message}</FieldError>
              </Field>
            )}
          />
        </div>
        <DynamicSecretProviderFields fields={sqlConnectionFields.slice(1)} />

        {selectedClient === SqlProviders.MsSQL && (
          <Controller
            control={control}
            name="inputs.sslEnabled"
            render={({ field, fieldState: { error } }) => (
              <Field orientation="horizontal" data-invalid={Boolean(error)}>
                <FieldContent>
                  <FieldTitle>加密连接 (SSL)</FieldTitle>
                  <FieldError id="sql-database-ssl-enabled-error">{error?.message}</FieldError>
                </FieldContent>
                <Toggle
                  ref={field.ref}
                  checked={field.value ?? false}
                  onBlur={field.onBlur}
                  onCheckedChange={field.onChange}
                  aria-label="加密连接 (SSL)"
                  aria-describedby={error ? "sql-database-ssl-enabled-error" : undefined}
                />
              </Field>
            )}
          />
        )}

        <Controller
          control={control}
          name="inputs.ca"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="sql-database-ca">
                CA (SSL) <span className="font-normal text-muted">（可选）</span>
              </FieldLabel>
              <SecretInput
                {...field}
                value={field.value ?? ""}
                id="sql-database-ca"
                isError={Boolean(error)}
                aria-describedby={error ? "sql-database-ca-error" : undefined}
              />
              <FieldError id="sql-database-ca-error">{error?.message}</FieldError>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="inputs.sslRejectUnauthorized"
          render={({ field, fieldState: { error } }) => (
            <Field orientation="horizontal" data-invalid={Boolean(error)}>
              <FieldContent>
                <FieldTitle>SSL 拒绝未授权</FieldTitle>
                <FieldFeedback
                  id="sql-database-ssl-reject-feedback"
                  description="根据提供的证书颁发机构验证服务器证书。使用自签名证书时请禁用此选项。"
                  error={error?.message}
                />
              </FieldContent>
              <Toggle
                ref={field.ref}
                checked={field.value ?? true}
                onBlur={field.onBlur}
                onCheckedChange={field.onChange}
                aria-label="SSL 拒绝未授权"
                aria-describedby="sql-database-ssl-reject-feedback"
              />
            </Field>
          )}
        />
      </DynamicSecretProviderGroup>

      <SqlMetadataFields />
      <SqlAdvancedConfiguration />
      <SqlPasswordConfiguration mode={mode} secretPath={context.secretPath} />
    </>
  );
};

export const sqlDatabaseDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.SqlDatabase,
  label: "SQL 数据库",
  customRenderer: {
    reasons: SQL_DATABASE_CUSTOM_RENDERER_REASONS,
    Component: SqlDatabaseFields
  },
  create: {
    schema: sqlDatabaseCreateFormSchema,
    getDefaultValues: getSqlDatabaseCreateDefaultValues,
    toPayload: getSqlDatabaseCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: sqlDatabaseEditFormSchema,
    getDefaultValues: getSqlDatabaseEditDefaultValues,
    toPayload: getSqlDatabaseEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

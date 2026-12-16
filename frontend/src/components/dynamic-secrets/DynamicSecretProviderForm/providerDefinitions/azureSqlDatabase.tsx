import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldLabel,
  FieldTitle,
  IconButton,
  Input,
  Toggle
} from "@app/components/v3";
import { GatewayPicker, SecretInput } from "@app/components/v3/platform";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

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
  AZURE_SQL_DATABASE_CUSTOM_RENDERER_REASONS,
  azureSqlCreateFormSchema,
  azureSqlEditFormSchema,
  getAzureSqlCreateDefaultValues,
  getAzureSqlCreatePayload,
  getAzureSqlEditDefaultValues,
  getAzureSqlEditPayload,
  normalizeAzureSqlGatewayValueForMode,
  TAzureSqlEditValues
} from "./azureSqlDatabaseContract";

const AzureSqlMetadataFields = () => {
  const { control } = useFormContext<TAzureSqlEditValues>();
  const metadata = useFieldArray({ control, name: "metadata" });
  return (
    <DynamicSecretProviderGroup
      id="azure-sql-metadata"
      presentation="panel"
      surface
      title="元数据"
    >
      <div className="flex flex-col gap-3">
        {metadata.fields.map(({ id }, index) => (
          <div
            key={id}
            className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          >
            {(["key", "value"] as const).map((key) => (
              <Controller
                key={key}
                control={control}
                name={`metadata.${index}.${key}`}
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={`azure-sql-metadata-${index}-${key}`}>
                      {key === "key" ? "密钥" : "值"}
                      {key === "value" && (
                        <span className="font-normal text-muted"> （可选）</span>
                      )}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={`azure-sql-metadata-${index}-${key}`}
                      isError={Boolean(error)}
                    />
                    <FieldError>{error?.message}</FieldError>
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
                onClick={() => metadata.remove(index)}
              >
                <Trash2Icon />
              </IconButton>
            </div>
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          className="self-start"
          onClick={() => metadata.append({ key: "", value: "" })}
        >
          <PlusIcon /> 添加元数据
        </Button>
      </div>
    </DynamicSecretProviderGroup>
  );
};

const AzureSqlPasswordRequirements = () => {
  const { control } = useFormContext<TAzureSqlEditValues>();
  const countFields = [
    ["lowercase", "Lowercase Count", "Minimum number of lowercase letters"],
    ["uppercase", "Uppercase Count", "Minimum number of uppercase letters"],
    ["digits", "Digit Count", "Minimum number of digits"],
    ["symbols", "Symbol Count", "Minimum number of symbols"]
  ] as const;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Controller
        control={control}
        name="inputs.passwordRequirements.length"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="azure-sql-password-length">密码长度</FieldLabel>
            <Input
              ref={field.ref}
              id="azure-sql-password-length"
              name={field.name}
              type="number"
              min={1}
              max={250}
              value={field.value ?? ""}
              onBlur={field.onBlur}
              onChange={(event) =>
                field.onChange(parseDynamicSecretProviderNumberInput(event.currentTarget.value))
              }
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      {countFields.map(([key, label, description]) => (
        <Controller
          key={key}
          control={control}
          name={`inputs.passwordRequirements.required.${key}`}
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor={`azure-sql-password-${key}`}>{label}</FieldLabel>
              <Input
                ref={field.ref}
                id={`azure-sql-password-${key}`}
                name={field.name}
                type="number"
                min={0}
                value={field.value ?? ""}
                onBlur={field.onBlur}
                onChange={(event) =>
                  field.onChange(parseDynamicSecretProviderNumberInput(event.currentTarget.value))
                }
                isError={Boolean(error)}
              />
              <FieldFeedback description={description} error={error?.message} />
            </Field>
          )}
        />
      ))}
      <Controller
        control={control}
        name="inputs.passwordRequirements.allowedSymbols"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)} className="sm:col-span-2">
            <FieldLabel htmlFor="azure-sql-allowed-symbols">密码中使用的符号</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ""}
              id="azure-sql-allowed-symbols"
              isError={Boolean(error)}
            />
            <FieldFeedback description="默认：-_.~!*" error={error?.message} />
          </Field>
        )}
      />
    </div>
  );
};

const AzureSqlFields = ({ mode }: TDynamicSecretProviderRendererProps) => {
  const { control, setValue, watch } = useFormContext<TAzureSqlEditValues>();
  const sslEnabled = watch("inputs.sslEnabled");
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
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
  ] satisfies readonly TDynamicSecretProviderField<TAzureSqlEditValues>[];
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
      description: "用于在 master 数据库中创建登录名的语句",
      rows: 3
    },
    {
      name: "inputs.creationStatement",
      type: "textarea",
      label: "创建语句",
      description: "用于在目标数据库中创建用户并授予权限的语句",
      rows: 3
    },
    {
      name: "inputs.revocationStatement",
      type: "textarea",
      label: "撤销语句",
      description: "用于删除用户和登录名的语句",
      rows: 3
    },
    {
      name: "inputs.renewStatement",
      type: "textarea",
      label: "续订声明",
      description: "用户名和过期时间将动态创建",
      isOptional: true,
      rows: 3
    }
  ] satisfies readonly TDynamicSecretProviderField<TAzureSqlEditValues>[];
  return (
    <>
      <DynamicSecretProviderGroup id="azure-sql-connection" presentation="panel">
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
                      value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                      onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
                        field.onChange(normalizeAzureSqlGatewayValueForMode(mode, nextId));
                        setValue(
                          "inputs.gatewayPoolId",
                          normalizeAzureSqlGatewayValueForMode(mode, nextPoolId),
                          { shouldDirty: true }
                        );
                      }}
                    />
                    {hasFeedback && (
                      <FieldFeedback
                        id="azure-sql-gateway-feedback"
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
        <DynamicSecretProviderFields fields={scalarFields} />
        <Controller
          control={control}
          name="inputs.port"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="azure-sql-port">端口</FieldLabel>
              <Input
                ref={field.ref}
                id="azure-sql-port"
                name={field.name}
                type="number"
                value={field.value ?? ""}
                onBlur={field.onBlur}
                onChange={(event) =>
                  field.onChange(parseDynamicSecretProviderNumberInput(event.currentTarget.value))
                }
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.password"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="azure-sql-password">密码</FieldLabel>
              <SecretInput
                {...field}
                value={field.value ?? ""}
                id="azure-sql-password"
                placeholder="输入数据库密码"
                isError={Boolean(error)}
                aria-describedby={error ? "azure-sql-password-error" : undefined}
              />
              <FieldError id="azure-sql-password-error">{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="inputs.sslEnabled"
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>启用 SSL</FieldTitle>
                <FieldDescription>
                  为此连接配置自定义 CA 证书。
                </FieldDescription>
              </FieldContent>
              <Toggle
                ref={field.ref}
                checked={field.value ?? false}
                onBlur={field.onBlur}
                onCheckedChange={field.onChange}
                aria-label="启用 SSL"
              />
            </Field>
          )}
        />
        {sslEnabled && (
          <>
            <DynamicSecretProviderFields
              fields={[
                {
                  name: "inputs.ca",
                  type: "secret",
                  label: "CA (SSL)",
                  placeholder: "-----BEGIN CERTIFICATE----- ...",
                  isOptional: true
                }
              ]}
            />
            <Controller
              control={control}
              name="inputs.sslRejectUnauthorized"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>SSL 拒绝未授权</FieldTitle>
                    <FieldDescription>
                      根据提供的证书颁发机构验证服务器证书。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    ref={field.ref}
                    checked={field.value ?? true}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                    aria-label="SSL 拒绝未授权"
                  />
                </Field>
              )}
            />
          </>
        )}
      </DynamicSecretProviderGroup>

      <AzureSqlMetadataFields />

      <DynamicSecretProviderGroup
        id="azure-sql-statements"
        presentation="collapse"
        title="语句与用户名模板"
      >
        <DynamicSecretProviderFields fields={statementFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="azure-sql-password"
        presentation="collapse"
        title="密码配置（可选）"
      >
        <AzureSqlPasswordRequirements />
      </DynamicSecretProviderGroup>
    </>
  );
};

export const azureSqlDatabaseDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.AzureSqlDatabase,
  label: "Azure SQL Database",
  customRenderer: {
    reasons: AZURE_SQL_DATABASE_CUSTOM_RENDERER_REASONS,
    Component: AzureSqlFields
  },
  create: {
    schema: azureSqlCreateFormSchema,
    getDefaultValues: getAzureSqlCreateDefaultValues,
    toPayload: getAzureSqlCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: azureSqlEditFormSchema,
    getDefaultValues: getAzureSqlEditDefaultValues,
    toPayload: getAzureSqlEditPayload,
    submitLabel: "Submit",
    successMessage: "Successfully updated dynamic secret"
  }
});

import {
  Controller,
  type FieldArray,
  type Path,
  useFieldArray,
  useFormContext
} from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";

import {
  getDefaultKafkaAcl,
  getDefaultKafkaBootstrapServer,
  getKafkaCreateDefaultValues,
  getKafkaCreatePayload,
  getKafkaEditDefaultValues,
  getKafkaEditPayload,
  kafkaCreateFormSchema,
  kafkaEditFormSchema,
  TKafkaFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/kafkaContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import {
  DynamicSecretProviders,
  KafkaAclOperation,
  KafkaAclPatternType,
  KafkaAclPermissionType,
  KafkaAclResourceType,
  KafkaSaslMechanism
} from "@app/hooks/api/dynamicSecret/types";
import { OptionSelect } from "@app/pages/v4/components/option-select";

import {
  fieldError,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField,
  usernameTemplateFieldDefinition
} from "../fields";
import { defineFlowProvider } from "../types";

const kafkaConnectionFields = [
  {
    name: "inputs.saslMechanism",
    type: "select",
    label: "SASL 机制",
    options: Object.values(KafkaSaslMechanism).map((value) => ({ label: value, value }))
  },
  {
    name: "inputs.username",
    type: "text",
    label: "用户名",
    placeholder: "admin",
    layout: "half"
  },
  {
    name: "inputs.password",
    type: "secret",
    label: "密码",
    placeholder: "输入管理员密码",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TKafkaFormValues>[];

const advancedFields = [
  usernameTemplateFieldDefinition,
  {
    name: "inputs.sslEnabled",
    type: "switch",
    label: "启用 SSL"
  }
] satisfies readonly TDynamicSecretProviderField<TKafkaFormValues>[];

const caField = {
  name: "inputs.ca",
  type: "textarea",
  label: "CA 证书",
  placeholder: "-----BEGIN CERTIFICATE----- ...",
  isOptional: true,
  description: "PEM 编码。",
  rows: 3
} satisfies TDynamicSecretProviderField<TKafkaFormValues>;

type TKafkaRowColumn = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "number";
  options?: readonly { label: string; value: string }[];
  className?: string;
};

const bootstrapServerColumns = [
  { key: "host", label: "主机", placeholder: "kafka-1.example.com", className: "col-span-4" },
  { key: "port", label: "端口", placeholder: "9092", type: "number" }
] satisfies readonly TKafkaRowColumn[];

const aclColumns = [
  {
    key: "resourceType",
    label: "资源类型",
    options: [
      { label: "主题", value: KafkaAclResourceType.Topic },
      { label: "组", value: KafkaAclResourceType.Group },
      { label: "集群", value: KafkaAclResourceType.Cluster },
      { label: "事务 ID", value: KafkaAclResourceType.TransactionalId }
    ]
  },
  {
    key: "patternType",
    label: "模式",
    options: [
      { label: "字面量", value: KafkaAclPatternType.Literal },
      { label: "已加前缀", value: KafkaAclPatternType.Prefixed }
    ]
  },
  { key: "resourceName", label: "资源名称", placeholder: "orders" },
  {
    key: "operation",
    label: "操作",
    options: [
      { label: "全部", value: KafkaAclOperation.All },
      { label: "读取", value: KafkaAclOperation.Read },
      { label: "写入", value: KafkaAclOperation.Write },
      { label: "创建", value: KafkaAclOperation.Create },
      { label: "删除", value: KafkaAclOperation.Delete },
      { label: "修改", value: KafkaAclOperation.Alter },
      { label: "描述", value: KafkaAclOperation.Describe },
      { label: "描述配置", value: KafkaAclOperation.DescribeConfigs },
      { label: "修改配置", value: KafkaAclOperation.AlterConfigs },
      { label: "幂等写入", value: KafkaAclOperation.IdempotentWrite }
    ]
  },
  {
    key: "permissionType",
    label: "权限",
    options: [
      { label: "允许", value: KafkaAclPermissionType.Allow },
      { label: "拒绝", value: KafkaAclPermissionType.Deny }
    ]
  }
] satisfies readonly TKafkaRowColumn[];

function KafkaRows<TName extends "inputs.bootstrapServers" | "inputs.acls">({
  name,
  columns,
  gridClassName,
  getNewRow,
  itemLabel
}: {
  name: TName;
  columns: readonly TKafkaRowColumn[];
  gridClassName: string;
  getNewRow: () => FieldArray<TKafkaFormValues, TName>;
  itemLabel: string;
}) {
  const { control } = useFormContext<TKafkaFormValues>();
  const rows = useFieldArray<TKafkaFormValues, TName>({ control, name });

  return (
    <Stack gap={12} align="start">
      {rows.fields.map(({ id }, index) => (
        <div key={id} className={`grid w-full items-start gap-3 ${gridClassName}`}>
          {columns.map((column) => (
            <Controller
              key={column.key}
              control={control}
              name={`${name}.${index}.${column.key}` as Path<TKafkaFormValues>}
              render={({ field, fieldState: { error } }) => (
                <Field
                  wide
                  className={column.className}
                  label={column.label}
                  error={fieldError(error)}
                >
                  {column.options ? (
                    <OptionSelect
                      label={column.label}
                      value={String(field.value)}
                      invalid={Boolean(error)}
                      options={column.options}
                      onChange={(value) => {
                        if (!value || value === field.value) return;
                        field.onChange(value);
                      }}
                    />
                  ) : (
                    <Input
                      ref={field.ref}
                      name={field.name}
                      value={field.value as string | number}
                      type={column.type}
                      placeholder={column.placeholder}
                      invalid={Boolean(error)}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                    />
                  )}
                </Field>
              )}
            />
          ))}
          <div className="flex h-full items-end">
            <Button
              type="button"
              variant="outline"
              icon="trash"
              iconOnly
              aria-label={`移除 ${itemLabel} ${index + 1}`}
              disabledReason={rows.fields.length === 1 ? "At least one is required" : undefined}
              onClick={() => rows.remove(index)}
            >
              移除 {itemLabel} {index + 1}
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="outline"
        type="button"
        size="sm"
        icon="plus"
        onClick={() => rows.append(getNewRow())}
      >
        添加 {itemLabel}
      </Button>
    </Stack>
  );
}

function KafkaFields() {
  const { watch } = useFormContext<TKafkaFormValues>();
  const sslEnabled = watch("inputs.sslEnabled");

  return (
    <>
      <ProviderGroup
        id="kafka-bootstrap-servers"
        surface
        title="引导服务器"
        description="Infisical 将按顺序尝试这些代理，直到其中一个连接成功。"
      >
        <KafkaRows
          name="inputs.bootstrapServers"
          columns={bootstrapServerColumns}
          gridClassName="grid-cols-6"
          getNewRow={getDefaultKafkaBootstrapServer}
          itemLabel="Server"
        />
      </ProviderGroup>

      <ProviderGroup id="kafka-connection">
        <ProviderFields fields={kafkaConnectionFields} />
      </ProviderGroup>

      <ProviderGroup
        id="kafka-acls"
        surface
        title="ACL"
        description="授予每个租约用户。Kafka 将拒绝这些 ACL 未允许的任何操作。"
      >
        <KafkaRows
          name="inputs.acls"
          columns={aclColumns}
          gridClassName="grid-cols-3"
          getNewRow={getDefaultKafkaAcl}
          itemLabel="ACL"
        />
      </ProviderGroup>

      <ProviderGroup id="kafka-advanced" presentation="collapse" title="高级">
        <ProviderFields<TKafkaFormValues>
          fields={sslEnabled ? [...advancedFields, caField] : advancedFields}
        />
        {sslEnabled && <SslRejectUnauthorizedField<TKafkaFormValues> />}
      </ProviderGroup>
    </>
  );
}

export const kafkaFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Kafka,
  label: "Kafka",
  schema: kafkaCreateFormSchema,
  getDefaultValues: getKafkaCreateDefaultValues,
  toPayload: getKafkaCreatePayload,
  Renderer: KafkaFields,
  submitLabel: "Submit",
  edit: {
    schema: kafkaEditFormSchema,
    getDefaultValues: getKafkaEditDefaultValues,
    toPayload: getKafkaEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

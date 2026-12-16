import { Controller, FieldArray, Path, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import {
  DynamicSecretProviders,
  KafkaAclOperation,
  KafkaAclPatternType,
  KafkaAclPermissionType,
  KafkaAclResourceType,
  KafkaSaslMechanism
} from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import { SslRejectUnauthorizedField } from "../shared";
import { defineDynamicSecretProvider, TDynamicSecretProviderField } from "../types";
import {
  getDefaultKafkaAcl,
  getDefaultKafkaBootstrapServer,
  getKafkaCreateDefaultValues,
  getKafkaCreatePayload,
  getKafkaEditDefaultValues,
  getKafkaEditPayload,
  KAFKA_CUSTOM_RENDERER_REASONS,
  kafkaCreateFormSchema,
  kafkaEditFormSchema,
  TKafkaFormValues
} from "./kafkaContract";

const kafkaConnectionFields = [
  {
    name: "inputs.saslMechanism",
    type: "select",
    label: "SASL 机制",
    description: "Infisical 作为管理员用户进行身份验证的方式。",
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
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  },
  {
    name: "inputs.sslEnabled",
    type: "switch",
    label: "启用 SSL",
    description: "通过 TLS 连接到 Broker。"
  }
] satisfies readonly TDynamicSecretProviderField<TKafkaFormValues>[];

const caField = {
  name: "inputs.ca",
  type: "textarea",
  label: "CA 证书",
  placeholder: "-----BEGIN CERTIFICATE----- ...",
  isOptional: true,
  description: "用于验证 Broker 的 PEM 编码 CA 证书。",
  rows: 3
} satisfies TDynamicSecretProviderField<TKafkaFormValues>;

type TKafkaRowColumn = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "number";
  options?: readonly { label: string; value: string }[];
};

const bootstrapServerColumns = [
  { key: "host", label: "主机", placeholder: "kafka-1.example.com" },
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

const KafkaRows = <TName extends "inputs.bootstrapServers" | "inputs.acls">({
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
}) => {
  const { control } = useFormContext<TKafkaFormValues>();
  const rows = useFieldArray<TKafkaFormValues, TName>({ control, name });

  return (
    <div className="@container flex flex-col gap-3">
      {rows.fields.map(({ id }, index) => (
        <div key={id} className={cn("grid grid-cols-1 items-start gap-3", gridClassName)}>
          {columns.map((column) => {
            const fieldName = `${name}.${index}.${column.key}`;
            const inputId = fieldName.replaceAll(".", "-");
            return (
              <Controller
                key={column.key}
                control={control}
                name={fieldName as Path<TKafkaFormValues>}
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={inputId}>{column.label}</FieldLabel>
                    {column.options ? (
                      <Select
                        value={String(field.value)}
                        onValueChange={(value) => {
                          if (!value || value === field.value) return;
                          field.onChange(value);
                        }}
                      >
                        <SelectTrigger
                          ref={field.ref}
                          id={inputId}
                          onBlur={field.onBlur}
                          isError={Boolean(error)}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {column.options.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        {...field}
                        value={field.value as string | number}
                        id={inputId}
                        type={column.type}
                        placeholder={column.placeholder}
                        isError={Boolean(error)}
                      />
                    )}
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
            );
          })}
          <div className="flex flex-col gap-2">
            <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
              &nbsp;
            </FieldLabel>
            <IconButton
              type="button"
              variant="outline"
              aria-label={`移除 ${itemLabel} ${index + 1}`}
              disabled={rows.fields.length === 1}
              onClick={() => rows.remove(index)}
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
        onClick={() => rows.append(getNewRow())}
      >
        <PlusIcon /> 添加 {itemLabel}
      </Button>
    </div>
  );
};

const KafkaFields = () => {
  const { watch } = useFormContext<TKafkaFormValues>();
  const sslEnabled = watch("inputs.sslEnabled");

  return (
    <>
      <DynamicSecretProviderGroup
        id="kafka-bootstrap-servers"
        presentation="panel"
        surface
        title="引导服务器"
        description="Infisical 将按顺序尝试这些代理，直到其中一个连接成功。"
      >
        <KafkaRows
          name="inputs.bootstrapServers"
          columns={bootstrapServerColumns}
          gridClassName="sm:grid-cols-[minmax(0,1fr)_8rem_auto]"
          getNewRow={getDefaultKafkaBootstrapServer}
          itemLabel="Server"
        />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup id="kafka-connection" presentation="panel">
        <DynamicSecretProviderFields fields={kafkaConnectionFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="kafka-acls"
        presentation="panel"
        surface
        title="ACL"
        description="授予每个租约用户。Kafka 将拒绝这些 ACL 未允许的任何操作。"
      >
        <KafkaRows
          name="inputs.acls"
          columns={aclColumns}
          gridClassName="@xl:grid-cols-3"
          getNewRow={getDefaultKafkaAcl}
          itemLabel="ACL"
        />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup id="kafka-advanced" presentation="collapse" title="高级">
        <DynamicSecretProviderFields
          fields={sslEnabled ? [...advancedFields, caField] : advancedFields}
        />
        {sslEnabled && <SslRejectUnauthorizedField />}
      </DynamicSecretProviderGroup>
    </>
  );
};

export const kafkaDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Kafka,
  label: "Kafka",
  customRenderer: {
    reasons: KAFKA_CUSTOM_RENDERER_REASONS,
    Component: KafkaFields
  },
  create: {
    schema: kafkaCreateFormSchema,
    getDefaultValues: getKafkaCreateDefaultValues,
    toPayload: getKafkaCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: kafkaEditFormSchema,
    getDefaultValues: getKafkaEditDefaultValues,
    toPayload: getKafkaEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

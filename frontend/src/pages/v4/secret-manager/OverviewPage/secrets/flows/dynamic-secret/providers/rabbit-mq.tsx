import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";

import {
  getRabbitMqCreateDefaultValues,
  getRabbitMqCreatePayload,
  getRabbitMqEditDefaultValues,
  getRabbitMqEditPayload,
  rabbitMqCreateFormSchema,
  rabbitMqEditFormSchema,
  type TRabbitMqFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/rabbitMqContract";
import type {
  TDynamicSecretProviderField,
  TDynamicSecretProviderFormItem
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import {
  fieldError,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField,
  usernameTemplateFieldDefinition
} from "../fields";
import { defineFlowProvider } from "../types";

const rabbitMqConnectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "https://your-rabbitmq-host.com",
    layout: "half"
  },
  {
    name: "inputs.port",
    type: "number",
    label: "管理端口",
    description: "默认值：15672。",
    layout: "half"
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
    placeholder: "输入管理密码",
    autoComplete: "new-password",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TRabbitMqFormValues>[];

const advancedFields = [
  {
    name: "inputs.ca",
    type: "textarea",
    label: "CA (SSL)",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    isOptional: true,
    rows: 3
  },
  usernameTemplateFieldDefinition
] satisfies readonly TDynamicSecretProviderField<TRabbitMqFormValues>[];

const virtualHostFields = [
  {
    name: "inputs.virtualHost.name",
    type: "text",
    label: "名称",
    placeholder: "/virtual-host",
    description: "默认值：/。",
    layout: "half"
  },
  {
    name: "inputs.virtualHost.permissions.read",
    type: "text",
    label: "读取权限",
    placeholder: ".*",
    layout: "half"
  },
  {
    name: "inputs.virtualHost.permissions.write",
    type: "text",
    label: "写入权限",
    placeholder: ".*",
    layout: "half"
  },
  {
    name: "inputs.virtualHost.permissions.configure",
    type: "text",
    label: "配置权限",
    placeholder: ".*",
    layout: "half"
  }
] satisfies readonly TDynamicSecretProviderField<TRabbitMqFormValues>[];

const rabbitMqFormFields = [
  {
    kind: "group",
    id: "rabbitmq-connection",
    presentation: "panel",
    fields: rabbitMqConnectionFields
  }
] satisfies readonly TDynamicSecretProviderFormItem<TRabbitMqFormValues>[];

function RabbitMqFields() {
  const { control, setValue, watch } = useFormContext<TRabbitMqFormValues>();
  const tags = watch("inputs.tags") ?? [];

  return (
    <>
      <ProviderGroup id="rabbitmq-virtual-host" presentation="panel" surface title="虚拟主机">
        <ProviderFields fields={virtualHostFields} />
      </ProviderGroup>

      <ProviderGroup
        id="rabbitmq-tags"
        presentation="panel"
        surface
        title="标签"
        description="内置标签（如 management 或 administrator）或自定义标签。"
      >
        <Stack gap={12} align="start">
          {tags.map((_, index) => (
            <Controller
              // eslint-disable-next-line react/no-array-index-key -- tags are ordered scalars, so their identity is their index
              key={`rabbitmq-tag-${index}`}
              control={control}
              name={`inputs.tags.${index}`}
              render={({ field, fieldState: { error } }) => (
                <Field wide label="标签" error={fieldError(error)}>
                  <Inline gap={8} align="start" wrap={false}>
                    <div className="min-w-0 flex-1">
                      <Input {...field} placeholder="管理" invalid={Boolean(error)} />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      icon="trash"
                      iconOnly
                      aria-label={`移除标签 ${index + 1}`}
                      onClick={() =>
                        setValue(
                          "inputs.tags",
                          tags.filter((__, itemIndex) => itemIndex !== index),
                          { shouldDirty: true }
                        )
                      }
                    />
                  </Inline>
                </Field>
              )}
            />
          ))}
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            onClick={() => setValue("inputs.tags", [...tags, ""], { shouldDirty: true })}
          >
            添加标签
          </Button>
        </Stack>
      </ProviderGroup>

      <ProviderGroup id="rabbitmq-advanced" presentation="collapse" title="高级">
        <ProviderFields fields={advancedFields} />
        <SslRejectUnauthorizedField<TRabbitMqFormValues> />
      </ProviderGroup>
    </>
  );
}

export const rabbitMqFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.RabbitMq,
  label: "RabbitMQ",
  schema: rabbitMqCreateFormSchema,
  getDefaultValues: getRabbitMqCreateDefaultValues,
  toPayload: getRabbitMqCreatePayload,
  fields: rabbitMqFormFields,
  Renderer: RabbitMqFields,
  submitLabel: "Submit",
  edit: {
    schema: rabbitMqEditFormSchema,
    getDefaultValues: getRabbitMqEditDefaultValues,
    toPayload: getRabbitMqEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

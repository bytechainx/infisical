import { Controller, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button, Field, FieldError, FieldLabel, IconButton, Input } from "@app/components/v3";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import { SslRejectUnauthorizedField } from "../shared";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderFormItem
} from "../types";
import {
  getRabbitMqCreateDefaultValues,
  getRabbitMqCreatePayload,
  getRabbitMqEditDefaultValues,
  getRabbitMqEditPayload,
  RABBIT_MQ_CUSTOM_RENDERER_REASONS,
  rabbitMqCreateFormSchema,
  rabbitMqEditFormSchema,
  TRabbitMqFormValues
} from "./rabbitMqContract";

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
    description: "RabbitMQ 管理插件运行的端口。默认为 15672。",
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
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  }
] satisfies readonly TDynamicSecretProviderField<TRabbitMqFormValues>[];

const virtualHostFields = [
  {
    name: "inputs.virtualHost.name",
    type: "text",
    label: "名称",
    placeholder: "/virtual-host",
    description: "将分配给用户的虚拟主机。默认为 /。",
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

const RabbitMqFields = () => {
  const { control, setValue, watch } = useFormContext<TRabbitMqFormValues>();
  const tags = watch("inputs.tags") ?? [];

  return (
    <>
      <DynamicSecretProviderGroup
        id="rabbitmq-virtual-host"
        presentation="panel"
        surface
        title="虚拟主机"
      >
        <DynamicSecretProviderFields fields={virtualHostFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="rabbitmq-tags"
        presentation="panel"
        surface
        title="标签"
        description="分配内置标签（如 management、policymaker、monitoring 或 administrator），或输入自定义标签。"
      >
        <div className="flex flex-col gap-3">
          {tags.map((_, index) => (
            <Controller
              // Tags are ordered scalar values, so their stable identity is their current index.
              // eslint-disable-next-line react/no-array-index-key
              key={`rabbitmq-tag-${index}`}
              control={control}
              name={`inputs.tags.${index}`}
              render={({ field, fieldState: { error } }) => (
                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={`rabbitmq-tag-${index}`}>标签</FieldLabel>
                    <Input
                      {...field}
                      id={`rabbitmq-tag-${index}`}
                      placeholder="管理"
                      isError={Boolean(error)}
                      aria-describedby={error ? `rabbitmq-tag-${index}-error` : undefined}
                    />
                    <FieldError id={`rabbitmq-tag-${index}-error`}>{error?.message}</FieldError>
                  </Field>
                  <div className="flex flex-col gap-2">
                    <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                      &nbsp;
                    </FieldLabel>
                    <IconButton
                      type="button"
                      variant="outline"
                      aria-label={`移除标签 ${index + 1}`}
                      onClick={() =>
                        setValue(
                          "inputs.tags",
                          tags.filter((__, itemIndex) => itemIndex !== index),
                          { shouldDirty: true }
                        )
                      }
                    >
                      <Trash2Icon />
                    </IconButton>
                  </div>
                </div>
              )}
            />
          ))}
          <Button
            type="button"
            size="sm"
            className="self-start"
            onClick={() => setValue("inputs.tags", [...tags, ""], { shouldDirty: true })}
          >
            <PlusIcon />
            添加标签
          </Button>
        </div>
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup id="rabbitmq-advanced" presentation="collapse" title="高级">
        <DynamicSecretProviderFields fields={advancedFields} />
        <SslRejectUnauthorizedField />
      </DynamicSecretProviderGroup>
    </>
  );
};

export const rabbitMqDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.RabbitMq,
  label: "RabbitMQ",
  fields: rabbitMqFormFields,
  customRenderer: {
    reasons: RABBIT_MQ_CUSTOM_RENDERER_REASONS,
    Component: RabbitMqFields
  },
  create: {
    schema: rabbitMqCreateFormSchema,
    getDefaultValues: getRabbitMqCreateDefaultValues,
    toPayload: getRabbitMqCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: rabbitMqEditFormSchema,
    getDefaultValues: getRabbitMqEditDefaultValues,
    toPayload: getRabbitMqEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

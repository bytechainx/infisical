import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import {
  getMilvusCreateDefaultValues,
  getMilvusCreatePayload,
  getMilvusEditDefaultValues,
  getMilvusEditPayload,
  milvusCreateFormSchema,
  milvusEditFormSchema,
  type TMilvusFormValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/milvusContract";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/schemas";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders, MILVUS_OBJECT_TYPES } from "@app/hooks/api/dynamicSecret/types";

import { GatewayPicker } from "../../../../../../networking/gateway-picker";
import {
  fieldError,
  MetadataFields,
  ProviderFields,
  ProviderGroup,
  SslRejectUnauthorizedField
} from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

const privilegeLabels = {
  objectName: "Object Name",
  privilege: "Privilege",
  dbName: "DB Name"
} as const;

const privilegePlaceholders = {
  objectName: "*",
  privilege: "Search",
  dbName: "default"
} as const;

const connectionFields = [
  {
    name: "inputs.host",
    type: "text",
    label: "主机",
    placeholder: "http://localhost",
    description: "提供 CA 时默认使用 HTTPS，否则使用 HTTP。",
    layout: "half"
  },
  { name: "inputs.port", type: "number", label: "端口", placeholder: "19530", layout: "half" },
  {
    name: "inputs.username",
    type: "text",
    label: "用户名",
    placeholder: "root",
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
    label: "默认数据库",
    placeholder: "default",
    description: "用作未对其覆盖的权限的 dbName。"
  }
] satisfies readonly TDynamicSecretProviderField<TMilvusFormValues>[];

const trailingFields = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE,
    description: "Milvus 用户名限制为 32 个字符；超出部分将被截断。"
  },
  {
    name: "inputs.ca",
    type: "textarea",
    label: "CA 证书",
    placeholder: "-----BEGIN CERTIFICATE----- ...",
    isOptional: true,
    description: "PEM 编码。",
    rows: 3
  }
] satisfies readonly TDynamicSecretProviderField<TMilvusFormValues>[];

function MilvusFields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  const { control, setValue, watch } = useFormContext<TMilvusFormValues>();
  const privileges = useFieldArray({ control, name: "inputs.privileges" });
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  return (
    <>
      <ProviderGroup id="milvus-connection">
        <Field wide label="网关">
          <GatewayPicker
            label="网关"
            value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
            onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
              setValue("inputs.gatewayId", nextId ?? undefined, { shouldDirty: true });
              setValue("inputs.gatewayPoolId", nextPoolId ?? undefined, { shouldDirty: true });
            }}
          />
        </Field>
        <ProviderFields fields={connectionFields} />
      </ProviderGroup>

      <ProviderGroup id="milvus-privileges" surface title="特权">
        <Stack gap={12}>
          {privileges.fields.map(({ id }, index) => (
            <div key={id} className="flex items-end gap-3">
              <div className="grid flex-1 grid-cols-1 items-start gap-3 sm:grid-cols-4">
                <Controller
                  control={control}
                  name={`inputs.privileges.${index}.objectType`}
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="对象类型" error={fieldError(error)}>
                      <Select
                        value={field.value}
                        invalid={Boolean(error)}
                        options={[...MILVUS_OBJECT_TYPES]}
                        onValueChange={(value) => {
                          if (!value || value === field.value) return;
                          field.onChange(value);
                        }}
                      />
                    </Field>
                  )}
                />
                {(["objectName", "privilege", "dbName"] as const).map((key) => (
                  <Controller
                    key={key}
                    control={control}
                    name={`inputs.privileges.${index}.${key}`}
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label={privilegeLabels[key]}
                        optional={key === "dbName"}
                        error={fieldError(error)}
                      >
                        <Input
                          ref={field.ref}
                          name={field.name}
                          value={field.value ?? ""}
                          placeholder={privilegePlaceholders[key]}
                          invalid={Boolean(error)}
                          onBlur={field.onBlur}
                          onChange={field.onChange}
                        />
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
                aria-label={`移除权限 ${index + 1}`}
                onClick={() => privileges.remove(index)}
              >
                {`移除权限 ${index + 1}`}
              </Button>
            </div>
          ))}
          <div>
            <Button
              variant="outline"
              type="button"
              size="sm"
              icon="plus"
              onClick={() =>
                privileges.append({
                  objectType: "Collection",
                  objectName: "*",
                  privilege: "",
                  dbName: undefined
                })
              }
            >
              添加权限
            </Button>
          </div>
        </Stack>
      </ProviderGroup>

      <ProviderGroup id="milvus-advanced" presentation="collapse" title="高级">
        <ProviderFields fields={trailingFields} />
        <SslRejectUnauthorizedField />
      </ProviderGroup>
      {mode === "edit" && <MetadataFields id="milvus-metadata" />}
    </>
  );
}

export const milvusFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Milvus,
  label: "Milvus",
  schema: milvusCreateFormSchema,
  getDefaultValues: getMilvusCreateDefaultValues,
  toPayload: getMilvusCreatePayload,
  Renderer: MilvusFields,
  submitLabel: "Submit",
  edit: {
    schema: milvusEditFormSchema,
    getDefaultValues: getMilvusEditDefaultValues,
    toPayload: getMilvusEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

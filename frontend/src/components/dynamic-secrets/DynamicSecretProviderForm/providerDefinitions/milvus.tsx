import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldLabel,
  FieldTitle,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { DynamicSecretProviders, MILVUS_OBJECT_TYPES } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderFormMode
} from "../types";
import {
  getMilvusCreateDefaultValues,
  getMilvusCreatePayload,
  getMilvusEditDefaultValues,
  getMilvusEditPayload,
  MILVUS_CUSTOM_RENDERER_REASONS,
  milvusCreateFormSchema,
  milvusEditFormSchema,
  TMilvusFormValues
} from "./milvusContract";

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
    description: "当提供 CA 时，URL 协议方案默认为 HTTPS，否则默认为 HTTP。",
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
    description: "用于验证 Milvus 服务器的 PEM 编码 CA 证书。",
    rows: 3
  }
] satisfies readonly TDynamicSecretProviderField<TMilvusFormValues>[];

const MilvusMetadataFields = () => {
  const { control } = useFormContext<TMilvusFormValues>();
  const fields = useFieldArray({ control, name: "metadata" });
  return (
    <DynamicSecretProviderGroup id="milvus-metadata" presentation="panel" surface title="元数据">
      {fields.fields.length === 0 ? (
        <Empty className="gap-2 border p-6 md:p-6">
          <EmptyHeader>
            <EmptyTitle>暂无元数据条目</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" size="sm" onClick={() => fields.append({ key: "", value: "" })}>
              <PlusIcon /> 添加条目
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {fields.fields.map(({ id }, index) => (
            <div key={id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <Controller
                control={control}
                name={`metadata.${index}.key`}
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={`milvus-metadata-${index}-key`}>密钥</FieldLabel>
                    <Input
                      {...field}
                      id={`milvus-metadata-${index}-key`}
                      isError={Boolean(error)}
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name={`metadata.${index}.value`}
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={`milvus-metadata-${index}-value`}>
                      值 <span className="font-normal text-muted">（可选）</span>
                    </FieldLabel>
                    <Input
                      {...field}
                      id={`milvus-metadata-${index}-value`}
                      isError={Boolean(error)}
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <IconButton
                type="button"
                variant="outline"
                aria-label={`移除元数据条目 ${index + 1}`}
                onClick={() => fields.remove(index)}
              >
                <Trash2Icon />
              </IconButton>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            className="self-start"
            onClick={() => fields.append({ key: "", value: "" })}
          >
            <PlusIcon /> 添加条目
          </Button>
        </div>
      )}
    </DynamicSecretProviderGroup>
  );
};

const MilvusFields = ({ mode }: { mode: TDynamicSecretProviderFormMode }) => {
  const { control, setValue, watch } = useFormContext<TMilvusFormValues>();
  const privileges = useFieldArray({ control, name: "inputs.privileges" });
  const gatewayId = watch("inputs.gatewayId");
  const gatewayPoolId = watch("inputs.gatewayPoolId");
  return (
    <>
      <DynamicSecretProviderGroup id="milvus-connection" presentation="panel">
        <OrgPermissionCan
          I={OrgGatewayPermissionActions.AttachGateways}
          a={OrgPermissionSubjects.Gateway}
        >
          {(isAllowed) => (
            <Field
              role="group"
              aria-labelledby="milvus-gateway-label"
              aria-describedby={isAllowed ? undefined : "milvus-gateway-description"}
              data-disabled={!isAllowed}
            >
              <FieldLabel id="milvus-gateway-label">网关</FieldLabel>
              <GatewayPicker
                isDisabled={!isAllowed}
                value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: nextId, gatewayPoolId: nextPoolId }) => {
                  setValue("inputs.gatewayId", nextId ?? undefined, { shouldDirty: true });
                  setValue("inputs.gatewayPoolId", nextPoolId ?? undefined, { shouldDirty: true });
                }}
              />
              {!isAllowed && (
                <FieldDescription id="milvus-gateway-description">
                  你没有权限将网关附加到资源。
                </FieldDescription>
              )}
            </Field>
          )}
        </OrgPermissionCan>
        <DynamicSecretProviderFields fields={connectionFields} />
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="milvus-privileges"
        presentation="panel"
        surface
        title="特权"
        description="授予分配给租约用户的临时角色的权限。"
      >
        <div className="flex flex-col gap-3">
          {privileges.fields.map(({ id }, index) => (
            <div
              key={id}
              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[9rem_1fr_1fr_1fr_auto]"
            >
              <Controller
                control={control}
                name={`inputs.privileges.${index}.objectType`}
                render={({ field, fieldState: { error } }) => (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={`milvus-privilege-${index}-type`}>对象类型</FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        if (!value || value === field.value) return;
                        field.onChange(value);
                      }}
                    >
                      <SelectTrigger
                        ref={field.ref}
                        id={`milvus-privilege-${index}-type`}
                        onBlur={field.onBlur}
                        isError={Boolean(error)}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MILVUS_OBJECT_TYPES.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              {(["objectName", "privilege", "dbName"] as const).map((key) => (
                <Controller
                  key={key}
                  control={control}
                  name={`inputs.privileges.${index}.${key}`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`milvus-privilege-${index}-${key}`}>
                        {privilegeLabels[key]}
                        {key === "dbName" && (
                          <span className="font-normal text-muted"> （可选）</span>
                        )}
                      </FieldLabel>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        id={`milvus-privilege-${index}-${key}`}
                        placeholder={privilegePlaceholders[key]}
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
                  aria-label={`移除权限 ${index + 1}`}
                  onClick={() => privileges.remove(index)}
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
            onClick={() =>
              privileges.append({
                objectType: "Collection",
                objectName: "*",
                privilege: "",
                dbName: undefined
              })
            }
          >
            <PlusIcon /> 添加权限
          </Button>
        </div>
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup id="milvus-advanced" presentation="collapse" title="高级">
        <DynamicSecretProviderFields fields={trailingFields} />
        <Controller
          control={control}
          name="inputs.sslRejectUnauthorized"
          render={({ field, fieldState: { error } }) => (
            <Field orientation="horizontal" data-invalid={Boolean(error)}>
              <FieldContent>
                <FieldTitle>SSL 拒绝未授权</FieldTitle>
                <FieldFeedback
                  id="milvus-ssl-reject-feedback"
                  description="根据提供的证书颁发机构验证服务器证书。"
                  error={error?.message}
                />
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
      </DynamicSecretProviderGroup>
      {mode === "edit" && <MilvusMetadataFields />}
    </>
  );
};

export const milvusDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Milvus,
  label: "Milvus",
  customRenderer: {
    reasons: MILVUS_CUSTOM_RENDERER_REASONS,
    Component: MilvusFields
  },
  create: {
    schema: milvusCreateFormSchema,
    getDefaultValues: getMilvusCreateDefaultValues,
    toPayload: getMilvusCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: milvusEditFormSchema,
    getDefaultValues: getMilvusEditDefaultValues,
    toPayload: getMilvusEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

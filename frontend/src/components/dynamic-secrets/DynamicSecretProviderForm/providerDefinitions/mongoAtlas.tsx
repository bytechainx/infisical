import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldLabel,
  FieldLegend,
  FieldSet,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderFormItem
} from "../types";
import {
  getMongoAtlasCreateDefaultValues,
  getMongoAtlasCreatePayload,
  getMongoAtlasEditDefaultValues,
  getMongoAtlasEditPayload,
  mongoAtlasCreateFormSchema,
  mongoAtlasEditFormSchema,
  TMongoAtlasCreateValues,
  TMongoAtlasEditValues
} from "./mongoAtlasContract";

const MONGO_ATLAS_SCOPE_TYPES = [
  { label: "集群", value: "CLUSTER" },
  { label: "数据湖", value: "DATA_LAKE" },
  { label: "流", value: "STREAM" }
] as const;

type TMongoAtlasValues = TMongoAtlasCreateValues | TMongoAtlasEditValues;

const mongoAtlasCredentialFields = [
  {
    name: "inputs.adminPublicKey",
    type: "text",
    label: "管理员公钥",
    placeholder: "输入 Atlas 公钥",
    layout: "half"
  },
  {
    name: "inputs.adminPrivateKey",
    type: "secret",
    label: "管理员私钥",
    placeholder: "输入 Atlas 私钥",
    autoComplete: "new-password",
    layout: "half"
  },
  {
    name: "inputs.groupId",
    type: "text",
    label: "用户组 / 项目 ID",
    placeholder: "507f1f77bcf86cd799439011",
    description: "用于标识您项目的唯一 24 位十六进制字符串。"
  }
] satisfies readonly TDynamicSecretProviderField<TMongoAtlasValues>[];

const mongoAtlasFields = [
  {
    kind: "group",
    id: "mongo-atlas-credentials",
    presentation: "panel",
    fields: mongoAtlasCredentialFields
  }
] satisfies readonly TDynamicSecretProviderFormItem<TMongoAtlasValues>[];

const usernameTemplateField = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  }
] satisfies readonly TDynamicSecretProviderField<TMongoAtlasValues>[];

const MongoAtlasFields = () => {
  const { control, getValues, setValue } = useFormContext<TMongoAtlasValues>();
  const roleFields = useFieldArray({ control, name: "inputs.roles" });
  const scopeFields = useFieldArray({ control, name: "inputs.scopes" });

  return (
    <>
      <DynamicSecretProviderGroup
        id="mongo-atlas-roles"
        presentation="panel"
        surface
        title="角色"
        description="角色可以是自定义或内置角色：atlasAdmin、backup、clusterMonitor、dbAdmin、dbAdminAnyDatabase、enableSharding、read、readAnyDatabase、readWrite 或 readWriteAnyDatabase。"
      >
        <div className="flex flex-col gap-3">
          {roleFields.fields.map(({ id }, index) => (
            <div
              key={id}
              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <Controller
                control={control}
                name={`inputs.roles.${index}.databaseName`}
                render={({ field, fieldState: { error } }) => {
                  const errorId = `mongo-atlas-role-${index}-database-error`;

                  return (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`mongo-atlas-role-${index}-database`}>
                        数据库名称
                      </FieldLabel>
                      <Input
                        {...field}
                        id={`mongo-atlas-role-${index}-database`}
                        isError={Boolean(error)}
                        aria-describedby={error ? errorId : undefined}
                      />
                      {error?.message && <FieldError id={errorId}>{error.message}</FieldError>}
                    </Field>
                  );
                }}
              />
              <Controller
                control={control}
                name={`inputs.roles.${index}.collectionName`}
                render={({ field, fieldState: { error } }) => {
                  const errorId = `mongo-atlas-role-${index}-collection-error`;

                  return (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`mongo-atlas-role-${index}-collection`}>
                        集合 <span className="font-normal text-muted">（可选）</span>
                      </FieldLabel>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        id={`mongo-atlas-role-${index}-collection`}
                        isError={Boolean(error)}
                        aria-describedby={error ? errorId : undefined}
                      />
                      {error?.message && <FieldError id={errorId}>{error.message}</FieldError>}
                    </Field>
                  );
                }}
              />
              <Controller
                control={control}
                name={`inputs.roles.${index}.roleName`}
                render={({ field, fieldState: { error } }) => {
                  const errorId = `mongo-atlas-role-${index}-role-error`;

                  return (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`mongo-atlas-role-${index}-role`}>角色</FieldLabel>
                      <Input
                        {...field}
                        id={`mongo-atlas-role-${index}-role`}
                        isError={Boolean(error)}
                        aria-describedby={[
                          "mongo-atlas-roles-description",
                          error ? errorId : undefined
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      />
                      {error?.message && <FieldError id={errorId}>{error.message}</FieldError>}
                    </Field>
                  );
                }}
              />
              <div className="flex flex-col gap-2">
                <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                  &nbsp;
                </FieldLabel>
                <IconButton
                  type="button"
                  variant="outline"
                  aria-label={`移除角色 ${index + 1}`}
                  onClick={() => {
                    const roles = getValues("inputs.roles");
                    if (roles && roles.length > 1) {
                      roleFields.remove(index);
                    } else {
                      setValue("inputs.roles", [{ databaseName: "", roleName: "" }], {
                        shouldDirty: true
                      });
                    }
                  }}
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
            onClick={() => roleFields.append({ databaseName: "", roleName: "" })}
          >
            <PlusIcon />
            添加角色
          </Button>
        </div>
      </DynamicSecretProviderGroup>

      <DynamicSecretProviderGroup
        id="mongo-atlas-advanced"
        presentation="collapse"
        title="高级"
      >
        <DynamicSecretProviderFields fields={usernameTemplateField} />
        <FieldSet>
          <FieldLegend variant="label">
            范围 <span className="font-normal text-muted">（可选）</span>
          </FieldLegend>
          <FieldDescription id="mongo-atlas-scopes-description">
            将此数据库用户限制为所选集群、MongoDB Atlas Data Lake 或 MongoDB Atlas Streams 实例。如果省略，MongoDB Cloud 将授予对项目中所有此类资源的访问权限。
          </FieldDescription>
          <div className="flex flex-col gap-3">
            {scopeFields.fields.map(({ id }, index) => (
              <div
                key={id}
                className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <Controller
                  control={control}
                  name={`inputs.scopes.${index}.name`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`mongo-atlas-scope-${index}-name`}>标签</FieldLabel>
                      <Input
                        {...field}
                        id={`mongo-atlas-scope-${index}-name`}
                        placeholder="集群或数据湖 ID"
                        isError={Boolean(error)}
                        aria-describedby={`mongo-atlas-scope-${index}-name-feedback`}
                      />
                      <FieldFeedback
                        id={`mongo-atlas-scope-${index}-name-feedback`}
                        description="此用户可访问的集群或 MongoDB Atlas Data Lake 的可读标签。"
                        error={error?.message}
                      />
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name={`inputs.scopes.${index}.type`}
                  render={({ field, fieldState: { error } }) => {
                    const errorId = `mongo-atlas-scope-${index}-type-error`;

                    return (
                      <Field data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor={`mongo-atlas-scope-${index}-type`}>类型</FieldLabel>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            if (!value || value === field.value) return;
                            field.onChange(value);
                          }}
                        >
                          <SelectTrigger
                            ref={field.ref}
                            id={`mongo-atlas-scope-${index}-type`}
                            onBlur={field.onBlur}
                            isError={Boolean(error)}
                            aria-describedby={error ? errorId : undefined}
                            className="w-full"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {MONGO_ATLAS_SCOPE_TYPES.map((scopeType) => (
                              <SelectItem key={scopeType.value} value={scopeType.value}>
                                {scopeType.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {error?.message && <FieldError id={errorId}>{error.message}</FieldError>}
                      </Field>
                    );
                  }}
                />
                <div className="flex flex-col gap-2">
                  <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                    &nbsp;
                  </FieldLabel>
                  <IconButton
                    type="button"
                    variant="outline"
                    aria-label={`移除作用域 ${index + 1}`}
                    onClick={() => scopeFields.remove(index)}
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
                scopeFields.append({ name: "", type: MONGO_ATLAS_SCOPE_TYPES[0].value })
              }
            >
              <PlusIcon />
              添加作用域
            </Button>
          </div>
        </FieldSet>
      </DynamicSecretProviderGroup>
    </>
  );
};

export const mongoAtlasDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.MongoAtlas,
  label: "MongoDB Atlas",
  fields: mongoAtlasFields,
  customRenderer: {
    reasons: ["repeatable-fields"],
    Component: MongoAtlasFields
  },
  create: {
    schema: mongoAtlasCreateFormSchema,
    getDefaultValues: getMongoAtlasCreateDefaultValues,
    toPayload: getMongoAtlasCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: mongoAtlasEditFormSchema,
    getDefaultValues: getMongoAtlasEditDefaultValues,
    toPayload: getMongoAtlasEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

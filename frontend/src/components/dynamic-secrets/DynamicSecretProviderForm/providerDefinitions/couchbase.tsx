/* eslint-disable react/no-array-index-key -- Couchbase bucket collections do not carry stable IDs. */
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { PlusIcon, Trash2Icon } from "lucide-react";

import {
  Button,
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
  IconButton,
  Input,
  Toggle
} from "@app/components/v3";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { DynamicSecretProviderFields } from "../DynamicSecretProviderFields";
import { DynamicSecretProviderGroup } from "../DynamicSecretProviderGroup";
import { DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE } from "../schemas";
import {
  defineDynamicSecretProvider,
  TDynamicSecretProviderField,
  TDynamicSecretProviderRendererProps
} from "../types";
import {
  couchbaseCreateFormSchema,
  couchbaseEditFormSchema,
  getCouchbaseCreateDefaultValues,
  getCouchbaseCreatePayload,
  getCouchbaseEditDefaultValues,
  getCouchbaseEditPayload,
  TCouchbaseCreateValues,
  TCouchbaseEditValues
} from "./couchbaseContract";

type TCouchbaseValues = TCouchbaseCreateValues | TCouchbaseEditValues;

const COUCHBASE_ROLES = [
  { value: "read", label: "读取", description: "对存储桶数据的只读访问权限。" },
  { value: "write", label: "写入", description: "对存储桶数据的完全写入权限。" }
] as const;

const couchbaseConnectionFields = [
  {
    name: "inputs.url",
    type: "text",
    label: "URL",
    placeholder: "https://cloudapi.cloud.couchbase.com"
  },
  {
    name: "inputs.orgId",
    type: "text",
    label: "组织 ID",
    placeholder: "00000000-0000-0000-0000-000000000000",
    layout: "half"
  },
  {
    name: "inputs.projectId",
    type: "text",
    label: "项目 ID",
    placeholder: "00000000-0000-0000-0000-000000000000",
    layout: "half"
  },
  {
    name: "inputs.clusterId",
    type: "text",
    label: "集群 ID",
    placeholder: "00000000-0000-0000-0000-000000000000"
  },
  {
    name: "inputs.auth.apiKey",
    type: "secret",
    label: "API 密钥",
    placeholder: "输入 API 密钥",
    autoComplete: "new-password"
  }
] satisfies readonly TDynamicSecretProviderField<TCouchbaseValues>[];

const usernameTemplateField = [
  {
    name: "usernameTemplate",
    type: "text",
    label: "用户名模板",
    placeholder: DEFAULT_DYNAMIC_SECRET_USERNAME_TEMPLATE
  }
] satisfies readonly TDynamicSecretProviderField<TCouchbaseValues>[];

const passwordRequirementFields = [
  {
    name: "inputs.passwordRequirements.length",
    type: "number",
    label: "密码长度",
    min: 8,
    max: 128
  },
  {
    name: "inputs.passwordRequirements.required.lowercase",
    type: "number",
    label: "小写字母数量",
    description: "最少小写字母数（要求：至少 1 个）。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.uppercase",
    type: "number",
    label: "大写字母数量",
    description: "最少大写字母数（要求：至少 1 个）。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.digits",
    type: "number",
    label: "数字位数",
    description: "最少数字数（要求：至少 1 个）。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.symbols",
    type: "number",
    label: "符号数量",
    description: "最少特殊字符数（要求：至少 1 个）。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.allowedSymbols",
    type: "text",
    label: "允许的符号",
    description: "不能包含：< > ; . * & | £。",
    isOptional: true
  }
] satisfies readonly TDynamicSecretProviderField<TCouchbaseValues>[];

const CouchbaseRolesField = () => {
  const { control } = useFormContext<TCouchbaseValues>();

  return (
    <Controller
      control={control}
      name="inputs.roles"
      render={({ field, fieldState: { error } }) => {
        const selectedRoles = field.value ?? [];

        return (
          <FieldSet>
            <FieldLegend>角色</FieldLegend>
            <FieldDescription>选择一个或多个角色以分配给该用户。</FieldDescription>
            <FieldGroup>
              {COUCHBASE_ROLES.map((role) => {
                const id = `couchbase-role-${role.value}`;
                const isChecked = selectedRoles.includes(role.value);

                return (
                  <Field key={role.value} orientation="horizontal">
                    <Checkbox
                      id={id}
                      variant="project"
                      isChecked={isChecked}
                      isError={Boolean(error)}
                      onCheckedChange={(checked) => {
                        field.onChange(
                          checked === true
                            ? [...selectedRoles, role.value]
                            : selectedRoles.filter((value) => value !== role.value)
                        );
                      }}
                    />
                    <FieldContent>
                      <FieldTitle>
                        <label htmlFor={id}>{role.label}</label>
                      </FieldTitle>
                      <FieldDescription>{role.description}</FieldDescription>
                    </FieldContent>
                  </Field>
                );
              })}
            </FieldGroup>
            {error?.message && <FieldError>{error.message}</FieldError>}
          </FieldSet>
        );
      }}
    />
  );
};

const CouchbaseBucketFields = () => {
  const { control, setValue } = useFormContext<TCouchbaseValues>();
  const useAdvancedBuckets = useWatch({ control, name: "inputs.useAdvancedBuckets" });
  const buckets = useWatch({ control, name: "inputs.buckets" });
  const advancedBuckets = Array.isArray(buckets) ? buckets : [];

  return (
    <DynamicSecretProviderGroup id="couchbase-buckets" presentation="panel" surface title="存储桶">
      <Controller
        control={control}
        name="inputs.useAdvancedBuckets"
        render={({ field }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>
                <FieldLabel htmlFor="couchbase-advanced-buckets">
                  高级存储桶配置
                </FieldLabel>
              </FieldTitle>
              <FieldDescription>
                按存储桶、作用域和集合而非使用存储桶模式来限制访问权限。
              </FieldDescription>
            </FieldContent>
            <Toggle
              ref={field.ref}
              id="couchbase-advanced-buckets"
              variant="project"
              checked={Boolean(field.value)}
              onBlur={field.onBlur}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                setValue("inputs.buckets", checked ? [] : "*", {
                  shouldDirty: true
                });
              }}
            />
          </Field>
        )}
      />

      {!useAdvancedBuckets ? (
        <Controller
          control={control}
          name="inputs.buckets"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="couchbase-bucket-access">存储桶访问权限</FieldLabel>
              <Input
                id="couchbase-bucket-access"
                value={typeof field.value === "string" ? field.value : "*"}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isError={Boolean(error)}
              />
              <FieldDescription>
                指定以逗号分隔的存储桶名称，或使用 * 表示所有存储桶、作用域和集合。
              </FieldDescription>
              {error?.message && <FieldError>{error.message}</FieldError>}
            </Field>
          )}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {advancedBuckets.map((bucket, bucketIndex) => (
            <div
              key={bucketIndex}
              className="rounded-md border border-border bg-container p-3 text-foreground"
            >
              <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <Controller
                  control={control}
                  name={`inputs.buckets.${bucketIndex}.name`}
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor={`couchbase-bucket-${bucketIndex}-name`}>
                        存储桶名称
                      </FieldLabel>
                      <Input
                        {...field}
                        id={`couchbase-bucket-${bucketIndex}-name`}
                        placeholder="存储桶名称"
                        isError={Boolean(error)}
                      />
                      {error?.message && <FieldError>{error.message}</FieldError>}
                    </Field>
                  )}
                />
                <div className="flex flex-col gap-2">
                  <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                    &nbsp;
                  </FieldLabel>
                  <IconButton
                    type="button"
                    variant="outline"
                    aria-label={`移除存储桶 ${bucketIndex + 1}`}
                    onClick={() =>
                      setValue(
                        "inputs.buckets",
                        advancedBuckets.filter((_, index) => index !== bucketIndex),
                        { shouldDirty: true }
                      )
                    }
                  >
                    <Trash2Icon />
                  </IconButton>
                </div>
              </div>

              <FieldSet className="mt-3">
                <FieldLegend variant="label">范围</FieldLegend>
                <FieldDescription>
                  未指定作用域将授予对此存储桶中所有作用域的访问权限。
                </FieldDescription>
                <div className="flex flex-col gap-3">
                  {(bucket.scopes ?? []).map((scope, scopeIndex) => (
                    <div
                      key={scopeIndex}
                      className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                    >
                      <Controller
                        control={control}
                        name={`inputs.buckets.${bucketIndex}.scopes.${scopeIndex}.name`}
                        render={({ field, fieldState: { error } }) => (
                          <Field data-invalid={Boolean(error)}>
                            <FieldLabel
                              htmlFor={`couchbase-bucket-${bucketIndex}-scope-${scopeIndex}-name`}
                            >
                              作用域名称
                            </FieldLabel>
                            <Input
                              {...field}
                              id={`couchbase-bucket-${bucketIndex}-scope-${scopeIndex}-name`}
                              placeholder="作用域名称"
                              isError={Boolean(error)}
                            />
                            {error?.message && <FieldError>{error.message}</FieldError>}
                          </Field>
                        )}
                      />
                      <div className="flex flex-col gap-2">
                        <FieldLabel
                          className="pointer-events-none invisible select-none"
                          aria-hidden
                        >
                          &nbsp;
                        </FieldLabel>
                        <IconButton
                          type="button"
                          variant="outline"
                          aria-label={`从存储桶 ${bucketIndex + 1} 移除作用域 ${scopeIndex + 1}`}
                          onClick={() => {
                            const nextBuckets = structuredClone(advancedBuckets);
                            nextBuckets[bucketIndex].scopes = (
                              nextBuckets[bucketIndex].scopes ?? []
                            ).filter((_, index) => index !== scopeIndex);
                            setValue("inputs.buckets", nextBuckets, { shouldDirty: true });
                          }}
                        >
                          <Trash2Icon />
                        </IconButton>
                      </div>
                      <FieldSet className="col-span-full">
                        <FieldLegend variant="label">
                          集合 <span className="font-normal text-muted">（可选）</span>
                        </FieldLegend>
                        <FieldDescription>
                          不指定集合表示授予此范围内所有集合的访问权限。
                        </FieldDescription>
                        <div className="flex flex-col gap-3">
                          {(scope.collections ?? []).map((_collection, collectionIndex) => (
                            <div
                              key={collectionIndex}
                              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                            >
                              <Controller
                                control={control}
                                name={`inputs.buckets.${bucketIndex}.scopes.${scopeIndex}.collections.${collectionIndex}`}
                                render={({ field, fieldState: { error } }) => (
                                  <Field data-invalid={Boolean(error)}>
                                    <FieldLabel
                                      htmlFor={`couchbase-bucket-${bucketIndex}-scope-${scopeIndex}-collection-${collectionIndex}`}
                                    >
                                      集合名称
                                    </FieldLabel>
                                    <Input
                                      {...field}
                                      id={`couchbase-bucket-${bucketIndex}-scope-${scopeIndex}-collection-${collectionIndex}`}
                                      placeholder="集合名称"
                                      isError={Boolean(error)}
                                    />
                                    {error?.message && <FieldError>{error.message}</FieldError>}
                                  </Field>
                                )}
                              />
                              <div className="flex flex-col gap-2">
                                <FieldLabel
                                  className="pointer-events-none invisible select-none"
                                  aria-hidden
                                >
                                  &nbsp;
                                </FieldLabel>
                                <IconButton
                                  type="button"
                                  variant="outline"
                                  aria-label={`从作用域 ${scopeIndex + 1} 移除集合 ${collectionIndex + 1}`}
                                  onClick={() => {
                                    const nextBuckets = structuredClone(advancedBuckets);
                                    const currentScope =
                                      nextBuckets[bucketIndex].scopes?.[scopeIndex];
                                    if (currentScope) {
                                      currentScope.collections = (
                                        currentScope.collections ?? []
                                      ).filter((_, index) => index !== collectionIndex);
                                    }
                                    setValue("inputs.buckets", nextBuckets, {
                                      shouldDirty: true
                                    });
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
                            onClick={() => {
                              const nextBuckets = structuredClone(advancedBuckets);
                              const currentScope = nextBuckets[bucketIndex].scopes?.[scopeIndex];
                              if (currentScope) {
                                currentScope.collections = [
                                  ...(currentScope.collections ?? []),
                                  ""
                                ];
                              }
                              setValue("inputs.buckets", nextBuckets, { shouldDirty: true });
                            }}
                          >
                            <PlusIcon />
                            添加集合
                          </Button>
                        </div>
                      </FieldSet>
                    </div>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    className="self-start"
                    onClick={() => {
                      const nextBuckets = structuredClone(advancedBuckets);
                      nextBuckets[bucketIndex].scopes = [
                        ...(nextBuckets[bucketIndex].scopes ?? []),
                        { name: "", collections: [] }
                      ];
                      setValue("inputs.buckets", nextBuckets, { shouldDirty: true });
                    }}
                  >
                    <PlusIcon />
                    添加作用域
                  </Button>
                </div>
              </FieldSet>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            className="self-start"
            onClick={() =>
              setValue("inputs.buckets", [...advancedBuckets, { name: "", scopes: [] }], {
                shouldDirty: true
              })
            }
          >
            <PlusIcon />
            添加存储桶
          </Button>
        </div>
      )}
    </DynamicSecretProviderGroup>
  );
};

const CouchbasePasswordFields = () => {
  const { control } = useFormContext<TCouchbaseValues>();
  const length = useWatch({ control, name: "inputs.passwordRequirements.length" });
  const required = useWatch({ control, name: "inputs.passwordRequirements.required" });
  const requiredCount = Object.values(required ?? {}).reduce(
    (total, count) => total + Number(count ?? 0),
    0
  );
  const exceedsLength = typeof length === "number" && requiredCount > length;

  return (
    <DynamicSecretProviderGroup
      id="couchbase-password-requirements"
      presentation="collapse"
      title="密码配置（可选）"
    >
      <FieldDescription>
        设置生成的 Couchbase 用户密码的限制条件（8–128 个字符）。禁止使用的字符：&amp;lt; &amp;gt; ; . * &amp; | £。
      </FieldDescription>
      <DynamicSecretProviderFields fields={passwordRequirementFields} />
      <FieldDescription className={exceedsLength ? "text-danger" : undefined}>
        所需总字符数： {requiredCount}
        {exceedsLength ? `（超过 ${length} 的长度限制）` : ""}
      </FieldDescription>
    </DynamicSecretProviderGroup>
  );
};

const CouchbaseMetadataFields = () => {
  const { control } = useFormContext<TCouchbaseEditValues>();
  const metadata = useFieldArray({ control, name: "metadata" });

  return (
    <DynamicSecretProviderGroup
      id="couchbase-metadata"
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
            <Controller
              control={control}
              name={`metadata.${index}.key`}
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor={`couchbase-metadata-${index}-key`}>密钥</FieldLabel>
                  <Input
                    {...field}
                    id={`couchbase-metadata-${index}-key`}
                    placeholder="密钥"
                    isError={Boolean(error)}
                  />
                  {error?.message && <FieldError>{error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={control}
              name={`metadata.${index}.value`}
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor={`couchbase-metadata-${index}-value`}>值</FieldLabel>
                  <Input
                    {...field}
                    id={`couchbase-metadata-${index}-value`}
                    placeholder="值"
                    isError={Boolean(error)}
                  />
                  {error?.message && <FieldError>{error.message}</FieldError>}
                </Field>
              )}
            />
            <div className="flex flex-col gap-2">
              <FieldLabel className="pointer-events-none invisible select-none" aria-hidden>
                &nbsp;
              </FieldLabel>
              <IconButton
                type="button"
                variant="outline"
                aria-label={`移除元数据 ${index + 1}`}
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
          <PlusIcon />
          添加元数据
        </Button>
      </div>
    </DynamicSecretProviderGroup>
  );
};

const CouchbaseFields = ({ mode }: TDynamicSecretProviderRendererProps) => (
  <>
    <DynamicSecretProviderGroup id="couchbase-connection" presentation="panel">
      <DynamicSecretProviderFields fields={couchbaseConnectionFields} />
      <CouchbaseRolesField />
      <DynamicSecretProviderFields fields={usernameTemplateField} />
    </DynamicSecretProviderGroup>
    <CouchbaseBucketFields />
    <CouchbasePasswordFields />
    {mode === "edit" && <CouchbaseMetadataFields />}
  </>
);

export const couchbaseDynamicSecretProvider = defineDynamicSecretProvider({
  provider: DynamicSecretProviders.Couchbase,
  label: "Couchbase",
  customRenderer: {
    reasons: ["conditional-fields", "repeatable-fields", "non-scalar-value"],
    Component: CouchbaseFields
  },
  create: {
    schema: couchbaseCreateFormSchema,
    getDefaultValues: getCouchbaseCreateDefaultValues,
    toPayload: getCouchbaseCreatePayload,
    submitLabel: "Submit"
  },
  edit: {
    schema: couchbaseEditFormSchema,
    getDefaultValues: getCouchbaseEditDefaultValues,
    toPayload: getCouchbaseEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

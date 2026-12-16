/* eslint-disable react/no-array-index-key -- Couchbase bucket collections do not carry stable IDs. */
import type { ReactNode } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLegend,
  FieldSet
} from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  couchbaseCreateFormSchema,
  couchbaseEditFormSchema,
  getCouchbaseCreateDefaultValues,
  getCouchbaseCreatePayload,
  getCouchbaseEditDefaultValues,
  getCouchbaseEditPayload,
  type TCouchbaseCreateValues
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/providerDefinitions/couchbaseContract";
import type { TDynamicSecretProviderField } from "@app/components/dynamic-secrets/DynamicSecretProviderForm/types";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import {
  fieldError,
  MetadataFields,
  ProviderFields,
  ProviderGroup,
  usernameTemplateFieldDefinition
} from "../fields";
import { defineFlowProvider, type DynamicSecretRendererProps } from "../types";

type TCouchbaseValues = TCouchbaseCreateValues;
type TCouchbaseBuckets = Exclude<TCouchbaseValues["inputs"]["buckets"], string>;

const COUCHBASE_ROLES = [
  { value: "read", label: "读取" },
  { value: "write", label: "写入" }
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
  usernameTemplateFieldDefinition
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
    description: "至少为 1。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.uppercase",
    type: "number",
    label: "大写字母数量",
    description: "至少为 1。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.digits",
    type: "number",
    label: "数字位数",
    description: "至少为 1。",
    min: 1,
    layout: "half"
  },
  {
    name: "inputs.passwordRequirements.required.symbols",
    type: "number",
    label: "符号数量",
    description: "至少为 1。",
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

function RemovableRow({
  label,
  onRemove,
  children
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <Inline gap={8} align="start" wrap={false}>
      <div className="min-w-0 flex-1">{children}</div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        icon="trash"
        iconOnly
        aria-label={label}
        onClick={onRemove}
      />
    </Inline>
  );
}

function CouchbaseRolesField() {
  const { control } = useFormContext<TCouchbaseValues>();

  return (
    <Controller
      control={control}
      name="inputs.roles"
      render={({ field, fieldState: { error } }) => {
        const selectedRoles: string[] = field.value ?? [];

        return (
          <FieldSet>
            <FieldLegend>角色</FieldLegend>
            <Stack gap={12}>
              {COUCHBASE_ROLES.map((role) => (
                <Checkbox
                  key={role.value}
                  label={role.label}
                  checked={selectedRoles.includes(role.value)}
                  aria-invalid={Boolean(error) || undefined}
                  onCheckedChange={(checked) => {
                    field.onChange(
                      checked === true
                        ? [...selectedRoles, role.value]
                        : selectedRoles.filter((value) => value !== role.value)
                    );
                  }}
                />
              ))}
            </Stack>
            {fieldError(error) && <FieldError>{fieldError(error)}</FieldError>}
          </FieldSet>
        );
      }}
    />
  );
}

function CouchbaseBucketFields() {
  const { control, setValue } = useFormContext<TCouchbaseValues>();
  const useAdvancedBuckets = useWatch({ control, name: "inputs.useAdvancedBuckets" });
  const buckets = useWatch({ control, name: "inputs.buckets" });
  const advancedBuckets: TCouchbaseBuckets = Array.isArray(buckets) ? buckets : [];
  const updateBuckets = (mutate: (next: TCouchbaseBuckets) => void) => {
    const nextBuckets = structuredClone(advancedBuckets);
    mutate(nextBuckets);
    setValue("inputs.buckets", nextBuckets, { shouldDirty: true });
  };

  return (
    <ProviderGroup id="couchbase-buckets" presentation="panel" surface title="存储桶">
      <Controller
        control={control}
        name="inputs.useAdvancedBuckets"
        render={({ field }) => (
          <Switch
            ref={field.ref}
            layout="row"
            label="高级存储桶配置"
            description="按存储桶、作用域和集合而非匹配模式限制访问权限。"
            checked={Boolean(field.value)}
            onBlur={field.onBlur}
            onCheckedChange={(checked) => {
              field.onChange(checked);
              setValue("inputs.buckets", checked ? [] : "*", { shouldDirty: true });
            }}
          />
        )}
      />

      {!useAdvancedBuckets ? (
        <Controller
          control={control}
          name="inputs.buckets"
          render={({ field, fieldState: { error } }) => (
            <Field
              wide
              label="存储桶访问权限"
              description="以英文逗号分隔的存储桶名称，或填写 * 表示全部。"
              error={fieldError(error)}
            >
              <Input
                value={typeof field.value === "string" ? field.value : "*"}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(error)}
              />
            </Field>
          )}
        />
      ) : (
        <Stack gap={12} align="start">
          {advancedBuckets.map((bucket, bucketIndex) => (
            <div
              key={bucketIndex}
              className="w-full border border-[color:var(--cipher-line-soft)] p-3"
            >
              <Stack gap={12}>
                <Controller
                  control={control}
                  name={`inputs.buckets.${bucketIndex}.name`}
                  render={({ field, fieldState: { error } }) => (
                    <Field wide label="存储桶名称" error={fieldError(error)}>
                      <RemovableRow
                        label={`移除存储桶 ${bucketIndex + 1}`}
                        onRemove={() =>
                          setValue(
                            "inputs.buckets",
                            advancedBuckets.filter((_, index) => index !== bucketIndex),
                            { shouldDirty: true }
                          )
                        }
                      >
                        <Input {...field} placeholder="存储桶名称" invalid={Boolean(error)} />
                      </RemovableRow>
                    </Field>
                  )}
                />

                <FieldSet>
                  <FieldLegend variant="label">范围</FieldLegend>
                  <FieldDescription>
                    留空以授予对此存储桶中所有作用域的访问权限。
                  </FieldDescription>
                  <Stack gap={12} align="start">
                    {(bucket.scopes ?? []).map((scope, scopeIndex) => (
                      <Stack key={scopeIndex} gap={12} className="w-full">
                        <Controller
                          control={control}
                          name={`inputs.buckets.${bucketIndex}.scopes.${scopeIndex}.name`}
                          render={({ field, fieldState: { error } }) => (
                            <Field wide label="作用域名称" error={fieldError(error)}>
                              <RemovableRow
                                label={`从存储桶 ${bucketIndex + 1} 移除作用域 ${scopeIndex + 1}`}
                                onRemove={() =>
                                  updateBuckets((nextBuckets) => {
                                    const currentBucket = nextBuckets[bucketIndex];
                                    currentBucket.scopes = (currentBucket.scopes ?? []).filter(
                                      (_, index) => index !== scopeIndex
                                    );
                                  })
                                }
                              >
                                <Input
                                  {...field}
                                  placeholder="作用域名称"
                                  invalid={Boolean(error)}
                                />
                              </RemovableRow>
                            </Field>
                          )}
                        />
                        <FieldSet>
                          <FieldLegend variant="label">集合（可选）</FieldLegend>
                          <FieldDescription>
                            留空以授予对此作用域中所有集合的访问权限。
                          </FieldDescription>
                          <Stack gap={12} align="start">
                            {(scope.collections ?? []).map((_collection, collectionIndex) => (
                              <Controller
                                key={collectionIndex}
                                control={control}
                                name={`inputs.buckets.${bucketIndex}.scopes.${scopeIndex}.collections.${collectionIndex}`}
                                render={({ field, fieldState: { error } }) => (
                                  <Field wide label="集合名称" error={fieldError(error)}>
                                    <RemovableRow
                                      label={`从作用域 ${scopeIndex + 1} 移除集合 ${collectionIndex + 1}`}
                                      onRemove={() =>
                                        updateBuckets((nextBuckets) => {
                                          const currentScope =
                                            nextBuckets[bucketIndex].scopes?.[scopeIndex];
                                          if (currentScope) {
                                            currentScope.collections = (
                                              currentScope.collections ?? []
                                            ).filter((_, index) => index !== collectionIndex);
                                          }
                                        })
                                      }
                                    >
                                      <Input
                                        {...field}
                                        placeholder="集合名称"
                                        invalid={Boolean(error)}
                                      />
                                    </RemovableRow>
                                  </Field>
                                )}
                              />
                            ))}
                            <Button
                              variant="outline"
                              type="button"
                              size="sm"
                              icon="plus"
                              onClick={() =>
                                updateBuckets((nextBuckets) => {
                                  const currentScope =
                                    nextBuckets[bucketIndex].scopes?.[scopeIndex];
                                  if (currentScope) {
                                    currentScope.collections = [
                                      ...(currentScope.collections ?? []),
                                      ""
                                    ];
                                  }
                                })
                              }
                            >
                              添加集合
                            </Button>
                          </Stack>
                        </FieldSet>
                      </Stack>
                    ))}
                    <Button
                      variant="outline"
                      type="button"
                      size="sm"
                      icon="plus"
                      onClick={() =>
                        updateBuckets((nextBuckets) => {
                          const currentBucket = nextBuckets[bucketIndex];
                          currentBucket.scopes = [
                            ...(currentBucket.scopes ?? []),
                            { name: "", collections: [] }
                          ];
                        })
                      }
                    >
                      添加作用域
                    </Button>
                  </Stack>
                </FieldSet>
              </Stack>
            </div>
          ))}
          <Button
            variant="outline"
            type="button"
            size="sm"
            icon="plus"
            onClick={() =>
              setValue("inputs.buckets", [...advancedBuckets, { name: "", scopes: [] }], {
                shouldDirty: true
              })
            }
          >
            添加存储桶
          </Button>
        </Stack>
      )}
    </ProviderGroup>
  );
}

function CouchbasePasswordFields() {
  const { control } = useFormContext<TCouchbaseValues>();
  const length = useWatch({ control, name: "inputs.passwordRequirements.length" });
  const required = useWatch({ control, name: "inputs.passwordRequirements.required" });
  const requiredCount = Object.values(required ?? {}).reduce(
    (total, count) => total + Number(count ?? 0),
    0
  );
  const exceedsLength = typeof length === "number" && requiredCount > length;
  const total = `Total required characters: ${requiredCount}${
    exceedsLength ? ` (exceeds length of ${length})` : ""
  }`;

  return (
    <ProviderGroup
      id="couchbase-password-requirements"
      presentation="collapse"
      title="密码配置（可选）"
    >
      <FieldDescription>密码长度必须为 8 到 128 个字符。</FieldDescription>
      <ProviderFields fields={passwordRequirementFields} />
      {exceedsLength ? (
        <FieldError>{total}</FieldError>
      ) : (
        <FieldDescription>{total}</FieldDescription>
      )}
    </ProviderGroup>
  );
}

function CouchbaseFields({ mode }: Pick<DynamicSecretRendererProps, "mode">) {
  return (
    <>
      <ProviderGroup id="couchbase-connection" presentation="panel">
        <ProviderFields fields={couchbaseConnectionFields} />
        <CouchbaseRolesField />
        <ProviderFields fields={usernameTemplateField} />
      </ProviderGroup>
      <CouchbaseBucketFields />
      <CouchbasePasswordFields />
      {mode === "edit" && <MetadataFields id="couchbase-metadata" />}
    </>
  );
}

export const couchbaseFlowProvider = defineFlowProvider({
  provider: DynamicSecretProviders.Couchbase,
  label: "Couchbase",
  schema: couchbaseCreateFormSchema,
  getDefaultValues: getCouchbaseCreateDefaultValues,
  toPayload: getCouchbaseCreatePayload,
  Renderer: CouchbaseFields,
  submitLabel: "Submit",
  edit: {
    schema: couchbaseEditFormSchema,
    getDefaultValues: getCouchbaseEditDefaultValues,
    toPayload: getCouchbaseEditPayload,
    submitLabel: "Save",
    successMessage: "Successfully updated dynamic secret"
  }
});

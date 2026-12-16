import { type ComponentProps, useEffect, useState } from "react";
import { Controller, useFieldArray, useWatch } from "react-hook-form";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Code } from "@infisical/cipher/ui/code";
import { Combobox, type ComboboxOption } from "@infisical/cipher/ui/combobox";
import { FieldError, FieldLegend, FieldSet } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { SmallText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";

import type { TCloudflarePermissionGroup } from "@app/hooks/api/appConnections/cloudflare/types";

import { useV4Adapter } from "../../../../../../data/adapters";
import {
  InfoTip,
  ReviewSection,
  RotationField,
  type RotationViews,
  SecretsMappingFields,
  SelectField,
  TextField,
  useConnectionId,
  useConnectionOptions,
  useRotationForm
} from "../fields";
import { ROTATION_TEMPLATES } from "../model";
import {
  CLOUDFLARE_POLICY_EFFECT_MAP,
  CLOUDFLARE_POLICY_SCOPE_MAP,
  CLOUDFLARE_POLICY_SCOPE_RESOURCE_MAP,
  CLOUDFLARE_R2_ACCESS_LEVEL_MAP,
  CLOUDFLARE_R2_JURISDICTION_MAP,
  CLOUDFLARE_TOKEN_NAME_MAX_LENGTH,
  CloudflareApiTokenPolicyEffect,
  CloudflareApiTokenPolicyScope,
  CloudflareR2AccessLevel,
  getR2BucketLabel,
  OpenRouterLimitReset,
  r2BucketKey,
  SecretRotation,
  type TCloudflareApiTokenPolicyRow,
  type TCloudflareR2BucketSelection
} from "../schemas";
import { StripePermissionSelector } from "./cloud-stripe";

const toOptions = (map: Record<string, string>) =>
  Object.entries(map).map(([value, label]) => ({ value, label }));

const asOptions = (items: { id: string; name: string }[]): ComboboxOption[] =>
  items.map(({ id, name }) => ({ value: id, label: name }));

function PickerField({
  name,
  label,
  tooltip,
  optional,
  description,
  placeholder,
  options,
  multiple,
  disabled
}: {
  name: string;
  label: string;
  tooltip?: string;
  optional?: boolean;
  description?: string;
  placeholder: string;
  options: ComboboxOption[];
  multiple?: boolean;
  disabled?: boolean;
}) {
  const { control } = useRotationForm();
  const connectionId = useConnectionId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <RotationField
          label={label}
          tooltip={tooltip}
          optional={optional}
          description={description}
          error={error?.message}
        >
          {multiple ? (
            <Combobox
              ref={field.ref}
              multiple
              label={label}
              value={field.value ?? []}
              onValueChange={field.onChange}
              options={options}
              placeholder={placeholder}
              disabled={!connectionId || disabled}
              invalid={Boolean(error)}
            />
          ) : (
            <Combobox
              ref={field.ref}
              label={label}
              value={field.value ?? ""}
              onValueChange={(value) => field.onChange(value || undefined)}
              options={options}
              placeholder={placeholder}
              disabled={!connectionId || disabled}
              invalid={Boolean(error)}
            />
          )}
        </RotationField>
      )}
    />
  );
}

function IpListInput({
  value,
  onChange,
  ...props
}: Omit<ComponentProps<typeof Textarea>, "value" | "onChange"> & {
  value?: string[];
  onChange: (value: string[]) => void;
}) {
  const [rawValue, setRawValue] = useState((value ?? []).join("\n"));
  return (
    <Textarea
      {...props}
      rows={4}
      value={rawValue}
      onChange={(event) => {
        setRawValue(event.target.value);
        onChange(
          event.target.value
            .split(/[\n,]/)
            .map((entry) => entry.trim())
            .filter(Boolean)
        );
      }}
      placeholder={"199.27.128.0/21\n2400:cb00::/32"}
    />
  );
}

function IpListField({ name, label, tooltip }: { name: string; label: string; tooltip: string }) {
  const { control } = useRotationForm();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <RotationField label={label} tooltip={tooltip} optional error={error?.message}>
          <IpListInput value={field.value} onChange={field.onChange} />
        </RotationField>
      )}
    />
  );
}

const DEFAULT_POLICY: TCloudflareApiTokenPolicyRow = {
  effect: CloudflareApiTokenPolicyEffect.Allow,
  scope: CloudflareApiTokenPolicyScope.Account,
  zoneIds: [],
  permissionGroupId: ""
};

const permissionGroupOptionsFor = (
  groups: TCloudflarePermissionGroup[],
  scope: CloudflareApiTokenPolicyScope
) =>
  asOptions(
    groups.filter(
      (group) =>
        !group.scopes.length || group.scopes.includes(CLOUDFLARE_POLICY_SCOPE_RESOURCE_MAP[scope])
    )
  );

function CloudflareApiTokenParameters() {
  const { control, getValues, setValue } = useRotationForm();
  const adapter = useV4Adapter("secrets");
  const zones = useConnectionOptions(adapter.useCloudflareAccountZones);
  const permissionGroups = useConnectionOptions(adapter.useCloudflarePermissionGroups);
  const policies = useWatch({ control, name: "parameters.policies" }) as
    | TCloudflareApiTokenPolicyRow[]
    | undefined;
  const policyFields = useFieldArray({ control, name: "parameters.policies" });

  useEffect(() => {
    if (!getValues("parameters.policies")?.length) {
      setValue("parameters.policies", [DEFAULT_POLICY]);
    }
  }, [getValues, setValue]);

  return (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">常规</TabsTrigger>
        <TabsTrigger value="restrictions">限制</TabsTrigger>
      </TabsList>
      <TabsContent value="general">
        <Stack gap={16}>
          <TextField
            name="parameters.name"
            label="令牌名称"
            tooltip="生成的 Cloudflare API 令牌名称。系统会附加时间戳，使每次轮换的令牌各不相同。"
            placeholder="infisical-rotated-token"
            maxLength={CLOUDFLARE_TOKEN_NAME_MAX_LENGTH}
          />
          <FieldSet>
            <Inline gap={4} wrap={false}>
              <FieldLegend variant="label">访问策略</FieldLegend>
              <InfoTip content="每一行可为整个账户、账户中的所有区域或指定的一组区域授予一个权限组。指向相同资源的多个行将合并为单条 Cloudflare 策略。" />
            </Inline>
            <Stack gap={12}>
              {policyFields.fields.map(({ id }, i) => {
                const scope = policies?.[i]?.scope ?? CloudflareApiTokenPolicyScope.Account;
                const showZones = scope === CloudflareApiTokenPolicyScope.Zones;
                return (
                  <Card
                    key={id}
                    size="sm"
                    title={`策略 ${i + 1}`}
                    action={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="删除策略"
                        onClick={() => {
                          const current = getValues("parameters.policies");
                          if (current && current.length > 1) {
                            policyFields.remove(i);
                          } else {
                            setValue("parameters.policies", [DEFAULT_POLICY]);
                          }
                        }}
                      >
                        <Icon name="trash" />
                      </Button>
                    }
                  >
                    <Grid columns={2} gap={12}>
                      <SelectField
                        name={`parameters.policies.${i}.effect`}
                        label="效果"
                        options={toOptions(CLOUDFLARE_POLICY_EFFECT_MAP)}
                      />
                      <Controller
                        control={control}
                        name={`parameters.policies.${i}.scope`}
                        render={({ field, fieldState: { error } }) => (
                          <RotationField label="范围" error={error?.message}>
                            <Select
                              value={field.value}
                              onValueChange={(next) => {
                                if (!next || next === field.value) return;
                                field.onChange(next);
                                setValue(`parameters.policies.${i}.zoneIds`, []);
                                setValue(`parameters.policies.${i}.permissionGroupId`, "");
                              }}
                              options={toOptions(CLOUDFLARE_POLICY_SCOPE_MAP)}
                              invalid={Boolean(error)}
                            />
                          </RotationField>
                        )}
                      />
                      {showZones && (
                        <PickerField
                          multiple
                          name={`parameters.policies.${i}.zoneIds`}
                          label="区域"
                          placeholder="选择区域..."
                          options={asOptions(zones)}
                        />
                      )}
                      <div className={showZones ? undefined : "col-span-2"}>
                        <PickerField
                          name={`parameters.policies.${i}.permissionGroupId`}
                          label="权限组"
                          placeholder="选择权限组..."
                          options={permissionGroupOptionsFor(permissionGroups, scope)}
                        />
                      </div>
                    </Grid>
                  </Card>
                );
              })}
              <div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  icon="plus"
                  onClick={() => policyFields.append(DEFAULT_POLICY)}
                >
                  添加策略
                </Button>
              </div>
            </Stack>
          </FieldSet>
        </Stack>
      </TabsContent>
      <TabsContent value="restrictions">
        <Stack gap={16}>
          <IpListField
            name="parameters.allowedIps"
            label="允许的 IP"
            tooltip="生成的令牌仅限从以下 IP 地址或 CIDR 网段使用。每行一个条目，留空则允许任何 IP。"
          />
          <IpListField
            name="parameters.disallowedIps"
            label="禁止的 IP"
            tooltip="生成的令牌不能从这些 IP 地址或 CIDR 网段使用。每行一个条目。"
          />
        </Stack>
      </TabsContent>
    </Tabs>
  );
}

function CloudflareR2AccessKeyParameters() {
  const { control } = useRotationForm();
  const connectionId = useConnectionId();
  const fetchedBuckets = useConnectionOptions(useV4Adapter("secrets").useCloudflareR2Buckets);
  const selectedBuckets = useWatch({ control, name: "parameters.buckets" }) as
    | TCloudflareR2BucketSelection[]
    | undefined;
  const fetchedKeys = new Set(fetchedBuckets.map(r2BucketKey));
  const buckets = [
    ...fetchedBuckets,
    ...(selectedBuckets ?? []).filter((bucket) => !fetchedKeys.has(r2BucketKey(bucket)))
  ];
  return (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">常规</TabsTrigger>
        <TabsTrigger value="restrictions">限制</TabsTrigger>
      </TabsList>
      <TabsContent value="general">
        <Stack gap={16}>
          <TextField
            name="parameters.name"
            label="令牌名称"
            tooltip="所生成的用于支持访问密钥的 Cloudflare API 令牌名称。系统会附加时间戳，确保每次轮换的密钥各不相同。"
            placeholder="infisical-r2-access-key"
            maxLength={CLOUDFLARE_TOKEN_NAME_MAX_LENGTH}
          />
          <Controller
            control={control}
            name="parameters.buckets"
            render={({ field, fieldState: { error } }) => (
              <RotationField
                label="存储桶"
                tooltip="生成的访问密钥可操作的 R2 存储桶。存储桶按名称授权，因此在 Cloudflare 中重命名存储桶后需要更新此轮换。"
                error={error?.message}
              >
                <Combobox
                  ref={field.ref}
                  multiple
                  label="存储桶"
                  value={((field.value ?? []) as TCloudflareR2BucketSelection[]).map(r2BucketKey)}
                  onValueChange={(keys) =>
                    field.onChange(
                      keys
                        .map((key) => buckets.find((bucket) => r2BucketKey(bucket) === key))
                        .filter(Boolean)
                    )
                  }
                  options={buckets.map((bucket) => ({
                    value: r2BucketKey(bucket),
                    label: bucket.name,
                    meta: CLOUDFLARE_R2_JURISDICTION_MAP[bucket.jurisdiction]
                  }))}
                  placeholder="选择存储桶..."
                  disabled={!connectionId}
                  invalid={Boolean(error)}
                />
              </RotationField>
            )}
          />
          <SelectField
            name="parameters.accessLevel"
            label="访问级别"
            tooltip="生成的密钥在所选存储桶上可执行的操作。只读允许 get 和 list；读写还允许 put 和 delete。"
            options={toOptions(CLOUDFLARE_R2_ACCESS_LEVEL_MAP)}
            defaultValue={CloudflareR2AccessLevel.ObjectRead}
          />
        </Stack>
      </TabsContent>
      <TabsContent value="restrictions">
        <Stack gap={16}>
          <IpListField
            name="parameters.allowedIps"
            label="允许的 IP"
            tooltip="生成的访问密钥仅限从以下 IP 地址或 CIDR 网段使用。每行一个条目，留空则允许任何 IP。"
          />
          <IpListField
            name="parameters.disallowedIps"
            label="禁止的 IP"
            tooltip="生成的访问密钥禁止从以下 IP 地址或 CIDR 网段使用。每行一个条目。"
          />
        </Stack>
      </TabsContent>
    </Tabs>
  );
}

function StripeApiKeyParameters() {
  const { control } = useRotationForm();
  return (
    <>
      <TextField
        name="parameters.keyName"
        label="密钥名称"
        tooltip="可选。此轮换在 Stripe 中创建的每个密钥的名称。Infisical 会在每个名称后附加时间戳，以便区分新旧密钥。若留空，名称默认为 infisical-managed。"
        placeholder="例如 payments-service"
      />
      <Controller
        control={control}
        name="parameters.permissions"
        render={({ field, fieldState: { error } }) => (
          <Stack gap={4}>
            <StripePermissionSelector value={field.value ?? []} onChange={field.onChange} />
            {error?.message && <FieldError>{error.message}</FieldError>}
          </Stack>
        )}
      />
    </>
  );
}

const LITELLM_API_KEY_NAME_MAX_LENGTH = 100;

const DEFAULT_LITELLM_OPTIONS = `{
  "max_budget": null,
  "tpm_limit": null,
  "rpm_limit": null,
  "metadata": {}
}`;

function LiteLLMApiKeyParameters() {
  const adapter = useV4Adapter("secrets");
  const users = useConnectionOptions(adapter.useLiteLLMUsers);
  const teams = useConnectionOptions(adapter.useLiteLLMTeams);
  const models = useConnectionOptions(adapter.useLiteLLMModels);
  return (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">常规</TabsTrigger>
        <TabsTrigger value="advanced">高级</TabsTrigger>
      </TabsList>
      <TabsContent value="general">
        <Stack gap={16}>
          <TextField
            name="parameters.name"
            label="密钥名称"
            tooltip="生成的密钥的描述性名称。Infisical 会附加时间戳，以确保每次轮换的密钥保持唯一并记录其创建时间。"
            placeholder="my-rotated-key"
            maxLength={LITELLM_API_KEY_NAME_MAX_LENGTH}
          />
          <PickerField
            name="parameters.userId"
            label="用户"
            optional
            tooltip="将生成的密钥关联到 LiteLLM 用户。按邮箱搜索。"
            placeholder="搜索用户..."
            options={asOptions(users)}
          />
          <PickerField
            name="parameters.teamId"
            label="团队"
            optional
            tooltip="将生成的密钥关联到 LiteLLM 团队。按团队别名搜索。"
            placeholder="搜索团队..."
            options={asOptions(teams)}
          />
          <PickerField
            multiple
            name="parameters.models"
            label="模型"
            optional
            tooltip="将生成的密钥限制为特定模型。留空则允许所有模型。"
            placeholder="选择模型..."
            options={asOptions(models)}
          />
        </Stack>
      </TabsContent>
      <TabsContent value="advanced">
        <Stack gap={16}>
          <TextField
            name="parameters.additionalOptions"
            label="额外密钥选项（JSON）"
            optional
            tooltip="常用字段：max_budget（数字）、tpm_limit / rpm_limit（数字）、metadata（对象）。user_id、team_id 和 models 在常规选项卡中设置；key_alias、auto_rotate、rotation_interval、duration、send_invite_email 和 key_type 由 Infisical 管理，无法在此处设置。"
            placeholder={DEFAULT_LITELLM_OPTIONS}
            defaultValue={DEFAULT_LITELLM_OPTIONS}
            multiline
            rows={10}
          />
        </Stack>
      </TabsContent>
    </Tabs>
  );
}

const OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH = 100;
const NO_RESET_VALUE = "none";

const LIMIT_RESET_OPTIONS = [
  { label: "不重置", value: NO_RESET_VALUE },
  { label: "每日", value: OpenRouterLimitReset.Daily },
  { label: "每周", value: OpenRouterLimitReset.Weekly },
  { label: "每月", value: OpenRouterLimitReset.Monthly }
];

function OpenRouterApiKeyParameters() {
  const { control } = useRotationForm();
  const workspaces = useConnectionOptions(useV4Adapter("secrets").useOpenRouterWorkspaces);
  const [limit, id] = useWatch({ control, name: ["parameters.limit", "id"] });
  const isUpdate = Boolean(id);
  return (
    <>
      <PickerField
        name="parameters.workspaceId"
        label="工作区"
        optional
        tooltip="要在其中创建 API 密钥的 OpenRouter 工作空间。留空则使用您的 OpenRouter 默认工作空间。创建轮换后不可更改。"
        description={isUpdate ? "无法更新。" : undefined}
        placeholder="选择工作区..."
        options={asOptions(workspaces)}
        disabled={isUpdate}
      />
      <TextField
        name="parameters.name"
        label="密钥名称"
        tooltip="生成的 API 密钥的描述性名称"
        placeholder="我的已轮换 API 密钥"
        maxLength={OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH}
      />
      <Controller
        control={control}
        name="parameters.limit"
        render={({ field, fieldState: { error } }) => (
          <RotationField
            label="信用额度 (USD)"
            optional
            tooltip="所生成 API 密钥的可选支出限额（USD）"
            error={error?.message}
          >
            <Input
              ref={field.ref}
              name={field.name}
              type="number"
              value={field.value ?? ""}
              onBlur={field.onBlur}
              onChange={(event) => {
                const { value } = event.target;
                field.onChange(value === "" ? null : Number(value));
              }}
              placeholder="留空表示不限制"
              invalid={Boolean(error)}
            />
          </RotationField>
        )}
      />
      <Controller
        control={control}
        name="parameters.limitReset"
        render={({ field, fieldState: { error } }) => (
          <RotationField
            label="限制重置周期"
            optional
            tooltip="消费限额的重置频率（每日、每周或每月）。重置将在 UTC 午夜进行。"
            error={error?.message}
          >
            <Select
              disabled={!limit}
              value={field.value ?? NO_RESET_VALUE}
              onValueChange={(value) => field.onChange(value === NO_RESET_VALUE ? null : value)}
              options={LIMIT_RESET_OPTIONS}
              invalid={Boolean(error)}
            />
          </RotationField>
        )}
      />
      <Controller
        control={control}
        name="parameters.includeByokInLimit"
        render={({ field }) => (
          <Switch
            ref={field.ref}
            label="包含 BYOK"
            description={
              field.value
                ? "BYOK 用量将计入此密钥的支出限额。"
                : "仅 OpenRouter 额度计入该限额。"
            }
            layout="row"
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
          />
        )}
      />
    </>
  );
}

const apiKeyMappings = (type: SecretRotation) =>
  function ApiKeyMappings() {
    return (
      <SecretsMappingFields
        items={[
          {
            name: "API Key",
            key: "apiKey",
            placeholder: ROTATION_TEMPLATES[type].secretsMapping.apiKey
          }
        ]}
      />
    );
  };

function CloudflareApiTokenMappings() {
  const { secretsMapping } = ROTATION_TEMPLATES[SecretRotation.CloudflareApiToken];
  return (
    <SecretsMappingFields
      items={[
        { name: "Token ID", key: "tokenId", placeholder: secretsMapping.tokenId },
        { name: "API Token", key: "apiToken", placeholder: secretsMapping.apiToken }
      ]}
    />
  );
}

function CloudflareR2AccessKeyMappings() {
  const { secretsMapping } = ROTATION_TEMPLATES[SecretRotation.CloudflareR2AccessKey];
  return (
    <SecretsMappingFields
      items={[
        { name: "Access Key ID", key: "accessKeyId", placeholder: secretsMapping.accessKeyId },
        {
          name: "Secret Access Key",
          key: "secretAccessKey",
          placeholder: secretsMapping.secretAccessKey
        }
      ]}
    />
  );
}

const useReviewValues = () => {
  const { control } = useRotationForm();
  const [parameters, mapping] = useWatch({ control, name: ["parameters", "secretsMapping"] });
  return {
    parameters: (parameters ?? {}) as Record<string, unknown>,
    mapping: (mapping ?? {}) as Record<string, string | undefined>
  };
};

const ipListItems = (parameters: Record<string, unknown>) => {
  const allowedIps = parameters.allowedIps as string[] | undefined;
  const disallowedIps = parameters.disallowedIps as string[] | undefined;
  return [
    ...(allowedIps?.length ? [["Allowed IPs", allowedIps.join(", ")] as const] : []),
    ...(disallowedIps?.length ? [["Disallowed IPs", disallowedIps.join(", ")] as const] : [])
  ];
};

function CloudflareApiTokenReview() {
  const { parameters, mapping } = useReviewValues();
  const adapter = useV4Adapter("secrets");
  const zones = useConnectionOptions(adapter.useCloudflareAccountZones);
  const permissionGroups = useConnectionOptions(adapter.useCloudflarePermissionGroups);
  const policies = (parameters.policies ?? []) as TCloudflareApiTokenPolicyRow[];
  const scopeLabel = ({ scope, zoneIds }: TCloudflareApiTokenPolicyRow) =>
    scope !== CloudflareApiTokenPolicyScope.Zones
      ? CLOUDFLARE_POLICY_SCOPE_MAP[scope]
      : (zoneIds ?? [])
          .map((zoneId) => zones.find((zone) => zone.id === zoneId)?.name ?? zoneId)
          .join(", ");
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Token Name", parameters.name as string],
          ...policies.map(
            (policy, i) =>
              [
                `Policy ${i + 1}`,
                <Inline key={`policy-${i + 1}`} gap={8}>
                  <span>{CLOUDFLARE_POLICY_EFFECT_MAP[policy.effect]}</span>
                  <Badge tone="soft">{scopeLabel(policy)}</Badge>
                  <SmallText muted>
                    {permissionGroups.find((group) => group.id === policy.permissionGroupId)
                      ?.name ?? policy.permissionGroupId}
                  </SmallText>
                </Inline>
              ] as const
          ),
          ...ipListItems(parameters)
        ]}
      />
      <ReviewSection
        label="密钥映射"
        items={[
          ["Token ID", mapping.tokenId],
          ["API Token", mapping.apiToken]
        ]}
      />
    </>
  );
}

function CloudflareR2AccessKeyReview() {
  const { parameters, mapping } = useReviewValues();
  const buckets = (parameters.buckets ?? []) as TCloudflareR2BucketSelection[];
  const accessLevel = parameters.accessLevel as CloudflareR2AccessLevel | undefined;
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Token Name", parameters.name as string],
          [
            "Buckets",
            buckets.length ? (
              <Inline gap={8}>
                {buckets.map((bucket) => (
                  <Badge key={r2BucketKey(bucket)} tone="soft">
                    {getR2BucketLabel(bucket)}
                  </Badge>
                ))}
              </Inline>
            ) : undefined
          ],
          ["Access Level", accessLevel && CLOUDFLARE_R2_ACCESS_LEVEL_MAP[accessLevel]],
          ...ipListItems(parameters)
        ]}
      />
      <ReviewSection
        label="密钥映射"
        items={[
          ["Access Key ID", mapping.accessKeyId],
          ["Secret Access Key", mapping.secretAccessKey]
        ]}
      />
    </>
  );
}

const MAX_PERMISSIONS_PREVIEW = 5;

const summarizePermissions = (permissions: string[]) => {
  const preview = permissions.slice(0, MAX_PERMISSIONS_PREVIEW).join(", ");
  const remaining = permissions.length - MAX_PERMISSIONS_PREVIEW;
  return remaining > 0
    ? `${permissions.length} selected: ${preview}, +${remaining} more`
    : `${permissions.length} selected: ${preview}`;
};

function StripeApiKeyReview() {
  const { parameters, mapping } = useReviewValues();
  const keyName = parameters.keyName as string | undefined;
  const permissions = (parameters.permissions ?? []) as string[];
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ...(keyName ? [["Key Name", keyName] as const] : []),
          ...(permissions.length
            ? [["Permissions", summarizePermissions(permissions)] as const]
            : [])
        ]}
      />
      <ReviewSection label="密钥映射" items={[["API Key", mapping.apiKey]]} />
    </>
  );
}

function LiteLLMApiKeyReview() {
  const { parameters, mapping } = useReviewValues();
  const userId = parameters.userId as string | undefined;
  const teamId = parameters.teamId as string | undefined;
  const models = parameters.models as string[] | undefined;
  const additionalOptions = parameters.additionalOptions as string | undefined;
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Key Name", parameters.name as string],
          ...(userId ? [["User", userId] as const] : []),
          ...(teamId ? [["Team", teamId] as const] : []),
          ...(models?.length ? [["Models", models.join(", ")] as const] : []),
          [
            "Additional Options",
            additionalOptions ? (
              <Code block format="plain" wrap maxHeight={160}>
                {additionalOptions}
              </Code>
            ) : undefined
          ]
        ]}
      />
      <ReviewSection label="密钥映射" items={[["API Key", mapping.apiKey]]} />
    </>
  );
}

const LIMIT_RESET_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly"
};

function OpenRouterApiKeyReview() {
  const { parameters, mapping } = useReviewValues();
  const workspaceId = parameters.workspaceId as string | undefined;
  const limit = parameters.limit as number | null | undefined;
  const limitReset = parameters.limitReset as string | null | undefined;
  const includeByokInLimit = parameters.includeByokInLimit as boolean | null | undefined;
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Key Name", parameters.name as string],
          ...(workspaceId ? [["Workspace ID", workspaceId] as const] : []),
          ...(limit != null ? [["Credit Limit", `$${limit} USD`] as const] : []),
          ...(limitReset
            ? [["Reset Limit", LIMIT_RESET_LABELS[limitReset] || limitReset] as const]
            : []),
          ...(includeByokInLimit != null
            ? [["Include BYOK in limit", includeByokInLimit ? "Yes" : "No"] as const]
            : [])
        ]}
      />
      <ReviewSection label="密钥映射" items={[["API Key", mapping.apiKey]]} />
    </>
  );
}

export const cloudRotationViews = {
  [SecretRotation.CloudflareApiToken]: {
    Parameters: CloudflareApiTokenParameters,
    Mappings: CloudflareApiTokenMappings,
    Review: CloudflareApiTokenReview
  },
  [SecretRotation.CloudflareR2AccessKey]: {
    Parameters: CloudflareR2AccessKeyParameters,
    Mappings: CloudflareR2AccessKeyMappings,
    Review: CloudflareR2AccessKeyReview
  },
  [SecretRotation.StripeApiKey]: {
    Parameters: StripeApiKeyParameters,
    Mappings: apiKeyMappings(SecretRotation.StripeApiKey),
    Review: StripeApiKeyReview
  },
  [SecretRotation.LiteLLMApiKey]: {
    Parameters: LiteLLMApiKeyParameters,
    Mappings: apiKeyMappings(SecretRotation.LiteLLMApiKey),
    Review: LiteLLMApiKeyReview
  },
  [SecretRotation.OpenRouterApiKey]: {
    Parameters: OpenRouterApiKeyParameters,
    Mappings: apiKeyMappings(SecretRotation.OpenRouterApiKey),
    Review: OpenRouterApiKeyReview
  }
} satisfies Partial<Record<SecretRotation, RotationViews>>;

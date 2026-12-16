import { useMemo } from "react";
import { Controller, useFormContext } from "react-hook-form";

import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Combobox,
  Field,
  FieldError,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useCloudflareConnectionListR2Buckets } from "@app/hooks/api/appConnections/cloudflare";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { TSecretRotationV2Form } from "../schemas";
import {
  CLOUDFLARE_R2_ACCESS_LEVEL_MAP,
  CLOUDFLARE_R2_JURISDICTION_MAP,
  r2BucketKey,
  TCloudflareR2BucketSelection
} from "../schemas/cloudflare-r2-access-key-rotation-schema";
import { CLOUDFLARE_TOKEN_NAME_MAX_LENGTH } from "../schemas/shared";
import { CloudflareIpListField } from "./shared";

type TCloudflareR2AccessKeyForm = TSecretRotationV2Form & {
  type: SecretRotation.CloudflareR2AccessKey;
};

enum ParameterTab {
  General = "general",
  Restrictions = "restrictions"
}

// One source for the picker label's content and order: the JSX dims the jurisdiction, and Combobox
// filters on the plain-text join, so the two must not drift apart.
const bucketLabelParts = ({ name, jurisdiction }: TCloudflareR2BucketSelection) =>
  [name, CLOUDFLARE_R2_JURISDICTION_MAP[jurisdiction]] as const;

const formatBucketOptionLabel = (bucket: TCloudflareR2BucketSelection) => {
  const [name, jurisdiction] = bucketLabelParts(bucket);

  return (
    <span>
      {name} <span className="text-muted">{jurisdiction}</span>
    </span>
  );
};

const getBucketSearchLabel = (bucket: TCloudflareR2BucketSelection) =>
  bucketLabelParts(bucket).join(" ");

export const CloudflareR2AccessKeyRotationParametersFields = () => {
  const { control, watch } = useFormContext<TCloudflareR2AccessKeyForm>();

  const connectionId = watch("connection.id");
  const selectedBuckets = watch("parameters.buckets");

  const { data: buckets, isPending: isBucketsPending } = useCloudflareConnectionListR2Buckets(
    connectionId,
    { enabled: Boolean(connectionId) }
  );

  // A bucket stored on the rotation but no longer returned by Cloudflare (renamed or deleted) is kept
  // in the options so editing the rotation cannot silently drop it from the token's policy.
  const bucketOptions = useMemo<TCloudflareR2BucketSelection[]>(() => {
    const fetched = buckets ?? [];
    const fetchedKeys = new Set(fetched.map(r2BucketKey));

    const orphans = (selectedBuckets ?? []).filter(
      (selection) => !fetchedKeys.has(r2BucketKey(selection))
    );

    return [...fetched, ...orphans];
  }, [buckets, selectedBuckets]);

  return (
    <Tabs defaultValue={ParameterTab.General}>
      <TabsList variant="project" className="w-full justify-start">
        <TabsTrigger value={ParameterTab.General}>常规</TabsTrigger>
        <TabsTrigger value={ParameterTab.Restrictions}>限制</TabsTrigger>
      </TabsList>
      <TabsContent value={ParameterTab.General} className="space-y-4">
        <Controller
          control={control}
          name="parameters.name"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="所生成的用于支持访问密钥的 Cloudflare API 令牌名称。系统会附加时间戳，确保每次轮换的密钥各不相同。">
                令牌名称
              </FieldLabelWithTooltip>
              <Input
                {...field}
                placeholder="infisical-r2-access-key"
                maxLength={CLOUDFLARE_TOKEN_NAME_MAX_LENGTH}
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.buckets"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="生成的访问密钥可操作的 R2 存储桶。存储桶按名称授权，因此在 Cloudflare 中重命名存储桶后需要更新此轮换。">
                存储桶
              </FieldLabelWithTooltip>
              <Combobox
                multiple
                isLoading={isBucketsPending && Boolean(connectionId)}
                isDisabled={!connectionId}
                options={bucketOptions}
                placeholder="选择存储桶..."
                renderOption={formatBucketOptionLabel}
                renderValue={formatBucketOptionLabel}
                getOptionLabel={getBucketSearchLabel}
                getOptionValue={r2BucketKey}
                getOptionKeywords={(option) => [r2BucketKey(option)]}
                // the form field holds the option shape itself, and Combobox matches selections by
                // `getOptionValue`, so the stored value can be handed back as-is
                value={value ?? []}
                onBlur={onBlur}
                onValueChange={onChange}
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="parameters.accessLevel"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabelWithTooltip tooltip="生成的密钥在所选存储桶上可执行的操作。只读允许 get 和 list；读写还允许 put 和 delete。">
                访问级别
              </FieldLabelWithTooltip>
              <Select
                value={field.value}
                onValueChange={(nextValue) => {
                  // Radix Select can emit a spurious empty onValueChange while options mount.
                  if (!nextValue || nextValue === field.value) return;
                  field.onChange(nextValue);
                }}
              >
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.entries(CLOUDFLARE_R2_ACCESS_LEVEL_MAP).map(([accessLevel, label]) => (
                    <SelectItem key={accessLevel} value={accessLevel}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      </TabsContent>
      <TabsContent value={ParameterTab.Restrictions} className="space-y-4">
        <CloudflareIpListField
          control={control}
          name="parameters.allowedIps"
          label="允许的 IP"
          tooltipText="生成的访问密钥仅限从以下 IP 地址或 CIDR 网段使用。每行一个条目，留空则允许任何 IP。"
        />
        <CloudflareIpListField
          control={control}
          name="parameters.disallowedIps"
          label="禁止的 IP"
          tooltipText="生成的访问密钥禁止从以下 IP 地址或 CIDR 网段使用。每行一个条目。"
        />
      </TabsContent>
    </Tabs>
  );
};

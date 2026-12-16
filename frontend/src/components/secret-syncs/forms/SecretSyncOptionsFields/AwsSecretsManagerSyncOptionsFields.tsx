import { useEffect, useState } from "react";
import { Controller, useFieldArray, useFormContext, useFormState, useWatch } from "react-hook-form";
import { CircleHelp, Plus, Trash2 } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Code,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Label,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useListAwsConnectionKmsKeys } from "@app/hooks/api/appConnections/aws";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import { AwsSecretsManagerSyncMappingBehavior } from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";

import { TSecretSyncForm } from "../schemas";
import { isAwsKmsKeyIdentifier } from "./aws-kms-key";

const AwsTagsEditor = () => {
  const { control } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSSecretsManager }
  >();

  const tagFields = useFieldArray({
    control,
    name: "syncOptions.tags"
  });

  const canRemove = tagFields.fields.length > 1;

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {tagFields.fields.map(({ id: tagFieldId }, i) => (
          <div key={tagFieldId} className="grid grid-cols-12 items-end gap-2">
            <div className="col-span-5">
              {i === 0 && <p className="mb-1 text-xs text-muted">密钥</p>}
              <Controller
                control={control}
                name={`syncOptions.tags.${i}.key`}
                render={({ field, fieldState: { error } }) => (
                  <Input {...field} isError={Boolean(error)} className="h-8" />
                )}
              />
            </div>
            <div className="col-span-6">
              {i === 0 && <p className="mb-1 text-xs text-muted">值（可选）</p>}
              <Controller
                control={control}
                name={`syncOptions.tags.${i}.value`}
                render={({ field, fieldState: { error } }) => (
                  <Input {...field} isError={Boolean(error)} className="h-8" />
                )}
              />
            </div>
            <div className="col-span-1 flex justify-end">
              <IconButton
                variant="ghost-muted"
                aria-label="移除标签"
                size="sm"
                isDisabled={!canRemove}
                onClick={() => tagFields.remove(i)}
              >
                <Trash2 />
              </IconButton>
            </div>
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        size="xs"
        type="button"
        className="w-fit"
        onClick={() => tagFields.append({ key: "", value: "" })}
      >
        <Plus />
        添加标签
      </Button>
    </div>
  );
};

const ITEM_VALUE = "aws-secrets-manager-advanced";

export const AwsSecretsManagerSyncOptionsFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AWSSecretsManager }
  >();

  const region = watch("destinationConfig.region");
  const connectionId = useWatch({ name: "connection.id", control });
  const mappingBehavior = watch("destinationConfig.mappingBehavior");
  const watchedTags = watch("syncOptions.tags");
  const watchedKeyId = watch("syncOptions.keyId");
  const watchedSyncMetadataAsTags = watch("syncOptions.syncSecretMetadataAsTags");

  const isOneToOne = mappingBehavior === AwsSecretsManagerSyncMappingBehavior.OneToOne;
  const metadataAsTagsActive = isOneToOne && Boolean(watchedSyncMetadataAsTags);

  const hasConfiguredOption =
    Boolean(watchedKeyId) || Array.isArray(watchedTags) || metadataAsTagsActive;

  const { errors, submitCount } = useFormState({ control });
  const syncOptionsErrors = errors.syncOptions as Record<string, unknown> | undefined;
  const hasAccordionError = Boolean(
    syncOptionsErrors?.keyId ||
    syncOptionsErrors?.tags ||
    syncOptionsErrors?.syncSecretMetadataAsTags
  );

  const [openItem, setOpenItem] = useState<string>(
    hasConfiguredOption || hasAccordionError ? ITEM_VALUE : ""
  );

  useEffect(() => {
    if (hasAccordionError) setOpenItem(ITEM_VALUE);
  }, [hasAccordionError, submitCount]);

  const summaryParts = [
    watchedKeyId ? "Custom KMS key" : null,
    metadataAsTagsActive ? "Sync metadata as tags" : null,
    Array.isArray(watchedTags) ? "Resource tags" : null
  ].filter(Boolean);

  const summary = summaryParts.length ? summaryParts.join(" · ") : "All defaults";

  const { data: kmsKeys = [], isPending: isKmsKeysPending } = useListAwsConnectionKmsKeys(
    {
      connectionId,
      region,
      destination: SecretSync.AWSSecretsManager
    },
    { enabled: Boolean(connectionId && region) }
  );

  return (
    <Accordion
      type="single"
      collapsible
      variant="ghost"
      value={openItem}
      onValueChange={setOpenItem}
    >
      <AccordionItem value={ITEM_VALUE}>
        <AccordionTrigger>
          <div className="flex w-0 flex-1 items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">高级选项</span>
            <span className="truncate text-xs text-muted">{summary}</span>
          </div>
        </AccordionTrigger>
        <AccordionContent className="flex flex-col">
          <Controller
            name="syncOptions.keyId"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel className="flex items-center gap-1.5">
                  KMS 密钥
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <CircleHelp className="size-3 cursor-help text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-sm">
                      用于加密密钥的 AWS KMS 密钥：别名、密钥 ID 或 ARN。自定义密钥需要 <Code>kms:ListAliases</Code>, <Code>kms:DescribeKey</Code>,{" "}
                      <Code>kms:Encrypt</Code>，以及 <Code>kms:Decrypt</Code> 在所选 IAM 角色上。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    isLoading={isKmsKeysPending && Boolean(connectionId && region)}
                    isDisabled={!connectionId}
                    value={
                      value
                        ? (kmsKeys.find((kmsKey) => kmsKey.alias === value) ?? {
                            alias: value,
                            id: value
                          })
                        : null
                    }
                    onValueChange={(option) => onChange(option.alias ?? null)}
                    onClear={() => onChange(undefined)}
                    clearAriaLabel="Clear KMS key"
                    isError={Boolean(error)}
                    emptyMessage={(inputValue) =>
                      inputValue ? "No KMS keys match your search." : "No KMS keys found."
                    }
                    options={kmsKeys}
                    creation={{
                      onCreate: (inputValue) => onChange(inputValue.trim()),
                      formatLabel: (inputValue) => `Use "${inputValue}"`,
                      isDuplicate: (inputValue, option) => option.alias === inputValue,
                      isValid: isAwsKmsKeyIdentifier
                    }}
                    placeholder="留空以使用默认 KMS 密钥"
                    searchPlaceholder="搜索 KMS 密钥..."
                    searchAriaLabel="Search KMS keys"
                    getOptionLabel={(option) =>
                      option.alias === "alias/aws/secretsmanager"
                        ? `${option.alias} (Default)`
                        : option.alias
                    }
                    getOptionValue={(option) => option.alias}
                    modal
                  />
                </FieldContent>
                <FieldError errors={[error]} />
              </Field>
            )}
          />

          {isOneToOne && (
            <Controller
              name="syncOptions.syncSecretMetadataAsTags"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="sync-secret-metadata-tags">
                        将密钥元数据同步为资源标签
                      </Label>
                      <FieldDescription>
                        附加到密钥的元数据将作为资源标签添加到由 Infisical 同步的密钥上。键冲突时，手动配置的标签优先。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      id="sync-secret-metadata-tags"
                      variant="project"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          )}

          <Field className="mb-4">
            <Field orientation="horizontal">
              <FieldContent>
                <Label htmlFor="configure-resource-tags">配置资源标签</Label>
                <FieldDescription>
                  应用于每个已同步密钥的静态标签。使用下方定义的值覆盖已同步密钥上的 AWS 资源标签。
                </FieldDescription>
              </FieldContent>
              <Toggle
                id="configure-resource-tags"
                variant="project"
                checked={Array.isArray(watchedTags)}
                onCheckedChange={(isChecked) => {
                  if (isChecked) {
                    setValue("syncOptions.tags", [{ key: "", value: "" }]);
                  } else {
                    setValue("syncOptions.tags", undefined);
                  }
                }}
              />
            </Field>
            {Array.isArray(watchedTags) && <AwsTagsEditor />}
          </Field>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};

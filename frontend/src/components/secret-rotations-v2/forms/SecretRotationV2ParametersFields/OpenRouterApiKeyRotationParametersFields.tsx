import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldFeedback,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle
} from "@app/components/v3";
import { useListOpenRouterConnectionWorkspaces } from "@app/hooks/api/appConnections/open-router";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { OpenRouterLimitReset } from "@app/hooks/api/secretRotationsV2/types/open-router-api-key-rotation";

const NO_RESET_VALUE = "none";

/** Max length for OpenRouter API key name (matches backend schema). */
const OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH = 100;

const LIMIT_RESET_OPTIONS = [
  { label: "不重置", value: NO_RESET_VALUE },
  { label: "每日", value: OpenRouterLimitReset.Daily },
  { label: "每周", value: OpenRouterLimitReset.Weekly },
  { label: "每月", value: OpenRouterLimitReset.Monthly }
];

export const OpenRouterApiKeyRotationParametersFields = () => {
  const { control, watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.OpenRouterApiKey;
    }
  >();

  const limit = watch("parameters.limit");
  const connectionId = watch("connection.id");
  const isUpdate = Boolean(watch("id"));

  const { data: workspaces, isPending: isWorkspacesPending } =
    useListOpenRouterConnectionWorkspaces(connectionId, {
      enabled: Boolean(connectionId)
    });

  return (
    <>
      <Controller
        name="parameters.workspaceId"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="openrouter-workspace"
              tooltip="要在其中创建 API 密钥的 OpenRouter 工作空间。留空则使用您的 OpenRouter 默认工作空间。创建轮换后不可更改。"
            >
              工作区 <span className="font-normal text-muted">（可选）</span>
            </FieldLabelWithTooltip>
            <Combobox
              id="openrouter-workspace"
              isLoading={isWorkspacesPending && Boolean(connectionId)}
              isDisabled={!connectionId || isUpdate}
              value={
                workspaces?.find((workspace) => workspace.id === value) ??
                (value ? { id: value, name: value, slug: value } : null)
              }
              onBlur={onBlur}
              onValueChange={(option) => onChange(option?.id || undefined)}
              options={workspaces}
              placeholder="选择工作区..."
              getOptionLabel={(option) => option.name}
              getOptionValue={(option) => option.id}
              getOptionKeywords={(option) => [option.id]}
              isError={Boolean(error)}
            />
            {(isUpdate || error?.message) && (
              <FieldFeedback
                id="openrouter-workspace-feedback"
                description={isUpdate ? "无法更新。" : undefined}
                error={error?.message}
              />
            )}
          </Field>
        )}
      />
      <Controller
        name="parameters.name"
        control={control}
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="openrouter-key-name"
              tooltip="生成的 API 密钥的描述性名称"
            >
              密钥名称
            </FieldLabelWithTooltip>
            <Input
              ref={ref}
              id="openrouter-key-name"
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="我的已轮换 API 密钥"
              maxLength={OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.limit"
        control={control}
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="openrouter-credit-limit"
              tooltip="所生成 API 密钥的可选支出限额（USD）"
            >
              信用额度 (USD) <span className="font-normal text-muted">（可选）</span>
            </FieldLabelWithTooltip>
            <Input
              ref={ref}
              id="openrouter-credit-limit"
              type="number"
              value={value ?? ""}
              onBlur={onBlur}
              onChange={(e) => {
                const val = e.target.value;
                onChange(val === "" ? null : Number(val));
              }}
              placeholder="留空表示不限制"
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.limitReset"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip tooltip="消费限额的重置频率（每日、每周或每月）。重置将在 UTC 午夜进行。">
              限制重置周期 <span className="font-normal text-muted">（可选）</span>
            </FieldLabelWithTooltip>
            <Select
              disabled={!limit}
              value={value ?? NO_RESET_VALUE}
              onValueChange={(val) => onChange(val === NO_RESET_VALUE ? null : val)}
            >
              <SelectTrigger className="w-full" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {LIMIT_RESET_OPTIONS.map((option) => (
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
      <Controller
        name="parameters.includeByokInLimit"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field orientation="horizontal" data-invalid={Boolean(error)}>
            <Toggle
              id="include-byok-in-limit"
              checked={value ?? false}
              onCheckedChange={onChange}
              variant="project"
            />
            <FieldContent>
              <Label htmlFor="include-byok-in-limit">包含 BYOK</Label>
              <FieldFeedback
                id="include-byok-in-limit-feedback"
                description={
                  (value ?? false)
                    ? "BYOK（自带密钥）用量将计入此密钥的支出限额。"
                    : "仅 OpenRouter 额度计入该限额。BYOK 用量单独统计。"
                }
                error={error?.message}
              />
            </FieldContent>
          </Field>
        )}
      />
    </>
  );
};

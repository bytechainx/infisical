import { type FocusEvent } from "react";
import { Control, Controller, UseFormTrigger } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TabsContent,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";

import { IdentityFormTab } from "../types";
import { LOCKOUT_DEFAULT_VALUES } from "./constants";

// Numeric lockout fields must never be left empty, otherwise the description label renders
// values like "m" instead of "5m". On blur, an empty field reverts to its default.
const handleRevertOnBlur =
  (field: { onChange: (value: string) => void; onBlur: () => void }, fallback: string) =>
  (e: FocusEvent<HTMLInputElement>) => {
    field.onBlur();
    if (e.target.value.trim() === "") {
      field.onChange(fallback);
    }
  };

export const LockoutTab = ({
  control,
  trigger,
  lockoutEnabled,
  lockoutThreshold,
  lockoutDurationValue,
  lockoutDurationUnit,
  lockoutCounterResetValue,
  lockoutCounterResetUnit
}: {
  control: Control<any>;
  trigger: UseFormTrigger<any>;
  lockoutEnabled: boolean;
  lockoutThreshold: string;
  lockoutDurationValue: string;
  lockoutDurationUnit: "s" | "m" | "h" | "d";
  lockoutCounterResetValue: string;
  lockoutCounterResetUnit: "s" | "m" | "h";
}) => {
  const scopeVariant = useScopeVariant();

  // Fall back to defaults so the description never collapses to "m"/"s"
  // while a value field is momentarily empty during editing.
  const thresholdLabel = lockoutThreshold || LOCKOUT_DEFAULT_VALUES.lockoutThreshold;
  const durationLabel = lockoutDurationValue || LOCKOUT_DEFAULT_VALUES.lockoutDurationValue;
  const counterResetLabel =
    lockoutCounterResetValue || LOCKOUT_DEFAULT_VALUES.lockoutCounterResetValue;

  return (
    <TabsContent value={IdentityFormTab.Lockout}>
      <FieldGroup>
        <Controller
          control={control}
          name="lockoutEnabled"
          render={({ field: { value, onChange }, fieldState: { error } }) => {
            return (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>锁定</FieldTitle>
                  <FieldDescription>
                    {`连续 ${thresholdLabel} 次登录失败后，锁定功能将在 ${durationLabel}${lockoutDurationUnit} 内阻止登录尝试。如果距最近一次失败已过去 ${counterResetLabel}${lockoutCounterResetUnit}，锁定计数器将重置。`}
                  </FieldDescription>
                  <FieldError>{error?.message}</FieldError>
                </FieldContent>
                <Toggle
                  id="lockout-enabled"
                  variant={scopeVariant}
                  checked={value}
                  onCheckedChange={async (checked) => {
                    // Lockout values are always submitted, so block disabling while any are
                    // invalid; otherwise invalid values would silently reach the backend.
                    if (!checked) {
                      const isValid = await trigger([
                        "lockoutThreshold",
                        "lockoutDurationValue",
                        "lockoutCounterResetValue"
                      ]);
                      if (!isValid) return;
                    }
                    onChange(checked);
                  }}
                />
              </Field>
            );
          }}
        />
        <Controller
          control={control}
          name="lockoutThreshold"
          render={({ field, fieldState: { error } }) => {
            return (
              <Field className={lockoutEnabled ? "" : "opacity-70"}>
                <FieldLabel htmlFor="lockoutThreshold" className="inline-flex items-center gap-1.5">
                  锁定阈值
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      在锁定身份认证方式前允许的登录失败次数
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Input
                  {...field}
                  id="lockoutThreshold"
                  type="number"
                  placeholder="Threshold..."
                  disabled={!lockoutEnabled}
                  isError={Boolean(error)}
                  onBlur={handleRevertOnBlur(field, LOCKOUT_DEFAULT_VALUES.lockoutThreshold)}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            );
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <Controller
            control={control}
            name="lockoutDurationValue"
            render={({ field, fieldState: { error } }) => {
              return (
                <Field className={`flex-1 ${lockoutEnabled ? "" : "opacity-70"}`}>
                  <FieldLabel
                    htmlFor="lockoutDurationValue"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    锁定时长
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        身份认证方式锁定的持续时间
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="lockoutDurationValue"
                    type="number"
                    placeholder="Duration..."
                    disabled={!lockoutEnabled}
                    isError={Boolean(error)}
                    onBlur={handleRevertOnBlur(field, LOCKOUT_DEFAULT_VALUES.lockoutDurationValue)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              );
            }}
          />
          <Controller
            control={control}
            name="lockoutDurationUnit"
            render={({ field, fieldState: { error } }) => (
              <Field className={lockoutEnabled ? "" : "opacity-70"}>
                <FieldLabel htmlFor="lockoutDurationUnit" className="invisible">
                  单位
                </FieldLabel>
                <Select
                  disabled={!lockoutEnabled}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger id="lockoutDurationUnit" isError={Boolean(error)}>
                    <SelectValue placeholder="选择单位" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="s">秒</SelectItem>
                    <SelectItem value="m">分钟</SelectItem>
                    <SelectItem value="h">小时</SelectItem>
                    <SelectItem value="d">天</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Controller
            control={control}
            name="lockoutCounterResetValue"
            render={({ field, fieldState: { error } }) => {
              return (
                <Field className={`flex-1 ${lockoutEnabled ? "" : "opacity-70"}`}>
                  <FieldLabel
                    htmlFor="lockoutCounterResetValue"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    锁定计数器重置
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        自最近一次登录失败起等待重置锁定计数器的时间
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="lockoutCounterResetValue"
                    placeholder="正在重置计数器..."
                    type="number"
                    disabled={!lockoutEnabled}
                    isError={Boolean(error)}
                    onBlur={handleRevertOnBlur(
                      field,
                      LOCKOUT_DEFAULT_VALUES.lockoutCounterResetValue
                    )}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              );
            }}
          />
          <Controller
            control={control}
            name="lockoutCounterResetUnit"
            render={({ field, fieldState: { error } }) => (
              <Field className={lockoutEnabled ? "" : "opacity-70"}>
                <FieldLabel htmlFor="lockoutCounterResetUnit" className="invisible">
                  单位
                </FieldLabel>
                <Select
                  disabled={!lockoutEnabled}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    id="lockoutCounterResetUnit"
                    className="min-w-32"
                    isError={Boolean(error)}
                  >
                    <SelectValue placeholder="选择单位" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="s">秒</SelectItem>
                    <SelectItem value="m">分钟</SelectItem>
                    <SelectItem value="h">小时</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
        </div>
      </FieldGroup>
    </TabsContent>
  );
};

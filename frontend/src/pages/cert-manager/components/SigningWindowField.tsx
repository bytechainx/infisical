import { Control, Controller, FieldValues, Path } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { capDurationOptions, parseDurationMs } from "@app/helpers/datetime";

const DURATION_PRESETS = [
  { value: "15m", label: "15 分钟" },
  { value: "1h", label: "1 小时" },
  { value: "4h", label: "4 小时" },
  { value: "8h", label: "8 小时" },
  { value: "1d", label: "1 天" },
  { value: "3d", label: "3 天" },
  { value: "7d", label: "1 周" }
];

export const NO_SIGNING_WINDOW = "none";

const NO_LIMIT_OPTION = { value: NO_SIGNING_WINDOW, label: "无限制" };

export const resolveSigningWindow = (value?: string) =>
  !value || value === NO_SIGNING_WINDOW ? undefined : value;

const getSigningWindowOptions = (maxWindowDuration?: string | null) => {
  const maxMs = parseDurationMs(maxWindowDuration);
  if (maxMs === null || !maxWindowDuration) return [NO_LIMIT_OPTION, ...DURATION_PRESETS];

  return capDurationOptions(DURATION_PRESETS, maxMs, {
    value: maxWindowDuration,
    label: maxWindowDuration
  });
};

export const getDefaultSigningWindow = (maxWindowDuration?: string | null) =>
  maxWindowDuration && parseDurationMs(maxWindowDuration) !== null
    ? maxWindowDuration
    : NO_SIGNING_WINDOW;

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  maxWindowDuration?: string | null;
};

export const SigningWindowField = <T extends FieldValues>({
  control,
  name,
  maxWindowDuration
}: Props<T>) => {
  const options = getSigningWindowOptions(maxWindowDuration);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldLabel>审批的有效时长</FieldLabel>
          <FieldContent>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              {maxWindowDuration
                ? `从授予访问权限时开始倒计时。策略上限为 ${maxWindowDuration}。`
                : "从授予访问权限时开始倒计时。此策略未设置上限，因此该审批可一直持续至其签名次数耗尽。"}
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
    />
  );
};

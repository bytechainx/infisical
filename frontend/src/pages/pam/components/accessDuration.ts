import {
  capDurationOptions,
  describeDurationSeconds,
  parseDurationMs
} from "@app/helpers/datetime";

type TAccessDurationOption = { value: string; label: string };

const ACCESS_DURATION_PRESETS: TAccessDurationOption[] = [
  { value: "15m", label: "15 分钟" },
  { value: "1h", label: "1 小时" },
  { value: "4h", label: "4 小时" },
  { value: "1d", label: "1 天" },
  { value: "3d", label: "3 天" },
  { value: "7d", label: "1 周" }
];

export const getAccessDurationOptions = (maxSeconds?: number | null): TAccessDurationOption[] => {
  if (!maxSeconds) return ACCESS_DURATION_PRESETS;
  return capDurationOptions(
    ACCESS_DURATION_PRESETS,
    maxSeconds * 1000,
    describeDurationSeconds(maxSeconds)
  );
};

export const formatAccessDurationLimit = (maxSeconds: number) =>
  describeDurationSeconds(maxSeconds).label;

// Approval grants at most the template max, even for requests raised before it was lowered.
export const isAccessDurationCapped = (duration?: string, maxSeconds?: number | null) => {
  const requestedMs = parseDurationMs(duration);
  return Boolean(maxSeconds && requestedMs !== null && requestedMs > maxSeconds * 1000);
};

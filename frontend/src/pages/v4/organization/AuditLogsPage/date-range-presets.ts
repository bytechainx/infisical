const minute = 60 * 1000;
const hour = 60 * minute;
const day = 24 * hour;

export const AUDIT_LOG_RANGE_PRESETS = [
  { value: "15m", label: "15m", ms: 15 * minute, title: "最近 15 分钟" },
  { value: "1h", label: "1h", ms: hour, title: "最近 1 小时" },
  { value: "24h", label: "24h", ms: day, title: "最近 24 小时" },
  { value: "7d", label: "7d", ms: 7 * day, title: "最近 7 天" },
  { value: "30d", label: "30d", ms: 30 * day, title: "最近 30 天" }
] as const;

export type AuditLogRangePreset = (typeof AUDIT_LOG_RANGE_PRESETS)[number];

export const DEFAULT_AUDIT_LOG_RANGE: AuditLogRangePreset = AUDIT_LOG_RANGE_PRESETS[2];

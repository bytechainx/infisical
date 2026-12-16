import { formatDistanceToNow, parseISO } from "date-fns";

import { AuditReportStatus, AuditReportType } from "@app/hooks/api/auditReports/types";

import { v4Path } from "../../links";

const OVERVIEW = v4Path("/organizations/$orgId/projects/secret-management/$projectId/overview");

export const overviewLink = (
  orgId: string,
  projectId: string,
  search: { secretPath?: string; environments?: string[]; search?: string; filterBy?: string }
) => ({ to: OVERVIEW, params: { orgId, projectId }, search });

export const fromNow = (date: string) => formatDistanceToNow(parseISO(date), { addSuffix: true });

export const plural = (count: number, noun: string, many = `${noun}s`) =>
  `${count.toLocaleString()} ${count === 1 ? noun : many}`;

export const updatesIn = (remainingTtl?: number | null) => {
  if (remainingTtl == null || remainingTtl < 0) return undefined;
  if (remainingTtl < 60) return `Updates in ${plural(Math.max(1, remainingTtl), "second")}`;
  if (remainingTtl < 3600) return `Updates in ${plural(Math.ceil(remainingTtl / 60), "minute")}`;
  return `Updates in ${plural(Math.ceil(remainingTtl / 3600), "hour")}`;
};

export const AUDIT_REPORT_OPTIONS = [
  {
    type: AuditReportType.StaleSecrets,
    label: "陈旧密钥",
    description: "过去 90 天内未更新的密钥。"
  },
  {
    type: AuditReportType.DuplicateSecrets,
    label: "重复的密钥",
    description: "跨环境和路径共享相同值的密钥。"
  },
  {
    type: AuditReportType.SecretValidationCompliance,
    label: "密钥校验合规违规",
    description: "违反其适用密钥校验规则的已存储密钥。"
  },
  {
    type: AuditReportType.UpcomingRotations,
    label: "即将进行的轮换",
    description: "计划在未来 7 天内执行的轮换。"
  },
  {
    type: AuditReportType.FailedRotations,
    label: "失败的轮换",
    description: "当前处于失败状态的轮换。"
  },
  {
    type: AuditReportType.UpcomingReminders,
    label: "即将到来的提醒",
    description: "未来 7 天内到期的密钥提醒。"
  },
  {
    type: AuditReportType.SecretAccessLog,
    label: "密钥访问日志",
    description: "过去 30 天内访问过密钥的人员。"
  }
];

export const auditReportLabel = (type: AuditReportType) =>
  AUDIT_REPORT_OPTIONS.find((option) => option.type === type)?.label ?? type;

export const AUDIT_REPORT_STATUS: Record<
  AuditReportStatus,
  { label: string; tone: "soft" | "info" | "ok" | "warn" | "bad" }
> = {
  [AuditReportStatus.Completed]: { label: "已完成", tone: "ok" },
  [AuditReportStatus.Partial]: { label: "部分", tone: "warn" },
  [AuditReportStatus.Failed]: { label: "失败", tone: "bad" },
  [AuditReportStatus.Processing]: { label: "正在生成", tone: "info" },
  [AuditReportStatus.Pending]: { label: "待处理", tone: "soft" }
};

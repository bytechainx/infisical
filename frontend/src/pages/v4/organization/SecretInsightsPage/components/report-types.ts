import { OrgAuditReportType } from "@app/hooks/api/auditReports/types";

import type { ReportOption } from "../../../secret-manager/InsightsPage/shared/generate-report-dialog";

export const MAX_REPORT_RECIPIENTS = 20;

const REPORT_OPTIONS: ReportOption<OrgAuditReportType>[] = [
  {
    type: OrgAuditReportType.OrgUsageSummary,
    label: "用量摘要",
    description: "全组织范围内的活跃租约、用户和机器身份计数。"
  },
  {
    type: OrgAuditReportType.OrgNeedsAttention,
    label: "需要注意",
    description:
      "按严重程度排序的项目：重复密钥、陈旧密钥、失败的轮换与同步、孤立租约。"
  },
  {
    type: OrgAuditReportType.OrgAuthMethods,
    label: "身份验证方式（过去 7 天）",
    description:
      "过去一周内每种机器身份认证方式访问密钥值的频率。"
  },
  {
    type: OrgAuditReportType.OrgStaticSecretUsage,
    label: "静态密钥使用情况（过去 12 周）",
    description: "过去 12 周内每周创建的静态密钥数量。"
  },
  {
    type: OrgAuditReportType.OrgSecretAccessVolume,
    label: "密钥访问量（过去 7 天）",
    description: "过去一周每天的密钥访问事件。"
  }
];

// These read from the audit log analytics store, which the backend rejects up front when the
// instance doesn't have it.
const REQUIRES_AUDIT_LOG_ANALYTICS = new Set([
  OrgAuditReportType.OrgAuthMethods,
  OrgAuditReportType.OrgSecretAccessVolume
]);

export const reportOptions = (isAuditLogAnalyticsEnabled: boolean) =>
  REPORT_OPTIONS.filter(
    (option) => isAuditLogAnalyticsEnabled || !REQUIRES_AUDIT_LOG_ANALYTICS.has(option.type)
  );

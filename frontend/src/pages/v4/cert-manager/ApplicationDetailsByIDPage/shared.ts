import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub
} from "@app/hooks/api/pkiApplications/types";

import type { PkiApplicationPermission } from "../../data/pki-applications/contract";

export type ApplicationTab = "certificates" | "requests" | "syncs" | "members" | "settings";

export const appCan = (
  access: PkiApplicationPermission | undefined,
  action: PkiApplicationResourceActions,
  subject: PkiApplicationResourceSub
) => Boolean(access?.permission.can(action, subject));

export const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

export const ROLE_MENU_WIDTH = 480;

export const APP_ROLES = [
  { value: "admin", label: "管理员", description: "管理成员、配置文件和策略" },
  { value: "operator", label: "运算符", description: "签发证书并提交请求" },
  { value: "auditor", label: "审计员", description: "查看证书与活动" }
];

const PKI_DOCS = "https://infisical.com/docs/documentation/platform/pki/applications";

export const APPLICATION_DOCS = {
  overview: `${PKI_DOCS}/overview`,
  approvals: `${PKI_DOCS}/approvals`,
  enrollment: `${PKI_DOCS}/enrollment-methods/overview`,
  alerting: `${PKI_DOCS}/alerting/overview`
};

const ALERT_BEFORE_UNITS: Record<string, string> = { d: "day", w: "week", m: "month", y: "year" };

export const formatAlertBefore = (alertBefore?: string | null) => {
  if (!alertBefore) return "None";
  const match = alertBefore.trim().match(/^(\d{1,4})([dwmy])$/);
  if (!match) return alertBefore;
  const value = Number(match[1]);
  return `${value} ${ALERT_BEFORE_UNITS[match[2]]}${value === 1 ? "" : "s"}`;
};

import type { IconName } from "@infisical/cipher/ui/icon";
import { format } from "date-fns";

import type { TAccessApprovalRequest } from "@app/hooks/api/accessApproval/types";
import { DelegatedApprovalRequestStatus } from "@app/hooks/api/delegatedApprovals/enums";
import { EnforcementLevel } from "@app/hooks/api/policies/enums";
import { ApprovalStatus } from "@app/hooks/api/secretApprovalRequest/types";
import {
  formatAccessDuration,
  getAccessRequestState,
  parseAccessDurationMs
} from "@app/pages/secret-manager/SecretApprovalsPage/components/AccessApprovalRequest/AccessApprovalRequest.utils";

export type RequestDisplay = {
  label: string;
  tone: "neutral" | "ok" | "warn" | "bad";
  icon: IconName;
  loading?: boolean;
  tooltip?: string;
};

export const stamp = (value: Date | string) => format(new Date(value), "MMM d, yyyy h:mm a");

export const personName = (
  person?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null
) => [person?.firstName, person?.lastName].filter(Boolean).join(" ") || person?.email || "";

export const durationLabel = (
  request: Pick<TAccessApprovalRequest, "isTemporary" | "temporaryRange">
) => {
  if (!request.isTemporary) return "Permanent";
  const rangeMs = parseAccessDurationMs(request.temporaryRange);
  return rangeMs ? formatAccessDuration(rangeMs) : "Temporary";
};

export const isAccessExpired = (request: TAccessApprovalRequest) =>
  Boolean(
    request.privilege &&
    request.isApproved &&
    request.privilege.temporaryAccessEndTime &&
    new Date() > new Date(request.privilege.temporaryAccessEndTime)
  );

export const canBypassPolicy = (request: TAccessApprovalRequest, userId: string) =>
  request.policy.bypassers.length
    ? request.policy.bypassers.includes(userId)
    : request.policy.allowedSelfApprovals;

export const isSoftEnforced = (request: TAccessApprovalRequest) =>
  request.policy.enforcementLevel === EnforcementLevel.Soft;

export const displayOf = ({
  request,
  userId,
  isRetrying,
  delegatedName
}: {
  request: TAccessApprovalRequest;
  userId: string;
  isRetrying: boolean;
  delegatedName?: string;
}): RequestDisplay => {
  const state = getAccessRequestState(request);
  if (state === "expired")
    return {
      label: "已过期",
      tone: "bad",
      icon: "clock",
      tooltip: request.expiresAt ? `已于 ${stamp(request.expiresAt)} 过期` : undefined
    };
  if (state === "revoked")
    return {
      label: "已撤销",
      tone: "bad",
      icon: "lock",
      tooltip: request.revokedAt ? `已吊销 ${stamp(request.revokedAt)}` : undefined
    };
  if (isAccessExpired(request))
    return {
      label: "访问已过期",
      tone: "bad",
      icon: "clock",
      tooltip: `已于 ${stamp(request.privilege!.temporaryAccessEndTime!)} 过期`
    };
  if (state === "approved")
    return {
      label: "已授予访问权限",
      tone: "ok",
      icon: "check-c",
      tooltip: `已授予 ${stamp(request.updatedAt)}`
    };
  if (state === "rejected")
    return {
      label: "已拒绝",
      tone: "bad",
      icon: "x",
      tooltip: `已拒绝 ${stamp(request.updatedAt)}`
    };
  if (state === "policy-deleted") return { label: "策略已删除", tone: "bad", icon: "alert" };
  if (isRetrying) return { label: "正在重试", tone: "neutral", icon: "sync", loading: true };
  if (request.delegatedApproval?.status === DelegatedApprovalRequestStatus.FailedDispatch)
    return {
      label: "未提交",
      tone: "bad",
      icon: "alert-c",
      tooltip: request.delegatedApproval.statusReason ?? undefined
    };
  if (request.delegatedApproval) {
    if (request.delegatedApproval.status === DelegatedApprovalRequestStatus.PendingDispatch)
      return { label: "正在提交", tone: "neutral", icon: "sync", loading: true };
    return {
      label: delegatedName ? `${delegatedName} 中待处理` : "等待外部审核",
      tone: "warn",
      icon: "clock"
    };
  }
  const myReview = request.reviewers.find((reviewer) => reviewer.userId === userId);
  if (myReview?.status === ApprovalStatus.APPROVED)
    return { label: "等待额外审核", tone: "warn", icon: "clock" };
  return { label: myReview ? "待处理" : "需要审核", tone: "warn", icon: "eye" };
};

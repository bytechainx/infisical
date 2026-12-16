import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Check, Clock, KeyRound, ShieldAlert, ShieldCheck, X } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ConfirmationAlertDialog } from "@app/components/v3/platform";
import { useUser } from "@app/context";
import {
  PamAccessRequestDecision,
  PamAccessRequestStatus,
  PamAccessType,
  useReviewPamAccessRequest,
  useRevokePamAccessRequest
} from "@app/hooks/api/pam";
import { TPamAccessRequest } from "@app/hooks/api/pam/types";

import { formatAccessDurationLimit, isAccessDurationCapped } from "../../components/accessDuration";
import { AccountPlatformIcon } from "../../components/AccountPlatformIcon";
import { getRequestStatusInfo, isGrantActive } from "../../components/approvalRequestStatus";
import {
  AutoApprovalResults,
  LinkedRecordValue
} from "../../components/auto-approval/AutoApprovalResults";
import { formatDuration } from "../../components/formatDuration";
import { PamDetailSheet } from "../../components/PamDetailSheet";
import { isMachineIdentityRequest } from "../../components/requesterDisplay";

type Props = {
  request: TPamAccessRequest | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  canRevokeGrants?: boolean;
};

export const ApprovalRequestDetailSheet = ({
  request,
  isOpen,
  onOpenChange,
  canRevokeGrants = true
}: Props) => {
  const { user } = useUser();
  const reviewMutation = useReviewPamAccessRequest();
  const revokeMutation = useRevokePamAccessRequest();
  const [comment, setComment] = useState("");
  const [isRevokeConfirmOpen, setIsRevokeConfirmOpen] = useState(false);

  useEffect(() => {
    setComment("");
  }, [request?.id]);

  const status = getRequestStatusInfo(
    request ?? { status: PamAccessRequestStatus.Pending, grantExpiresAt: null }
  );
  const requestData = request?.requestData?.requestData;
  const grantedSeconds =
    request?.grantCreatedAt && request.grantExpiresAt
      ? Math.round(
          (new Date(request.grantExpiresAt).getTime() -
            new Date(request.grantCreatedAt).getTime()) /
            1000
        )
      : null;
  const maxAccessDurationSeconds = request?.maxAccessDurationSeconds ?? null;
  const isPending = request?.status === PamAccessRequestStatus.Pending;
  // Self-approval is always blocked server-side; denying your own request stays allowed
  const isOwnRequest = Boolean(request?.requesterId && request.requesterId === user?.id);
  const canRevoke = canRevokeGrants && isGrantActive(request);

  const handleReview = (decision: PamAccessRequestDecision) => {
    if (!request) return;
    reviewMutation.mutate(
      {
        requestId: request.id,
        status: decision,
        comment: comment.trim() || undefined
      },
      {
        onSuccess: () => {
          createNotification({
            text:
              decision === PamAccessRequestDecision.Approved
                ? "请求已批准"
                : "请求已被拒绝",
            type: "success"
          });
          onOpenChange(false);
        }
      }
    );
  };

  const handleRevoke = async () => {
    if (!request) return;
    await revokeMutation.mutateAsync({ grantId: request.grantId! });
    createNotification({ text: "访问权限已撤销", type: "success" });
    setIsRevokeConfirmOpen(false);
    onOpenChange(false);
  };

  return (
    <>
      <ConfirmationAlertDialog
        isOpen={isRevokeConfirmOpen}
        onOpenChange={setIsRevokeConfirmOpen}
        title="撤销访问"
        description="确定要撤销此用户已获批的访问权限吗？"
        confirmKey="revoke"
        confirmLabel="Revoke"
        onConfirm={handleRevoke}
      />
      <PamDetailSheet
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        isLoading={!request}
        icon={
          request?.accountType ? (
            <div className="mb-4 flex size-16 items-center justify-center rounded-lg border border-border bg-container">
              <AccountPlatformIcon accountType={request.accountType} size={40} />
            </div>
          ) : (
            <div className="mb-4 flex size-16 items-center justify-center rounded-lg border border-border bg-container">
              <ShieldCheck className="size-9 text-product-pam" />
            </div>
          )
        }
        title={request?.accountName ?? "访问请求"}
        subtitle={request ? `来自 ${request.requesterName} 的请求` : undefined}
        typeBadge={status.label}
        metadata={[
          { label: "请求者", value: request?.requesterName ?? "-" },
          request && isMachineIdentityRequest(request)
            ? { label: "参与者", value: "Machine Identity" }
            : { label: "邮箱", value: request?.requesterEmail ?? "-" },
          { label: "文件夹", value: request?.folderName ?? "-" },
          {
            label: "授予",
            value:
              request?.accessType === PamAccessType.Credential
                ? "Credential access"
                : "Session access"
          },
          ...(request?.host ? [{ label: "主机", value: request.host }] : []),
          {
            label: "请求时间",
            value: request ? format(new Date(request.createdAt), "MMM d, yyyy h:mm a") : "-"
          },
          ...(request?.grantExpiresAt
            ? [
                {
                  label: "到期",
                  value: format(new Date(request.grantExpiresAt), "MMM d, yyyy h:mm a")
                }
              ]
            : []),
          { label: "原因", value: requestData?.reason || "No reason provided" },
          ...(request?.autoApproval?.inputs ?? []).map((input) => ({
            label: input.label,
            value: <LinkedRecordValue input={input} />
          }))
        ]}
        contentFooter={
          (isPending || canRevoke) && (
            <>
              {isPending && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => handleReview(PamAccessRequestDecision.Rejected)}
                    isPending={reviewMutation.isPending}
                  >
                    <X className="mr-1.5 size-4" />
                    拒绝
                  </Button>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <Button
                          variant="pam"
                          onClick={() => handleReview(PamAccessRequestDecision.Approved)}
                          isPending={reviewMutation.isPending}
                          isDisabled={isOwnRequest}
                        >
                          <Check className="mr-1.5 size-4" />
                          批准
                        </Button>
                      </div>
                    </TooltipTrigger>
                    {isOwnRequest && (
                      <TooltipContent>您不能审批自己的请求</TooltipContent>
                    )}
                  </Tooltip>
                </>
              )}
              {canRevoke && (
                <Button variant="danger" onClick={() => setIsRevokeConfirmOpen(true)}>
                  撤销访问
                </Button>
              )}
            </>
          )
        }
      >
        <div className="flex h-full flex-1 flex-col p-6">
          <div className="flex flex-1 flex-col gap-6">
            {request?.isBreakGlass && (
              <div className="flex gap-2.5 rounded-md border border-danger/40 bg-danger/5 p-4">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    已通过紧急通道（break-glass）绕过审批
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {request.requesterName} 在未等待审批人的情况下自行授予了此访问权限。
                  </p>
                  {request.bypassReason && (
                    <p className="mt-2 text-xs text-foreground">
                      <span className="text-muted">原因：</span> {request.bypassReason}
                    </p>
                  )}
                </div>
              </div>
            )}

            {isPending && (
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">审批备注</p>
                <TextArea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={4}
                  placeholder="给请求人的可选说明"
                />
                <p className="mt-1.5 text-xs text-muted">
                  对请求人可见，并记录在审计日志中
                </p>
              </div>
            )}

            {request?.accessType === PamAccessType.Credential && (
              <Alert variant="warning">
                <KeyRound />
                <AlertTitle>批准后将显示存储的凭据</AlertTitle>
                <AlertDescription>
                  请求者将能够在以下时长内直接读取此账户的密码或密钥，无需通过录制会话。
                </AlertDescription>
              </Alert>
            )}

            <div>
              <p className="mb-2 text-sm font-medium text-foreground">请求的持续时间</p>
              <div className="flex items-center gap-2 rounded-md border border-border bg-container px-3 py-2.5 text-sm text-foreground">
                <Clock className="size-4 text-muted" />
                {formatDuration(requestData?.duration)}
              </div>
              {grantedSeconds !== null &&
                isAccessDurationCapped(requestData?.duration, grantedSeconds) && (
                  <p className="mt-1.5 text-xs text-muted">
                    已授予 {formatAccessDurationLimit(grantedSeconds)}，即审批时模板的最大访问时长。
                  </p>
                )}
              {isPending &&
                maxAccessDurationSeconds !== null &&
                isAccessDurationCapped(requestData?.duration, maxAccessDurationSeconds) && (
                  <p className="mt-1.5 text-xs text-warning">
                    批准后将授予 {formatAccessDurationLimit(maxAccessDurationSeconds)}，这是此账户模板当前允许的最大值。
                  </p>
                )}
            </div>

            {!isPending && !canRevoke && (
              <p className="text-sm text-muted">
                此请求已 {status.label.toLowerCase()} 且无法再进行操作。
              </p>
            )}

            {request?.autoApproval && (
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">自动审批状态</p>
                <AutoApprovalResults outcome={request.autoApproval} />
              </div>
            )}
          </div>
        </div>
      </PamDetailSheet>
    </>
  );
};

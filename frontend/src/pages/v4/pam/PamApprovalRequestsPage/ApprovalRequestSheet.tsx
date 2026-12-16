import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import {
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue
} from "@infisical/cipher/ui/detail";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { type DataListItem, DataList } from "@infisical/cipher/ui/list";
import {
  Sheet,
  SheetAside,
  SheetBody,
  SheetContent,
  SheetFooter
} from "@infisical/cipher/ui/sheet";
import { StatusText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";

import type { TAutoApprovalOutcome } from "@app/hooks/api/approvalPolicies";
import {
  PamAccessRequestDecision,
  PamAccessRequestStatus,
  PamAccessType,
  type TPamAccessRequest
} from "@app/hooks/api/pam";

import { failed, toast } from "../../access/toast";
import { AutoApprovalOutcome, LinkedRecord } from "../../components/auto-approval-outcome";
import { ProviderLogo } from "../../components/provider-logo";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import {
  formatDuration,
  formatRequestDate,
  isGrantActive,
  isMachineIdentityRequest,
  requestStatus
} from "./status";

const AutoApprovalResults = ({ outcome }: { outcome: TAutoApprovalOutcome }) => (
  <DetailGroup>
    <DetailGroupHeader>自动审批</DetailGroupHeader>
    <AutoApprovalOutcome outcome={outcome} />
  </DetailGroup>
);

const RequestBody = ({
  request,
  onClose,
  canRevokeGrants
}: {
  request: TPamAccessRequest;
  onClose: () => void;
  canRevokeGrants: boolean;
}) => {
  const pam = useV4Adapter("pam");
  const { user } = useV4Session();
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const review = pam.useReviewAccessRequest();
  const revoke = pam.useRevokeAccessRequest();
  const [comment, setComment] = useState("");
  const [decision, setDecision] = useState<PamAccessRequestDecision>();
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const status = requestStatus(request);
  const requestData = request.requestData?.requestData;
  const isPending = request.status === PamAccessRequestStatus.Pending;
  const isOwnRequest = Boolean(request.requesterId && request.requesterId === user.id);
  const canRevoke = canRevokeGrants && isGrantActive(request);
  const isCredential = request.accessType === PamAccessType.Credential;
  const meta = accountTypes.find(({ type }) => type === request.accountType);
  const facts: DataListItem[] = [
    isMachineIdentityRequest(request)
      ? ["Actor", "Machine identity"]
      : ["Email", request.requesterEmail],
    ["Folder", request.folderName ?? "None"],
    ["Grants", isCredential ? "Credential access" : "Session access"],
    ...(request.host ? [["Host", <code key="host">{request.host}</code>] as DataListItem] : []),
    ["Requested at", formatRequestDate(request.createdAt)],
    ...(request.grantExpiresAt
      ? [["Expires", formatRequestDate(request.grantExpiresAt)] as DataListItem]
      : [])
  ];

  const handleReview = async (next: PamAccessRequestDecision) => {
    setDecision(next);
    try {
      await review.mutateAsync({
        requestId: request.id,
        status: next,
        comment: comment.trim() || undefined
      });
      toast({
        tone: "ok",
        title: next === PamAccessRequestDecision.Approved ? "请求已批准" : "请求已被拒绝"
      });
      onClose();
    } catch (error) {
      failed(
        next === PamAccessRequestDecision.Approved
          ? "Failed to approve the request"
          : "Failed to deny the request",
        error
      );
    } finally {
      setDecision(undefined);
    }
  };

  const handleRevoke = async () => {
    if (!request.grantId) return;
    setRevoking(true);
    try {
      await revoke.mutateAsync({ grantId: request.grantId });
      toast({ tone: "ok", title: "访问权限已撤销" });
      setConfirmRevoke(false);
      onClose();
    } catch (error) {
      failed("Failed to revoke access", error);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <SheetContent size="xl" pending={Boolean(decision) || revoking}>
      <SheetAside
        mainLabel="Request"
        media={meta && <ProviderLogo icon={meta.icon} alt={meta.name} />}
        title={request.accountName ?? "访问请求"}
        description={`来自 ${request.requesterName} 的请求`}
        badges={
          <StatusText tone={status.tone} icon={status.icon}>
            {status.label}
          </StatusText>
        }
      >
        <DataList variant="props" items={facts} />
      </SheetAside>
      <SheetBody>
        <Stack gap={24}>
          {request.isBreakGlass && (
            <Alert tone="bad" title="已通过紧急通道（break-glass）绕过审批">
              <Stack gap={4}>
                <span>
                  {`${request.requesterName} 未等待审批人批准即自行授予了此访问权限。`}
                </span>
                {request.bypassReason && <span>{`原因：${request.bypassReason}`}</span>}
              </Stack>
            </Alert>
          )}
          {isCredential && (
            <Alert tone="warn" title="批准后将显示存储的凭据">
              请求者可在所请求的时长内直接读取此账户的密码或密钥，无需通过录制会话。
            </Alert>
          )}
          <DetailGroup>
            <Detail>
              <DetailLabel>访问时长</DetailLabel>
              <DetailValue>{formatDuration(requestData?.duration)}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>原因</DetailLabel>
              <DetailValue>{requestData?.reason || "未提供原因"}</DetailValue>
            </Detail>
            {(request.autoApproval?.inputs ?? []).map((input) => (
              <Detail key={`${input.label}:${input.value}`}>
                <DetailLabel>{input.label}</DetailLabel>
                <DetailValue>
                  <LinkedRecord input={input} />
                </DetailValue>
              </Detail>
            ))}
          </DetailGroup>
          {request.autoApproval && <AutoApprovalResults outcome={request.autoApproval} />}
          {isPending && (
            <Field
              label="审批备注"
              optional
              description="对请求人可见，并记录在审计日志中。"
            >
              <Textarea
                rows={4}
                value={comment}
                disabled={Boolean(decision)}
                onChange={(event) => setComment(event.target.value)}
                placeholder="供请求者参考的上下文"
              />
            </Field>
          )}
        </Stack>
      </SheetBody>
      {(isPending || canRevoke) && (
        <SheetFooter>
          {isPending && (
            <>
              <Button
                variant="accent"
                icon="check"
                loading={decision === PamAccessRequestDecision.Approved}
                disabledReason={
                  (isOwnRequest && "You can't approve your own request") ||
                  (decision === PamAccessRequestDecision.Rejected &&
                    "Wait for the denial to finish") ||
                  undefined
                }
                onClick={() => handleReview(PamAccessRequestDecision.Approved)}
              >
                批准
              </Button>
              <Button
                variant="outline"
                icon="x"
                loading={decision === PamAccessRequestDecision.Rejected}
                disabledReason={
                  decision === PamAccessRequestDecision.Approved
                    ? "Wait for the approval to finish"
                    : undefined
                }
                onClick={() => handleReview(PamAccessRequestDecision.Rejected)}
              >
                拒绝
              </Button>
            </>
          )}
          {canRevoke && (
            <Button variant="destructive" onClick={() => setConfirmRevoke(true)}>
              撤销访问
            </Button>
          )}
        </SheetFooter>
      )}
      <AlertDialog open={confirmRevoke} onOpenChange={(open) => !open && setConfirmRevoke(false)}>
        <AlertDialogContent tone="danger" icon="lock" confirmText="撤销">
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要吊销 ${request.requesterName} 的访问权限吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`他们将立即失去对 ${request.accountName ?? "this account"} 的访问权限。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" loading={revoking} onClick={handleRevoke}>
              撤销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SheetContent>
  );
};

export const ApprovalRequestSheet = ({
  request,
  onOpenChange,
  canRevokeGrants = true
}: {
  request: TPamAccessRequest | undefined;
  onOpenChange: (open: boolean) => void;
  canRevokeGrants?: boolean;
}) => {
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);
  return (
    <Sheet open={Boolean(request)} onOpenChange={onOpenChange}>
      {shown && (
        <RequestBody
          key={shown.id}
          request={shown}
          canRevokeGrants={canRevokeGrants}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Sheet>
  );
};

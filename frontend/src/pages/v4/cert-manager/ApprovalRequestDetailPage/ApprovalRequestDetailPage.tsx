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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { type DataListItem, DataList, List, ListRow } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { StatusText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams, useSearch } from "@tanstack/react-router";
import { format } from "date-fns";

import { PageTitle } from "@app/components/PageTitle";
import {
  ApprovalPolicyScope,
  ApprovalPolicyType,
  ApproverType
} from "@app/hooks/api/approvalPolicies/types";
import {
  ApprovalRequestApprovalDecision,
  ApprovalRequestStatus,
  ApprovalRequestStepStatus,
  type ApprovalRequestStep,
  type TApprovalRequest
} from "@app/hooks/api/approvalRequests/types";
import { crlReasonToNameMap } from "@app/hooks/api/certificates/constants";
import type { CrlReason } from "@app/hooks/api/certificates/enums";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { certificateHref, orgHref, useGo, v4Path } from "../../links";
import { TruncatedValue } from "../../networking/truncated-value";
import {
  certDataOf,
  decisionBlock,
  RequestStatus,
  revocationDataOf,
  signingDataOf,
  useApproverLabel
} from "../components/approval";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { CertificateSections, SigningScopeCard } from "./sections";

const routeId = v4Path("/organizations/$orgId/cert-manager/approvals/$approvalRequestId");

type Origin = {
  applicationName?: string;
  signerId?: string;
  from?: "root-requests";
};

const backOf = (orgId: string, type: ApprovalPolicyType, origin: Origin) => {
  const isSigning = type === ApprovalPolicyType.CertCodeSigning;
  const pki = orgHref(orgId, "/cert-manager");
  if (origin.applicationName)
    return {
      label: origin.applicationName,
      href: `${pki}/applications/${origin.applicationName}?selectedTab=requests`
    };
  if (origin.from === "root-requests" || type === ApprovalPolicyType.CertRevocation)
    return {
      label: "审批请求",
      href: isSigning ? `${pki}/requests?selectedTab=signing-requests` : `${pki}/requests`
    };
  if (origin.signerId)
    return {
      label: "签名者",
      href: `${pki}/code-signing/${origin.signerId}?selectedTab=approvals`
    };
  if (isSigning) return { label: "签名者", href: `${pki}/code-signing` };
  return { label: "审批", href: `${pki}/approvals` };
};

const titleOf = (type: ApprovalPolicyType) => {
  if (type === ApprovalPolicyType.CertCodeSigning) return "Signing request";
  if (type === ApprovalPolicyType.CertRevocation) return "Certificate revocation request";
  return "Certificate approval request";
};

const DecisionDialog = ({
  request,
  decision,
  onClose
}: {
  request: TApprovalRequest;
  decision: ApprovalRequestApprovalDecision | null;
  onClose: () => void;
}) => {
  const approvals = useV4Adapter("approvalRequests");
  const approve = approvals.useApprove();
  const reject = approvals.useReject();
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(false);
  const isApprove = decision === ApprovalRequestApprovalDecision.Approved;
  const isRevocation = request.type === ApprovalPolicyType.CertRevocation;
  const approveDescription = isRevocation
    ? "Once every step approves, the certificate is revoked with the requester's reason. You cannot undo this."
    : "The requester gets the access described on this request as soon as you approve.";
  const rejectDescription = isRevocation
    ? "The request is closed and the certificate stays active. The requester can ask again."
    : "The request is closed and the requester gets no access. They can open a new one.";
  const close = () => {
    setComment("");
    onClose();
  };
  return (
    <Dialog open={decision !== null} onOpenChange={(open) => !open && !pending && close()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{isApprove ? "批准请求" : "拒绝请求"}</DialogTitle>
          <DialogDescription>
            {isApprove ? approveDescription : rejectDescription}
          </DialogDescription>
        </DialogHeader>
        <form
          id="approval-decision"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            const dto = {
              policyType: request.type,
              requestId: request.id,
              comment: comment.trim() || undefined
            };
            try {
              if (isApprove) await approve.mutateAsync(dto);
              else await reject.mutateAsync(dto);
              saved(isApprove ? "Request approved" : "Request rejected");
              close();
            } catch (error) {
              failed(isApprove ? "Failed to approve request" : "Failed to reject request", error);
            } finally {
              setPending(false);
            }
          }}
        >
          <Field label={isApprove ? "评论" : "拒绝原因"} optional>
            <Textarea
              rows={3}
              maxLength={500}
              value={comment}
              placeholder={
                isApprove
                  ? "添加关于您审批的备注"
                  : "说明拒绝此请求的原因"
              }
              onChange={(event) => setComment(event.target.value)}
            />
          </Field>
        </form>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={close}
            disabledReason={pending ? "Wait for your response to submit" : undefined}
          >
            取消
          </Button>
          <Button
            type="submit"
            form="approval-decision"
            variant={isApprove ? "primary" : "destructive"}
            loading={pending}
          >
            {isApprove ? "确认批准" : "确认拒绝"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const decisionView: Record<ApprovalRequestApprovalDecision, { label: string; tone: "ok" | "bad" }> =
  {
    [ApprovalRequestApprovalDecision.Approved]: { label: "已批准", tone: "ok" },
    [ApprovalRequestApprovalDecision.Rejected]: { label: "已拒绝", tone: "bad" }
  };

const StepList = ({
  step,
  index,
  label
}: {
  step: ApprovalRequestStep;
  index: number;
  label: (type: ApproverType, id: string) => string;
}) => {
  const approved = step.approvals.filter(
    (approval) => approval.decision === ApprovalRequestApprovalDecision.Approved
  ).length;
  const directUsers = new Set(
    step.approvers.filter((approver) => approver.type === ApproverType.User).map(({ id }) => id)
  );
  const viaGroup = step.approvals.filter((approval) => !directUsers.has(approval.approverUserId));
  const decisionMeta = (decision?: ApprovalRequestApprovalDecision) =>
    decision ? (
      <StatusText
        tone={decisionView[decision].tone}
        icon={decision === ApprovalRequestApprovalDecision.Approved ? "check-c" : "x"}
      >
        {decisionView[decision].label}
      </StatusText>
    ) : undefined;
  return (
    <List
      label={`步骤 ${index + 1}`}
      size="sm"
      title={
        <Inline gap={8} align="center">
          {step.name ? `第 ${index + 1} 步：${step.name}` : `步骤 ${index + 1}`}
          {step.status === ApprovalRequestStepStatus.InProgress && (
            <Badge tone="info">当前</Badge>
          )}
        </Inline>
      }
      count={`${approved} of ${step.requiredApprovals} approval${step.requiredApprovals === 1 ? "" : "s"}`}
    >
      {step.approvers.map((approver) => {
        const approval =
          approver.type === ApproverType.User
            ? step.approvals.find((entry) => entry.approverUserId === approver.id)
            : undefined;
        return (
          <ListRow
            key={`${approver.type}-${approver.id}`}
            value={`${approver.type}-${approver.id}`}
            label={label(approver.type, approver.id)}
            media={<Icon name={approver.type === ApproverType.Group ? "apps" : "user"} />}
            title={label(approver.type, approver.id)}
            description={approval?.comment ?? undefined}
            meta={decisionMeta(approval?.decision)}
          />
        );
      })}
      {viaGroup.map((approval) => (
        <ListRow
          key={approval.id}
          value={approval.id}
          label={label(ApproverType.User, approval.approverUserId)}
          media={<Icon name="user" />}
          title={label(ApproverType.User, approval.approverUserId)}
          description={approval.comment ?? "以用户组成员身份响应"}
          meta={decisionMeta(approval.decision)}
        />
      ))}
    </List>
  );
};

const RequestDetail = ({
  orgId,
  projectId,
  request,
  origin
}: {
  orgId: string;
  projectId: string;
  request: TApprovalRequest;
  origin: Origin;
}) => {
  const approvals = useV4Adapter("approvalRequests");
  const { user } = useV4Session();
  const go = useGo();
  const { data: viewer } = approvals.useViewer(projectId);
  const applicationId =
    request.scopeType === ApprovalPolicyScope.PkiApplication ? (request.scopeId ?? "") : "";
  const { data: application } = approvals.useApplication(applicationId);
  const cancel = approvals.useCancel();
  const label = useApproverLabel(projectId, true);
  const [decision, setDecision] = useState<ApprovalRequestApprovalDecision | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const isSigning = request.type === ApprovalPolicyType.CertCodeSigning;
  const back = backOf(orgId, request.type, origin);
  const certData = certDataOf(request);
  const revocationData = revocationDataOf(request);
  const signingData = signingDataOf(request);
  const requester = request.requesterName || "Unknown";
  const isPending = request.status === ApprovalRequestStatus.Pending;
  const block = decisionBlock(request, { userId: user.id, groupIds: viewer?.groupIds ?? [] });
  const cancelBlock =
    request.requesterId === user.id ? undefined : "Only the requester can cancel this request";
  const requestedCommonName = revocationData ? undefined : certData?.certificateRequest?.commonName;
  const facts: DataListItem[] = [
    ["Requester", requester],
    ["Email", request.requesterEmail || "None"],
    ["Status", <RequestStatus key="status" status={request.status} badge="sm" />],
    ["Requested", format(new Date(request.createdAt), "yyyy-MM-dd, hh:mm aaa")],
    ...(isSigning
      ? ([
          ["Signer", signingData?.signerName],
          ...(signingData?.requestedWindowDuration
            ? [["Access duration", `${signingData.requestedWindowDuration} from approval`]]
            : []),
          ...(signingData?.requestedSignings
            ? [["Allowed sign operations", String(signingData.requestedSignings)]]
            : [])
        ] as DataListItem[])
      : ([
          ["Profile", revocationData?.profileName ?? certData?.profileName],
          ...(requestedCommonName ? [["Common name", requestedCommonName]] : []),
          ...(application
            ? [
                [
                  "Application",
                  <Button key="application" variant="link" asChild>
                    <a href={orgHref(orgId, `/cert-manager/applications/${application.name}`)}>
                      {application.name}
                    </a>
                  </Button>
                ]
              ]
            : [])
        ] as DataListItem[])),
    ...(request.justification || signingData?.justification
      ? ([["Justification", request.justification || signingData?.justification]] as DataListItem[])
      : []),
    ...(request.expiresAt
      ? ([
          ["Expires", format(new Date(request.expiresAt), "yyyy-MM-dd, hh:mm aaa")]
        ] as DataListItem[])
      : [])
  ];
  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          breadcrumb={[back]}
          title={titleOf(request.type)}
          badges={<RequestStatus status={request.status} badge="control-sm" />}
          actions={
            isPending ? (
              <>
                <Button
                  variant="outline"
                  disabledReason={cancelBlock}
                  onClick={() => setCancelling(true)}
                >
                  取消请求
                </Button>
                {request.canReview && (
                  <>
                    <Button
                      variant="outline"
                      icon="x"
                      disabledReason={block}
                      onClick={() => setDecision(ApprovalRequestApprovalDecision.Rejected)}
                    >
                      拒绝
                    </Button>
                    <Button
                      variant="accent"
                      icon="check"
                      disabledReason={block}
                      onClick={() => setDecision(ApprovalRequestApprovalDecision.Approved)}
                    >
                      批准
                    </Button>
                  </>
                )}
              </>
            ) : undefined
          }
        />
        <DetailLayout
          asideLabel="Request details"
          aside={
            <Card variant="framed" title="详情">
              <DataList variant="props" density="compact" items={facts} />
            </Card>
          }
          secondary={
            <>
              {isSigning && <SigningScopeCard request={request} />}
              {revocationData && (
                <Card
                  variant="framed"
                  title="吊销"
                  hint="The certificate stays active until this request is approved. Once approved, it is revoked with this reason and added to its CA's revocation list."
                >
                  <DataList
                    variant="props"
                    density="compact"
                    items={[
                      [
                        "Certificate",
                        <Button key="certificate" variant="link" asChild>
                          <a
                            href={certificateHref(orgId, revocationData.certificateId, {
                              applicationName: origin.applicationName
                            })}
                          >
                            {revocationData.commonName || revocationData.serialNumber.toUpperCase()}
                          </a>
                        </Button>
                      ],
                      [
                        "Revocation reason",
                        crlReasonToNameMap[revocationData.revocationReason as CrlReason] ??
                          revocationData.revocationReason
                      ],
                      [
                        "Serial number",
                        <TruncatedValue
                          key="serial"
                          value={revocationData.serialNumber.toUpperCase()}
                          copyLabel="Copy serial number to clipboard"
                        />
                      ]
                    ]}
                  />
                </Card>
              )}
            </>
          }
        >
          {request.approversCanNoLongerApprove && (
            <Alert tone="warn">
              此请求剩余的可审批人数不足。
            </Alert>
          )}
          {request.steps.length === 0 && request.status === ApprovalRequestStatus.Approved ? (
            <List
              label="审批工作流"
              title="审批工作流"
              size="sm"
              empty={
                <EmptyState
                  size="sm"
                  media="bare"
                  icon="check-c"
                  title="已预审批"
                  description="管理员已预先批准此请求。"
                />
              }
            />
          ) : (
            request.steps.map((step, index) => (
              <StepList key={step.id} step={step} index={index} label={label} />
            ))
          )}
          {!isSigning && !revocationData && <CertificateSections orgId={orgId} request={request} />}
        </DetailLayout>
      </Stack>
      <DecisionDialog request={request} decision={decision} onClose={() => setDecision(null)} />
      <AlertDialog open={cancelling} onOpenChange={setCancelling}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要取消此审批请求吗？</AlertDialogTitle>
            <AlertDialogDescription>
              审批人将无法再对此进行操作。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>保留请求</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  await cancel.mutateAsync({ policyType: request.type, requestId: request.id });
                } catch (error) {
                  failed("Failed to cancel request", error);
                  return;
                }
                saved("Request cancelled");
                go(back.href);
              }}
            >
              取消请求
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
};

const ApprovalRequestDetail = () => {
  const { orgId, approvalRequestId } = useParams({ from: routeId });
  const { policyType, applicationName, signerId, from } = useSearch({ from: routeId });
  const { projectId, isPending: isResolving } = useCertManagerProjectId(orgId);
  const { data: request, isPending } = useV4Adapter("approvalRequests").useRequest({
    policyType: policyType ?? ApprovalPolicyType.CertRequest,
    requestId: approvalRequestId
  });
  if (isResolving || isPending) return <Loader size="page" label="正在加载审批请求" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  if (!request)
    return (
      <EmptyState
        icon="alert"
        title="未找到审批请求"
        description="它可能已被移除，或您可能没有权限访问它。"
        actions={
          <Button variant="outline" asChild>
            <a href={orgHref(orgId, "/cert-manager/requests")}>返回审批请求</a>
          </Button>
        }
      />
    );
  return (
    <RequestDetail
      orgId={orgId}
      projectId={projectId}
      request={request}
      origin={{ applicationName, signerId, from }}
    />
  );
};

export const ApprovalRequestDetailPage = () => (
  <>
    <PageTitle title="审批请求" />
    <ApprovalRequestDetail />
  </>
);

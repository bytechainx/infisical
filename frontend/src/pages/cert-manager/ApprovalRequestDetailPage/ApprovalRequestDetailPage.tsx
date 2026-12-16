import { faBan, faChevronLeft } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { format } from "date-fns";
import { twMerge } from "tailwind-merge";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { getCertificateLabel } from "@app/components/utilities/certificateDisplayUtils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  Detail,
  DetailLabel,
  DetailValue,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageLoader
} from "@app/components/v3";
import { useOrganization, useProject, useUser } from "@app/context";
import { usePopUp } from "@app/hooks";
import {
  APPLICATION_POLICY_TYPE_LABELS,
  ApprovalPolicyScope,
  ApprovalPolicyType,
  isCertificateActionPolicyType,
  TCertificateActionPolicyType
} from "@app/hooks/api/approvalPolicies";
import {
  approvalRequestQuery,
  ApprovalRequestStatus,
  CertRequestRequestData,
  CodeSigningRequestData,
  getRenewedCertificateName,
  isCertRenewalRequest,
  TCertificateActionRequestData,
  useCancelApprovalRequest
} from "@app/hooks/api/approvalRequests";
import { crlReasonToNameMap } from "@app/hooks/api/certificates/constants";
import { useGetPkiApplicationById } from "@app/hooks/api/pkiApplications";
import { Project, ProjectType } from "@app/hooks/api/projects/types";
import {
  CodeSigningScopeField,
  codeSigningScopeFieldLabels,
  MONOSPACED_SCOPE_FIELDS
} from "@app/hooks/api/signers";
import { ApplicationTab } from "@app/pages/cert-manager/ApplicationDetailsByIDPage/application-tabs";
import { getCertManagerLink } from "@app/pages/cert-manager/cert-manager-link";

import {
  ApprovalStepsSection,
  CertificateDetailsSection,
  RequestActionsSection
} from "./components";

const ROUTE_ID =
  "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/cert-manager/_cert-manager-layout/approvals/$approvalRequestId" as const;

const CERTIFICATE_ACTION_PENDING_NOTES: Record<TCertificateActionPolicyType, string> = {
  [ApprovalPolicyType.CertRevocation]:
    "The certificate isn't revoked until this request is approved. Once approved, it is revoked with the reason above and added to its CA's revocation list.",
  [ApprovalPolicyType.CertDeletion]:
    "The certificate isn't deleted until this request is approved. Deleting doesn't revoke it, so if it's still active, it stays trusted until it expires."
};

const CertificateActionDetailsSection = ({
  policyType,
  requestProject,
  requestData,
  applicationName,
  isPending,
  requesterName,
  requesterEmail
}: {
  policyType: TCertificateActionPolicyType;
  requestProject: Pick<Project, "id" | "type" | "orgId">;
  requestData: TCertificateActionRequestData;
  applicationName?: string;
  isPending: boolean;
  requesterName?: string;
  requesterEmail?: string;
}) => (
  <div className="flex flex-col gap-4">
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          请求人
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm font-medium text-foreground">{requesterName || "未知"}</p>
        {requesterEmail && <p className="text-sm text-muted">{requesterEmail}</p>}
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          {APPLICATION_POLICY_TYPE_LABELS[policyType]} 详情
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-muted">证书</span>
            <p className="text-sm text-foreground">
              <Link
                {...getCertManagerLink(requestProject, `certificates/${requestData.certificateId}`)}
                className="font-mono underline hover:text-foreground-secondary"
              >
                {getCertificateLabel(requestData, requestData.serialNumber.toUpperCase())}
              </Link>
            </p>
          </div>
          {"revocationReason" in requestData && (
            <div>
              <span className="text-xs text-muted">吊销原因</span>
              <p className="text-sm text-foreground">
                {crlReasonToNameMap[requestData.revocationReason] ?? requestData.revocationReason}
              </p>
            </div>
          )}
          <div>
            <span className="text-xs text-muted">序列号</span>
            <p className="font-mono text-xs break-all text-foreground">
              {requestData.serialNumber.toUpperCase()}
            </p>
          </div>
          <div>
            <span className="text-xs text-muted">配置</span>
            <p className="font-mono text-xs text-foreground">{requestData.profileName}</p>
          </div>
          {applicationName && (
            <div>
              <span className="text-xs text-muted">应用</span>
              <p className="font-mono text-xs text-foreground">{applicationName}</p>
            </div>
          )}
        </div>
        {isPending && (
          <p className="mt-4 border-t border-border-control pt-4 text-xs text-muted">
            {CERTIFICATE_ACTION_PENDING_NOTES[policyType]}
          </p>
        )}
      </CardContent>
    </Card>
  </div>
);

const CodeSigningDetailsSection = ({
  requestData,
  justification,
  requesterName,
  requesterEmail
}: {
  requestData: CodeSigningRequestData;
  justification?: string | null;
  requesterName?: string;
  requesterEmail?: string;
}) => {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            以下对象的签名访问权限 {requestData.signerName}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-sm font-medium text-foreground-secondary">
              {(requesterName || "U")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{requesterName || "未知"}</p>
              {requesterEmail && <p className="text-sm text-muted">{requesterEmail}</p>}
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>
            签名访问权限详情
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs text-muted">签名者</span>
              <p className="text-sm text-foreground">{requestData.signerName}</p>
            </div>
            {requestData.requestedWindowDuration && (
              <div>
                <span className="text-xs text-muted">访问时长</span>
                <p className="text-sm text-foreground">
                  {requestData.requestedWindowDuration} 从审批中
                </p>
              </div>
            )}
            {requestData.requestedSignings && (
              <div>
                <span className="text-xs text-muted">允许的签名操作</span>
                <p className="text-sm text-foreground">{requestData.requestedSignings}</p>
              </div>
            )}
            {justification && (
              <Detail className="col-span-2">
                <DetailLabel>原因</DetailLabel>
                <DetailValue className="max-h-72 thin-scrollbar overflow-y-auto whitespace-pre-wrap">
                  {justification}
                </DetailValue>
              </Detail>
            )}
          </div>
          {requestData.scope && Object.values(requestData.scope).some(Boolean) && (
            <div className="mt-4 border-t border-border-control pt-4">
              <h4 className="mb-1 text-sm font-normal text-foreground">请求范围</h4>
              <p className="mb-3 text-xs text-muted">
                仅当以下所有参数完全匹配时，才允许签名。
              </p>
              <div className="flex flex-col gap-4">
                {Object.values(CodeSigningScopeField)
                  .filter((field) => requestData.scope?.[field])
                  .map((field) => (
                    <div key={field}>
                      <span className="text-xs text-muted">
                        {codeSigningScopeFieldLabels[field]}
                      </span>
                      <p
                        className={twMerge(
                          "text-sm break-all text-foreground",
                          MONOSPACED_SCOPE_FIELDS.includes(field) && "font-mono text-xs"
                        )}
                      >
                        {requestData.scope?.[field]}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const PageContent = () => {
  const { approvalRequestId } = useParams({ from: ROUTE_ID });
  const { policyType, applicationName, signerId, from } = useSearch({ from: ROUTE_ID });
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const { user: currentUser } = useUser();
  const cancelApprovalRequest = useCancelApprovalRequest();
  const navigate = useNavigate();
  const { handlePopUpOpen, handlePopUpToggle, popUp } = usePopUp(["cancelRequest"]);

  const resolvedPolicyType = policyType || ApprovalPolicyType.CertRequest;
  const isCodeSigning = resolvedPolicyType === ApprovalPolicyType.CertCodeSigning;
  const certificateActionType = isCertificateActionPolicyType(resolvedPolicyType)
    ? resolvedPolicyType
    : undefined;
  const returnsToRequests = from === "root-requests" || Boolean(certificateActionType);

  const { data: request, isPending } = useQuery(
    approvalRequestQuery.getById({
      policyType: resolvedPolicyType,
      requestId: approvalRequestId
    })
  );

  const requestApplicationId =
    request?.scopeType === ApprovalPolicyScope.PkiApplication ? (request.scopeId ?? "") : "";
  const { data: requestApplication } = useGetPkiApplicationById(requestApplicationId);

  const handleRequestCancel = async () => {
    if (cancelApprovalRequest.isPending || !request) return;

    await cancelApprovalRequest.mutateAsync(
      {
        requestId: request.id,
        policyType: resolvedPolicyType
      },
      {
        onSuccess: () => {
          createNotification({
            text: "请求取消成功",
            type: "success"
          });
          if (applicationName) {
            navigate({
              to: "/organizations/$orgId/cert-manager/applications/$applicationName",
              params: {
                orgId: currentProject.orgId,
                applicationName
              },
              search: { selectedTab: ApplicationTab.Requests }
            });
            return;
          }
          if (returnsToRequests) {
            navigate({
              to: "/organizations/$orgId/cert-manager/requests",
              params: { orgId: currentProject.orgId }
            });
            return;
          }
          if (signerId) {
            navigate({
              to: "/organizations/$orgId/cert-manager/code-signing/$signerId",
              params: {
                orgId: currentOrg.id,
                signerId
              },
              search: { selectedTab: "approvals" }
            });
            return;
          }
          navigate({
            to: isCodeSigning
              ? "/organizations/$orgId/cert-manager/code-signing"
              : "/organizations/$orgId/cert-manager/approvals",
            params: {
              orgId: currentProject.orgId
            },
            search: undefined
          });
        }
      }
    );
  };

  if (isPending) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="flex h-full w-full items-center justify-center px-20">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FontAwesomeIcon icon={faBan} />
            </EmptyMedia>
            <EmptyTitle>未找到审批请求</EmptyTitle>
            <EmptyDescription>
              未找到对应 ID 的审批请求 {approvalRequestId}.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const requestProject = {
    id: request.projectId,
    orgId: currentOrg.id,
    type: ProjectType.CertificateManager
  };

  const getStatusBadgeVariant = (status: ApprovalRequestStatus) => {
    switch (status) {
      case ApprovalRequestStatus.Pending:
        return "warning";
      case ApprovalRequestStatus.Approved:
        return "success";
      case ApprovalRequestStatus.Rejected:
        return "danger";
      default:
        return "neutral";
    }
  };

  const getStatusLabel = (status: ApprovalRequestStatus) => {
    switch (status) {
      case ApprovalRequestStatus.Pending:
        return "Pending Review";
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const renderTitle = () => {
    if (isCodeSigning) {
      const reqData = request.requestData.requestData as CodeSigningRequestData;
      return (
        <>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-normal text-foreground">签名请求</h1>
            <Badge variant={getStatusBadgeVariant(request.status)}>
              {getStatusLabel(request.status)}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            签名者的签名请求{" "}
            <span className="font-medium text-foreground-secondary">{reqData.signerName}</span> 由{" "}
            {request.requesterName || "未知"}
          </p>
        </>
      );
    }

    const applicationLink = requestApplication && (
      <>
        {" "}
        在应用上{" "}
        <Link
          {...getCertManagerLink(requestProject, `applications/${requestApplication.name}`)}
          className="font-medium text-foreground-secondary underline hover:text-foreground"
        >
          {requestApplication.name}
        </Link>
      </>
    );

    if (certificateActionType) {
      const actionData = request.requestData.requestData as TCertificateActionRequestData;
      const actionLabel = APPLICATION_POLICY_TYPE_LABELS[certificateActionType];
      return (
        <>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-normal text-foreground">
              证书 {actionLabel} 请求
            </h1>
            <Badge variant={getStatusBadgeVariant(request.status)}>
              {getStatusLabel(request.status)}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            {actionLabel} 以下项目的请求：{" "}
            <span className="font-medium text-foreground-secondary">
              {getCertificateLabel(actionData, actionData.serialNumber.toUpperCase())}
            </span>{" "}
            由 {request.requesterName || "未知"}
            {applicationLink}
          </p>
          {request.approversCanNoLongerApprove && (
            <p className="mt-1 text-sm text-warning">
              此请求剩余的可审批人数不足。
            </p>
          )}
        </>
      );
    }

    const reqData = request.requestData.requestData as CertRequestRequestData;
    return (
      <>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-normal text-foreground">
            {isCertRenewalRequest(reqData)
              ? "证书续期审批请求"
              : "证书审批请求"}
          </h1>
          <Badge variant={getStatusBadgeVariant(request.status)}>
            {getStatusLabel(request.status)}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          证书 {isCertRenewalRequest(reqData) ? "续期" : "签发"} 以下项目的请求：{" "}
          <span className="font-medium text-foreground-secondary">
            {getRenewedCertificateName(reqData) ||
              reqData.certificateRequest?.commonName ||
              reqData.profileName}
          </span>{" "}
          由 {request.requesterName || "未知"}
          {applicationLink}
        </p>
      </>
    );
  };

  const renderDetailsSection = () => {
    if (isCodeSigning) {
      const reqData = request.requestData.requestData as CodeSigningRequestData;
      return (
        <CodeSigningDetailsSection
          requestData={reqData}
          justification={request.justification || reqData.justification}
          requesterName={request.requesterName}
          requesterEmail={request.requesterEmail}
        />
      );
    }
    if (certificateActionType) {
      return (
        <CertificateActionDetailsSection
          policyType={certificateActionType}
          requestProject={requestProject}
          requestData={request.requestData.requestData as TCertificateActionRequestData}
          applicationName={requestApplication?.name}
          isPending={request.status === ApprovalRequestStatus.Pending}
          requesterName={request.requesterName}
          requesterEmail={request.requesterEmail}
        />
      );
    }
    return <CertificateDetailsSection request={request} />;
  };

  const renderBackLink = () => {
    const linkClass =
      "mb-4 flex items-center gap-x-2 text-sm text-muted hover:text-foreground-secondary";

    if (applicationName) {
      return (
        <Link
          to="/organizations/$orgId/cert-manager/applications/$applicationName"
          params={{
            orgId: currentOrg.id,
            applicationName
          }}
          search={{ selectedTab: ApplicationTab.Requests }}
          className={linkClass}
        >
          <FontAwesomeIcon icon={faChevronLeft} />
          返回应用
        </Link>
      );
    }

    if (returnsToRequests) {
      return (
        <Link
          to="/organizations/$orgId/cert-manager/requests"
          params={{ orgId: currentOrg.id }}
          className={linkClass}
        >
          <FontAwesomeIcon icon={faChevronLeft} />
          请求
        </Link>
      );
    }

    if (signerId) {
      return (
        <Link
          to="/organizations/$orgId/cert-manager/code-signing/$signerId"
          params={{
            orgId: currentOrg.id,
            signerId
          }}
          search={{ selectedTab: "approvals" }}
          className={linkClass}
        >
          <FontAwesomeIcon icon={faChevronLeft} />
          返回签名者
        </Link>
      );
    }

    return (
      <Link
        to={
          isCodeSigning
            ? "/organizations/$orgId/cert-manager/code-signing"
            : "/organizations/$orgId/cert-manager/approvals"
        }
        params={{ orgId: currentOrg.id }}
        search={isCodeSigning ? undefined : { section: "certificates" }}
        className={linkClass}
      >
        <FontAwesomeIcon icon={faChevronLeft} />
        {isCodeSigning ? "签名请求" : "审批列表"}
      </Link>
    );
  };

  return (
    <div className="container mx-auto flex flex-col justify-between bg-page font-sans text-foreground-inverse">
      <div className="mx-auto mb-6 w-full max-w-8xl">
        {renderBackLink()}

        <div className="mb-6 flex items-start justify-between">
          <div>{renderTitle()}</div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted">
              已请求 {format(new Date(request.createdAt), "yyyy-MM-dd, hh:mm aaa")}
            </p>
            {request.requesterId === currentUser.id &&
              request.status === ApprovalRequestStatus.Pending && (
                <Button
                  onClick={() => handlePopUpOpen("cancelRequest")}
                  variant="outline"
                  size="xs"
                  isPending={cancelApprovalRequest.isPending}
                >
                  取消请求
                </Button>
              )}
          </div>
        </div>
        <div className="flex flex-col justify-center gap-4 lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-4">{renderDetailsSection()}</div>
          <div className="flex flex-col gap-4 lg:w-96 lg:flex-shrink-0">
            <RequestActionsSection request={request} canReview={request.canReview} />
            <ApprovalStepsSection request={request} />
          </div>
        </div>
      </div>
      <ConfirmationAlertDialog
        isOpen={popUp.cancelRequest.isOpen}
        confirmVariant="project"
        description="此操作不可逆。"
        confirmKey="cancel"
        title="确定要取消此审批请求吗？"
        onOpenChange={(isOpen) => handlePopUpToggle("cancelRequest", isOpen)}
        onConfirm={handleRequestCancel}
        isPending={cancelApprovalRequest.isPending}
        confirmLabel="Confirm"
      />
    </div>
  );
};

export const ApprovalRequestDetailPage = () => {
  return (
    <>
      <PageTitle title="审批请求" />
      <link rel="icon" href="/infisical.ico" />
      <PageContent />
    </>
  );
};

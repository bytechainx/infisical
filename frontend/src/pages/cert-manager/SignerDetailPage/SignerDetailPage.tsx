import { useState } from "react";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  BanIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  MoreVerticalIcon,
  PencilIcon,
  PenTool,
  RefreshCwIcon,
  RotateCwIcon,
  ShieldOffIcon,
  Trash2Icon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Badge,
  Button,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyHeader,
  EmptyTitle,
  PageHeader,
  PageLoader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import {
  SignerPermissionActions,
  SignerPermissionSub,
  useSignerPermission
} from "@app/context/SignerPermissionContext";
import { caSupportsCapability } from "@app/hooks/api/ca/constants";
import { CaCapability, CaType } from "@app/hooks/api/ca/enums";
import { CertStatus } from "@app/hooks/api/certificates/enums";
import { ProjectType } from "@app/hooks/api/projects/types";
import {
  getNextDigicertOrderId,
  getSignerStatusBadgeVariant,
  hasFailedRenewal,
  SignerStatus,
  signerStatusLabels,
  getSignerRevocationNote,
  useCheckSignerIssuance,
  useDeleteSigner,
  useDisableSigner,
  useEnableSigner,
  useGetSigner,
  useReissueSignerCertificate,
  useRenewSignerCertificate,
  getOpenCertificateRequest,
  getPendingRevocationRequestId
} from "@app/hooks/api/signers";

import { BadgeWithTooltip, SignerRequestFailedBadge } from "../components/SignerBadges";
import { PkiDocsUrls } from "../pki-docs-urls";
import { EditSignerModal } from "./components/EditSignerModal";
import { ExportSignerCertModal } from "./components/ExportSignerCertModal";
import { RevokeSignerCertificateDialog } from "./components/RevokeSignerCertificateDialog";
import { SignerApprovalsSection } from "./components/SignerApprovalsSection";
import { SignerCertificateDetailsCard } from "./components/SignerCertificateDetailsCard";
import { SignerMembersTab } from "./components/SignerMembersTab";
import { SigningOperationsTable } from "./components/SigningOperationsTable";

type Tab = "overview" | "approvals" | "members";

export const SignerDetailPage = () => {
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();

  const { signerId } = useParams({
    from: ROUTE_PATHS.CertManager.SignerDetailByIDPage.id
  });
  const { selectedTab } = useSearch({
    from: ROUTE_PATHS.CertManager.SignerDetailByIDPage.id
  });

  const activeTab: Tab = selectedTab ?? "overview";

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [isRenewOpen, setIsRenewOpen] = useState(false);
  const [isReissueOpen, setIsReissueOpen] = useState(false);

  const { data: signer, isLoading } = useGetSigner(signerId);
  const signerCaType = signer?.caType;
  const isDigicertSigner = signerCaType === CaType.DIGICERT;
  const { permission } = useSignerPermission();
  const can = (action: SignerPermissionActions) =>
    permission.can(action, SignerPermissionSub.Signer);
  const enableSigner = useEnableSigner();
  const disableSigner = useDisableSigner();
  const deleteSigner = useDeleteSigner();
  const reissueSigner = useReissueSignerCertificate();
  const renewSigner = useRenewSignerCertificate();
  const checkSignerIssuance = useCheckSignerIssuance();

  if (isLoading)
    return (
      <>
        <PageTitle title="签名者" />
        <PageLoader />
      </>
    );
  if (!signer)
    return (
      <>
        <PageTitle title="签名者" />
        <Empty>
          <EmptyHeader>
            <EmptyTitle>未找到签名者</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </>
    );

  const onCopyId = async () => {
    if (!(await copyToClipboardOrNotify(signer.id))) return;
    createNotification({ type: "success", text: "已复制签名者 ID" });
  };

  const onOpenExport = () => setIsExportOpen(true);

  const hasLiveCertificate =
    Boolean(signer.certificateId) && signer.certificateStatus !== CertStatus.REVOKED;
  const openCertificateRequest = getOpenCertificateRequest(signer);
  const pendingRevocationRequestId = getPendingRevocationRequestId(signer);
  const hasPendingCertificateRequest =
    signer.status === SignerStatus.Pending || Boolean(openCertificateRequest);
  const canRenewCertificate =
    hasLiveCertificate &&
    Boolean(signer.caId) &&
    !hasPendingCertificateRequest &&
    signer.status !== SignerStatus.Disabled &&
    signer.status !== SignerStatus.RevocationPending &&
    signer.status !== SignerStatus.Revoked;
  const canReissueRevokedCertificate =
    signer.status === SignerStatus.Revoked && Boolean(signer.caId);
  const canRevokeCertificate =
    (hasLiveCertificate || signer.status === SignerStatus.RevocationPending) &&
    !pendingRevocationRequestId &&
    !!signerCaType &&
    caSupportsCapability(signerCaType, CaCapability.REVOKE_CERTIFICATES);

  const pendingExternalOrder = openCertificateRequest?.externalOrder;
  let statusTooltip = getSignerRevocationNote(signer);
  if (!statusTooltip && signer.status === SignerStatus.Failed && signer.certificateFailureReason) {
    statusTooltip = signer.certificateFailureReason;
  } else if (!statusTooltip && signer.status === SignerStatus.Pending && pendingExternalOrder) {
    statusTooltip = `DigiCert order #${pendingExternalOrder.orderId} is waiting for approval. DigiCert emailed the order's approver a link, and the certificate is issued as soon as they approve it.`;
  }

  const showsRenewalBadge =
    signer.status !== SignerStatus.Pending &&
    signer.status !== SignerStatus.RevocationPending &&
    signer.status !== SignerStatus.Revoked;
  const signsUntilRenewed = signer.status === SignerStatus.Active;
  let renewalTooltip: string | null = null;
  if (showsRenewalBadge && openCertificateRequest) {
    const keepsSigning = signsUntilRenewed
      ? " The signer keeps signing with its current certificate until then."
      : "";
    renewalTooltip = pendingExternalOrder
      ? `DigiCert order #${pendingExternalOrder.orderId} is waiting for approval.${keepsSigning}`
      : `A new certificate is being issued.${keepsSigning}`;
  }
  const nextDigicertOrderId = getNextDigicertOrderId(signer);

  return (
    <>
      <PageTitle title={signer.name ? `签名者：${signer.name}` : "签名者"} />
      <div className="h-full bg-page">
        <div className="mx-auto flex flex-col text-foreground-inverse">
          <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
            <PageHeader
              backLink={
                <Link
                  to={ROUTE_PATHS.CertManager.CodeSigningPage.path}
                  params={{ orgId: currentOrg.id }}
                >
                  <ChevronLeftIcon size={16} />
                  返回签名者
                </Link>
              }
              scope={ProjectType.CertificateManager}
              icon={PenTool}
              title={
                <span className="inline-flex items-center gap-x-2 align-middle">
                  {signer.name}
                  <DocumentationLinkBadge href={PkiDocsUrls.codeSigning.signers.overview} />
                  <BadgeWithTooltip tooltip={statusTooltip}>
                    <Badge variant={getSignerStatusBadgeVariant(signer.status)}>
                      {signerStatusLabels[signer.status]}
                    </Badge>
                  </BadgeWithTooltip>
                  {renewalTooltip && (
                    <BadgeWithTooltip tooltip={renewalTooltip}>
                      <Badge variant="info">
                        <ClockIcon />
                        正在续期
                      </Badge>
                    </BadgeWithTooltip>
                  )}
                  {hasFailedRenewal(signer) && (
                    <SignerRequestFailedBadge reason={signer.certificateFailureReason} />
                  )}
                </span>
              }
              description={signer.description ?? undefined}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="xs">
                    <MoreVerticalIcon />
                    选项
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={2}>
                  <DropdownMenuItem onClick={onCopyId}>
                    <CopyIcon />
                    复制签名者 ID
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={onOpenExport}
                    isDisabled={
                      !signer.certificateId || !can(SignerPermissionActions.ExportCertificate)
                    }
                  >
                    <DownloadIcon />
                    导出证书
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setIsEditOpen(true)}
                    isDisabled={!can(SignerPermissionActions.Edit)}
                  >
                    <PencilIcon />
                    编辑设置
                  </DropdownMenuItem>
                  {/* eslint-disable-next-line no-nested-ternary */}
                  {signer.status === SignerStatus.Active ? (
                    <DropdownMenuItem
                      onClick={() => disableSigner.mutate({ signerId: signer.id })}
                      isDisabled={!can(SignerPermissionActions.ManageStatus)}
                    >
                      <BanIcon />
                      禁用签名者
                    </DropdownMenuItem>
                  ) : signer.status === SignerStatus.Disabled ? (
                    <DropdownMenuItem
                      onClick={() => enableSigner.mutate({ signerId: signer.id })}
                      isDisabled={!can(SignerPermissionActions.ManageStatus)}
                    >
                      <CheckCircleIcon />
                      启用签名者
                    </DropdownMenuItem>
                  ) : null}
                  {hasPendingCertificateRequest && (
                    <DropdownMenuItem
                      onClick={() => checkSignerIssuance.mutate(signer.id)}
                      isDisabled={
                        checkSignerIssuance.isPending ||
                        !can(SignerPermissionActions.ReissueCertificate)
                      }
                    >
                      <RefreshCwIcon />
                      立即检查签发状态
                    </DropdownMenuItem>
                  )}
                  {signer.status === SignerStatus.Failed && signer.caId && (
                    <DropdownMenuItem
                      onClick={() =>
                        reissueSigner.mutate({ signerId: signer.id, caId: signer.caId! })
                      }
                      isDisabled={!can(SignerPermissionActions.ReissueCertificate)}
                    >
                      <RotateCwIcon />
                      重试签发
                    </DropdownMenuItem>
                  )}
                  {canReissueRevokedCertificate && (
                    <DropdownMenuItem
                      onClick={() => setIsReissueOpen(true)}
                      isDisabled={
                        reissueSigner.isPending || !can(SignerPermissionActions.ReissueCertificate)
                      }
                    >
                      <RotateCwIcon />
                      重新签发证书
                    </DropdownMenuItem>
                  )}
                  {canRenewCertificate && (
                    <DropdownMenuItem
                      onClick={() => setIsRenewOpen(true)}
                      isDisabled={
                        renewSigner.isPending || !can(SignerPermissionActions.ReissueCertificate)
                      }
                    >
                      <RefreshCwIcon />
                      续订证书
                    </DropdownMenuItem>
                  )}
                  {canRevokeCertificate && (
                    <DropdownMenuItem
                      variant="danger"
                      onClick={() => setIsRevokeOpen(true)}
                      isDisabled={!can(SignerPermissionActions.RevokeCertificate)}
                    >
                      <ShieldOffIcon />
                      吊销证书
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="danger"
                    onClick={() => setIsDeleteOpen(true)}
                    isDisabled={!can(SignerPermissionActions.Delete)}
                  >
                    <Trash2Icon />
                    删除签名者
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </PageHeader>

            <div className="flex flex-col gap-8">
              {!signer.caId && (
                <div className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
                  此签名者未关联证书颁发机构，因此其证书无法自动续期。一旦过期，签名将停止，直至您在“编辑设置”中选择一个证书颁发机构。
                </div>
              )}

              <Tabs
                value={activeTab}
                onValueChange={(v) =>
                  navigate({
                    to: ROUTE_PATHS.CertManager.SignerDetailByIDPage.path,
                    params: { orgId: currentOrg.id, signerId },
                    search: { selectedTab: v as Tab }
                  })
                }
              >
                <TabsList variant="project" aria-label="签名者部分">
                  <TabsTrigger value="overview">概览</TabsTrigger>
                  <TabsTrigger value="approvals">审批</TabsTrigger>
                  <TabsTrigger value="members">成员</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="pt-2">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
                    <SignerCertificateDetailsCard signer={signer} />
                    <SigningOperationsTable signer={signer} signerId={signerId} />
                  </div>
                </TabsContent>
                <TabsContent value="approvals" className="pt-2">
                  <SignerApprovalsSection
                    signerId={signerId}
                    canPreApprove={Boolean(
                      permission.can(SignerPermissionActions.PreApprove, SignerPermissionSub.Signer)
                    )}
                    canRequestSign={Boolean(
                      permission.can(
                        SignerPermissionActions.RequestSign,
                        SignerPermissionSub.Signer
                      )
                    )}
                  />
                </TabsContent>
                <TabsContent value="members" className="pt-2">
                  <SignerMembersTab signerId={signerId} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>

      <EditSignerModal isOpen={isEditOpen} onOpenChange={setIsEditOpen} signer={signer} />
      <RevokeSignerCertificateDialog
        signer={signer}
        isOpen={isRevokeOpen}
        onOpenChange={setIsRevokeOpen}
      />
      <ExportSignerCertModal
        isOpen={isExportOpen}
        onOpenChange={setIsExportOpen}
        signerId={signer.id}
        signerName={signer.name}
      />
      <AlertDialog
        open={isReissueOpen}
        onOpenChange={setIsReissueOpen}
        isPending={reissueSigner.isPending}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <RotateCwIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>重新签发证书：'{signer.name}&apos;?</AlertDialogTitle>
            <AlertDialogDescription>
              这将从签名者的证书颁发机构使用新密钥签发新证书，使签名者能够重新进行签名。
              {isDigicertSigner && (
                <span className="mt-2 block font-medium text-warning">
                  这将提交一个新的 DigiCert 订单。
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={reissueSigner.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              isPending={reissueSigner.isPending}
              onClick={async (event) => {
                event.preventDefault();
                await reissueSigner.mutateAsync({ signerId: signer.id, caId: signer.caId! });
                setIsReissueOpen(false);
              }}
            >
              重新签发
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={isRenewOpen}
        onOpenChange={setIsRenewOpen}
        isPending={renewSigner.isPending}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <RefreshCwIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>续订证书：'{signer.name}&apos;?</AlertDialogTitle>
            <AlertDialogDescription>
              这将向签名者的证书颁发机构请求新证书。
              {signsUntilRenewed &&
                "在新证书签发前，签名者将继续使用当前证书进行签名。"}
              {isDigicertSigner && (
                <span className="mt-2 block font-medium text-warning">
                  这将在 DigiCert 上提交续订订单。如果您的账户没有未使用的代码签名订阅，系统将改为重新签发当前订单，且 DigiCert 将在 72 小时内吊销当前证书。
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={renewSigner.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              isPending={renewSigner.isPending}
              onClick={async (event) => {
                event.preventDefault();
                await renewSigner.mutateAsync(signer.id);
                setIsRenewOpen(false);
              }}
            >
              续期
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <AlertTriangleIcon className="text-danger" />
            </AlertDialogMedia>
            <AlertDialogTitle>删除签名者 '{signer.name}&apos;?</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久移除该签名者及其策略、成员、请求和签名历史记录。证书将保留用于审计，但签名将立即停止。
              {isDigicertSigner && (
                <span className="mt-2 block font-medium text-warning">
                  这还会在 DigiCert 上吊销该证书，使其无法再在任何地方用于签名。同一订单中的其他证书保持有效。
                  {nextDigicertOrderId &&
                    `DigiCert 订单 #${nextDigicertOrderId} 也已取消。`}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={deleteSigner.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isDisabled={deleteSigner.isPending}
              onClick={async () => {
                await deleteSigner.mutateAsync({
                  signerId: signer.id,
                  projectId: signer.projectId
                });
                navigate({
                  to: ROUTE_PATHS.CertManager.CodeSigningPage.path,
                  params: { orgId: currentOrg.id }
                });
              }}
            >
              删除签名者
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

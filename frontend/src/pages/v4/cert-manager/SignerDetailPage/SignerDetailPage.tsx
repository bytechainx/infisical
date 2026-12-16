import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  SignerPermissionActions,
  SignerPermissionSub
} from "@app/context/SignerPermissionContext/types";
import { caSupportsCapability } from "@app/hooks/api/ca/constants";
import { CaCapability } from "@app/hooks/api/ca/enums";
import { CertStatus } from "@app/hooks/api/certificates/enums";
import {
  getOpenCertificateRequest,
  getPendingRevocationRequestId,
  getSignerRevocationNote,
  hasFailedRenewal,
  SignerStatus,
  type TSigner
} from "@app/hooks/api/signers/types";

import { failed, saved } from "../../access/toast";
import { AccessRestricted, labelledPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo, v4Path } from "../../links";
import { CODE_SIGNING_DOCS, SignerStatusBadge } from "../CodeSigningPage/signer-shared";
import { ActivityTab } from "./activity-tab";
import { ApprovalsTab } from "./approvals-tab";
import { SignerCertificateCard } from "./certificate-card";
import { EditSignerSheet } from "./edit-signer-sheet";
import { MembersTab } from "./members-tab";
import {
  DeleteSignerDialog,
  ExportSignerCertificateDialog,
  ReissueSignerCertificateDialog,
  RenewSignerCertificateDialog,
  RevokeSignerCertificateDialog
} from "./signer-dialogs";

const routeId = v4Path("/organizations/$orgId/cert-manager/code-signing/$signerId/");

type Tab = "overview" | "approvals" | "members";

const statusNote = (signer: TSigner) => {
  const revocationNote = getSignerRevocationNote(signer);
  if (revocationNote) return revocationNote;
  if (signer.status === SignerStatus.Failed && signer.certificateFailureReason)
    return signer.certificateFailureReason;
  const pendingOrder = getOpenCertificateRequest(signer)?.externalOrder;
  if (signer.status === SignerStatus.Pending && pendingOrder)
    return `DigiCert order #${pendingOrder.orderId} is waiting for approval. DigiCert emailed the order's approver a link, and the certificate is issued as soon as they approve it.`;
  return null;
};

const renewalNote = (signer: TSigner) => {
  const openRequest = getOpenCertificateRequest(signer);
  if (
    !openRequest ||
    signer.status === SignerStatus.Pending ||
    signer.status === SignerStatus.RevocationPending ||
    signer.status === SignerStatus.Revoked
  )
    return null;
  const keepsSigning =
    signer.status === SignerStatus.Active
      ? " The signer keeps signing with its current certificate until then."
      : "";
  return openRequest.externalOrder
    ? `DigiCert order #${openRequest.externalOrder.orderId} is waiting for approval.${keepsSigning}`
    : `A new certificate is being issued.${keepsSigning}`;
};

const certificateActions = (signer: TSigner) => {
  const hasLiveCertificate =
    Boolean(signer.certificateId) && signer.certificateStatus !== CertStatus.REVOKED;
  const hasPendingCertificateRequest =
    signer.status === SignerStatus.Pending || Boolean(getOpenCertificateRequest(signer));
  const isRevoking =
    signer.status === SignerStatus.RevocationPending || signer.status === SignerStatus.Revoked;
  return {
    hasPendingCertificateRequest,
    canRetry: signer.status === SignerStatus.Failed && Boolean(signer.caId),
    canReissueRevoked: signer.status === SignerStatus.Revoked && Boolean(signer.caId),
    canRenew:
      hasLiveCertificate &&
      Boolean(signer.caId) &&
      !hasPendingCertificateRequest &&
      signer.status !== SignerStatus.Disabled &&
      !isRevoking,
    canRevoke:
      (hasLiveCertificate || signer.status === SignerStatus.RevocationPending) &&
      !getPendingRevocationRequestId(signer) &&
      Boolean(signer.caType) &&
      caSupportsCapability(signer.caType!, CaCapability.REVOKE_CERTIFICATES)
  };
};

type SignerDialog = "edit" | "export" | "delete" | "renew" | "reissue" | "revoke";

const SignerBadges = ({ signer }: { signer: TSigner }) => {
  const renewal = renewalNote(signer);
  return (
    <>
      <SignerStatusBadge signer={signer} note={statusNote(signer)} size="control-sm" />
      {renewal && (
        <Badge reason={renewal} tone="info" icon="clock" size="control-sm" collapse>
          正在续期
        </Badge>
      )}
      {hasFailedRenewal(signer) && (
        <Badge
          reason={`${(signer.certificateFailureReason ?? "").replace(/\.$/, "")}. The signer still has its current certificate.`}
          tone="warn"
          icon="alert"
          size="control-sm"
          collapse
        >
          请求失败
        </Badge>
      )}
      <DocumentationLink href={CODE_SIGNING_DOCS.signers} subject="Signers" />
    </>
  );
};

const SignerActionsMenu = ({
  signer,
  can,
  onOpen
}: {
  signer: TSigner;
  can: (action: SignerPermissionActions) => boolean;
  onOpen: (dialog: SignerDialog) => void;
}) => {
  const adapter = useV4Adapter("codeSigning");
  const enable = adapter.useEnableSigner();
  const disable = adapter.useDisableSigner();
  const reissue = adapter.useReissueSignerCertificate();
  const checkIssuance = adapter.useCheckSignerIssuance();
  const actions = certificateActions(signer);
  const blocked = (action: SignerPermissionActions) => (can(action) ? undefined : RESTRICTED);
  const reissueBlocked = blocked(SignerPermissionActions.ReissueCertificate);
  const exportBlocked = signer.certificateId
    ? blocked(SignerPermissionActions.ExportCertificate)
    : "This signer has no certificate yet";
  const statusBlocked =
    blocked(SignerPermissionActions.ManageStatus) ??
    (enable.isPending || disable.isPending ? "Updating the signer status" : undefined);

  const run = async (action: () => Promise<unknown>, failure: string) => {
    try {
      await action();
    } catch (error) {
      failed(failure, error);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button layout="trigger" variant="outline" icon="more">
          更多
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={async () => {
            if (await copyText(signer.id)) saved("Signer ID copied");
          }}
        >
          <Icon name="copy" />
          复制签名者 ID
        </DropdownMenuItem>
        <DropdownMenuItem disabledReason={exportBlocked} onSelect={() => onOpen("export")}>
          <Icon name="download" />
          导出证书
        </DropdownMenuItem>
        <DropdownMenuItem
          disabledReason={blocked(SignerPermissionActions.Edit)}
          onSelect={() => onOpen("edit")}
        >
          <Icon name="pencil" />
          编辑设置
        </DropdownMenuItem>
        {signer.status === SignerStatus.Active && (
          <DropdownMenuItem
            disabledReason={statusBlocked}
            onSelect={() =>
              run(
                () => disable.mutateAsync({ signerId: signer.id }),
                `Couldn't disable ${signer.name}`
              )
            }
          >
            <Icon name="pause" />
            禁用签名者
          </DropdownMenuItem>
        )}
        {signer.status === SignerStatus.Disabled && (
          <DropdownMenuItem
            disabledReason={statusBlocked}
            onSelect={() =>
              run(
                () => enable.mutateAsync({ signerId: signer.id }),
                `Couldn't enable ${signer.name}`
              )
            }
          >
            <Icon name="check" />
            启用签名者
          </DropdownMenuItem>
        )}
        {actions.hasPendingCertificateRequest && (
          <DropdownMenuItem
            disabledReason={
              reissueBlocked ??
              (checkIssuance.isPending ? "Wait for the issuance check to finish" : undefined)
            }
            onSelect={() =>
              run(
                () => checkIssuance.mutateAsync(signer.id),
                `Couldn't check issuance for ${signer.name}`
              )
            }
          >
            <Icon name="sync" />
            立即检查签发状态
          </DropdownMenuItem>
        )}
        {actions.canRetry && (
          <DropdownMenuItem
            disabledReason={
              reissueBlocked ?? (reissue.isPending ? "Wait for the reissue to finish" : undefined)
            }
            onSelect={() =>
              run(
                () => reissue.mutateAsync({ signerId: signer.id, caId: signer.caId! }),
                `Couldn't retry issuance for ${signer.name}`
              )
            }
          >
            <Icon name="sync" />
            重试签发
          </DropdownMenuItem>
        )}
        {actions.canReissueRevoked && (
          <DropdownMenuItem
            disabledReason={
              reissueBlocked ?? (reissue.isPending ? "Wait for the reissue to finish" : undefined)
            }
            onSelect={() => onOpen("reissue")}
          >
            <Icon name="sync" />
            重新签发证书
          </DropdownMenuItem>
        )}
        {actions.canRenew && (
          <DropdownMenuItem disabledReason={reissueBlocked} onSelect={() => onOpen("renew")}>
            <Icon name="sync" />
            续订证书
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {actions.canRevoke && (
          <DropdownMenuItem
            variant="destructive"
            disabledReason={blocked(SignerPermissionActions.RevokeCertificate)}
            onSelect={() => onOpen("revoke")}
          >
            <Icon name="shield" />
            吊销证书
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          variant="destructive"
          disabledReason={blocked(SignerPermissionActions.Delete)}
          onSelect={() => onOpen("delete")}
        >
          <Icon name="trash" />
          删除签名者
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const SignerDetail = ({
  orgId,
  signer,
  can
}: {
  orgId: string;
  signer: TSigner;
  can: (action: SignerPermissionActions) => boolean;
}) => {
  const go = useGo();
  const navigate = useNavigate();
  const { selectedTab } = useSearch({ from: routeId });
  const [dialog, setDialog] = useState<SignerDialog | null>(null);
  const close = () => setDialog(null);
  const tab: Tab = selectedTab ?? "overview";
  const listHref = orgHref(orgId, "/cert-manager/code-signing");

  return (
    <Stack gap={24}>
      <PageHeader
        breadcrumb={[{ label: "签名者", link: go.link(listHref) }]}
        title={signer.name}
        badges={<SignerBadges signer={signer} />}
        actions={<SignerActionsMenu signer={signer} can={can} onOpen={setDialog} />}
        tabs={
          <Tabs
            label="签名者部分"
            value={tab}
            onValueChange={(next) =>
              navigate({
                to: v4Path("/organizations/$orgId/cert-manager/code-signing/$signerId"),
                params: { orgId, signerId: signer.id },
                search: { selectedTab: next as Tab }
              })
            }
            tabs={[
              { value: "overview", label: "概览" },
              { value: "approvals", label: "审批" },
              { value: "members", label: "成员" }
            ]}
          />
        }
      />
      {!signer.caId && (
        <Alert tone="warn">
          此签名者没有证书颁发机构，因此其证书无法自动续期。一旦过期，签名将停止，直至您创建新的签名者。
        </Alert>
      )}
      {tab === "overview" && (
        <DetailLayout
          asideLabel="Signer details"
          aside={<SignerCertificateCard orgId={orgId} signer={signer} />}
        >
          <ActivityTab
            orgId={orgId}
            signer={signer}
            canExportCertificate={can(SignerPermissionActions.ExportCertificate)}
          />
        </DetailLayout>
      )}
      {tab === "approvals" && (
        <ApprovalsTab
          orgId={orgId}
          signerId={signer.id}
          canManagePolicy={can(SignerPermissionActions.ManagePolicy)}
          canPreApprove={can(SignerPermissionActions.PreApprove)}
          canRequestSign={can(SignerPermissionActions.RequestSign)}
        />
      )}
      {tab === "members" && (
        <MembersTab
          orgId={orgId}
          projectId={signer.projectId}
          signerId={signer.id}
          canManageMembers={can(SignerPermissionActions.ManageMembers)}
        />
      )}
      <EditSignerSheet open={dialog === "edit"} orgId={orgId} signer={signer} onClose={close} />
      <ExportSignerCertificateDialog signer={signer} open={dialog === "export"} onClose={close} />
      <RenewSignerCertificateDialog signer={signer} open={dialog === "renew"} onClose={close} />
      <ReissueSignerCertificateDialog signer={signer} open={dialog === "reissue"} onClose={close} />
      <RevokeSignerCertificateDialog signer={signer} open={dialog === "revoke"} onClose={close} />
      <DeleteSignerDialog
        signer={signer}
        open={dialog === "delete"}
        onClose={close}
        onDeleted={() => go(listHref)}
      />
    </Stack>
  );
};

const Page = () => {
  const { orgId, signerId } = useParams({ from: routeId });
  const adapter = useV4Adapter("codeSigning");
  const { data: signer, isPending } = adapter.useSigner(signerId);
  const { data: access, isPending: isLoadingAccess } = adapter.useSignerPermission(signerId);
  if (isPending || (signer && isLoadingAccess))
    return <Loader size="page" label="正在加载签名者" />;
  if (!signer)
    return (
      <EmptyState
        icon="cert"
        title="未找到签名者"
        description="它可能已被删除，或你没有访问权限。"
        actions={
          <Button variant="outline" asChild>
            <a href={orgHref(orgId, "/cert-manager/code-signing")}>返回签名者</a>
          </Button>
        }
      />
    );
  const can = (action: SignerPermissionActions) =>
    Boolean(access?.permission.can(action, SignerPermissionSub.Signer));
  if (!can(SignerPermissionActions.Read))
    return <AccessRestricted missing={[labelledPermission("Read", signer.name)]} />;
  return <SignerDetail orgId={orgId} signer={signer} can={can} />;
};

export const SignerDetailPage = () => {
  const { signerId } = useParams({ from: routeId });
  const { data: signer } = useV4Adapter("codeSigning").useSigner(signerId);
  return (
    <TooltipProvider>
      <PageTitle title={signer?.name ? `签名者：${signer.name}` : "签名者"} />
      <Page />
    </TooltipProvider>
  );
};

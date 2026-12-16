import { PlusIcon } from "lucide-react";

import {
  CertificateAuthoritiesUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge
} from "@app/components/v3";
import { ConfirmationAlertDialog } from "@app/components/v3/platform";
import {
  ProjectPermissionCertificateAuthorityActions,
  ProjectPermissionSub,
  useProject
} from "@app/context";
import { CaStatus, CaType, useDeleteCa, useGetCaQuota, useUpdateCa } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { PkiDocsUrls } from "../../pki-docs-urls";
import { ExternalCaModal } from "./ExternalCaModal";
import { ExternalCaTable } from "./ExternalCaTable";

export const ExternalCaSection = () => {
  const { currentProject } = useProject();
  const { mutateAsync: deleteCa } = useDeleteCa();
  const { mutateAsync: updateCa } = useUpdateCa();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "ca",
    "deleteCa",
    "caStatus" // enable / disable
  ] as const);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();

  // maxCas covers every CA type, so an external CA is capped the same way an internal one is.
  // maxInternalCas is deliberately not consulted here: it caps INTERNAL only.
  const { data: caQuota } = useGetCaQuota();
  const caLimit = caQuota?.certificateAuthorities;
  const isAtCaLimit = typeof caLimit?.limit === "number" && caLimit.used >= caLimit.limit;

  const handleCreateCa = () => {
    if (isAtCaLimit) {
      openUpgradeGate({
        intent: CertificateAuthoritiesUpgradeIntent,
        paywallKey: "cert-manager.external-ca"
      });
      return;
    }
    handlePopUpOpen("ca");
  };

  const onRemoveCaSubmit = async (id: string, type: CaType) => {
    if (!currentProject?.id) return;

    await deleteCa({ id, type });

    createNotification({
      text: "CA 删除成功",
      type: "success"
    });

    handlePopUpClose("deleteCa");
  };

  const onUpdateCaStatus = async ({
    caId,
    type,
    status
  }: {
    caId: string;
    type: CaType;
    status: CaStatus;
  }) => {
    if (!currentProject?.slug) return;

    await updateCa({ id: caId, type, status });

    createNotification({
      text: `已成功 ${status === CaStatus.ACTIVE ? "enabled" : "disabled"} CA`,
      type: "success"
    });

    handlePopUpClose("caStatus");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          外部证书颁发机构
          <DocumentationLinkBadge href={PkiDocsUrls.ca.external} />
        </CardTitle>
        <CardDescription>
          已连接到 Infisical 的第三方 CA。使用它们通过您现有的提供商签发证书。
        </CardDescription>
        <CardAction>
          <ProjectPermissionCan
            I={ProjectPermissionCertificateAuthorityActions.Create}
            a={ProjectPermissionSub.CertificateAuthorities}
          >
            {(isAllowed) => (
              <Button variant="project" onClick={handleCreateCa} isDisabled={!isAllowed}>
                <PlusIcon />
                创建外部 CA
              </Button>
            )}
          </ProjectPermissionCan>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ExternalCaTable handlePopUpOpen={handlePopUpOpen} />
      </CardContent>
      <ExternalCaModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteCa.isOpen}
        title={`确定要移除 CA ${(popUp?.deleteCa?.data as { dn: string })?.dn || ""} 吗？`}
        description="此操作将删除您的 CA 层级结构中位于其下方的其他 CA 和证书。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteCa", isOpen)}
        confirmKey="confirm"
        onConfirm={() =>
          onRemoveCaSubmit(
            (popUp?.deleteCa?.data as { caId: string })?.caId,
            (popUp?.deleteCa?.data as { type: CaType })?.type
          )
        }
      />
      <ConfirmationAlertDialog
        isOpen={popUp.caStatus.isOpen}
        title={`确定要 ${(popUp?.caStatus?.data as { status: string })?.status === CaStatus.ACTIVE
            ? "enable"
            : "disable"} CA ${(popUp?.caStatus?.data as { dn: string })?.dn || ""} 吗？`}
        description={
          (popUp?.caStatus?.data as { status: string })?.status === CaStatus.ACTIVE
            ? "此操作将允许 CA 重新开始签发证书。"
            : "此操作将阻止 CA 签发新证书。"
        }
        onOpenChange={(isOpen) => handlePopUpToggle("caStatus", isOpen)}
        confirmLabel="Proceed"
        confirmKey="confirm"
        onConfirm={() =>
          onUpdateCaStatus(
            popUp?.caStatus?.data as { caId: string; type: CaType; status: CaStatus }
          )
        }
      />

      {upgradeGate}
    </Card>
  );
};

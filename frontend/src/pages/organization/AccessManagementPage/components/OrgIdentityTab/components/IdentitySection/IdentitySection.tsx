import { useState } from "react";
import { PlusIcon } from "lucide-react";

import {
  MachineIdentityTemplatesUpgradeIntent,
  UpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DocumentationLinkBadge
} from "@app/components/v3";
import {
  OrgPermissionIdentityActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { OrgPermissionMachineIdentityAuthTemplateActions } from "@app/context/OrgPermissionContext/types";
import { withPermission } from "@app/hoc";
import { useDeleteOrgIdentity } from "@app/hooks/api";
import { useDeleteIdentityAuthTemplate } from "@app/hooks/api/identityAuthTemplates";
import { usePopUp } from "@app/hooks/usePopUp";

import { CreateOrgIdentitySheet } from "./CreateOrgIdentitySheet";
import { IdentityAuthTemplateModal } from "./IdentityAuthTemplateModal";
import { IdentityAuthTemplatesTable } from "./IdentityAuthTemplatesTable";
import { IdentityTable } from "./IdentityTable";
import { IdentityTokenAuthTokenModal } from "./IdentityTokenAuthTokenModal";
import { MachineAuthTemplateUsagesModal } from "./MachineAuthTemplateUsagesModal";

type Props = {
  view?: "identities" | "templates";
};

type ConfirmDeleteDialogProps = {
  isOpen: boolean;
  name: string;
  isPending: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => Promise<void>;
};

const ConfirmDeleteDialog = ({
  isOpen,
  name,
  isPending,
  onOpenChange,
  onConfirm
}: ConfirmDeleteDialogProps) => (
  <ConfirmationAlertDialog
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    title={`删除 ${name}？`}
    description="此操作无法撤销。"
    confirmKey="confirm"
    isPending={isPending}
    onConfirm={onConfirm}
  />
);

const IdentitySectionContent = ({ view = "identities" }: Props) => {
  const { subscription } = useSubscription();
  const { currentOrg, isSubOrganization } = useOrganization();
  const orgId = currentOrg?.id || "";

  const [areAuthTemplatesEmpty, setAreAuthTemplatesEmpty] = useState(false);

  const { mutateAsync: deleteMutateAsync, isPending: isDeletingIdentity } = useDeleteOrgIdentity();
  const { mutateAsync: deleteTemplateMutateAsync, isPending: isDeletingTemplate } =
    useDeleteIdentityAuthTemplate();
  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "identity",
    "identityAuthMethod",
    "deleteIdentity",
    "universalAuthClientSecret",
    "deleteUniversalAuthClientSecret",
    "upgradePlan",
    "tokenAuthToken",
    "createTemplate",
    "editTemplate",
    "deleteTemplate",
    "viewUsages",
    "addOptions"
  ] as const);

  const onDeleteIdentitySubmit = async (identityId: string) => {
    await deleteMutateAsync({
      identityId,
      orgId
    });

    createNotification({
      text: "成功删除机器身份",
      type: "success"
    });

    handlePopUpClose("deleteIdentity");
  };

  const onDeleteTemplateSubmit = async (templateId: string) => {
    await deleteTemplateMutateAsync({
      templateId,
      organizationId: orgId
    });

    createNotification({
      text: "模板删除成功",
      type: "success"
    });

    handlePopUpClose("deleteTemplate");
  };

  return (
    <>
      {view === "identities" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {isSubOrganization ? "子组织" : ""}机器身份
              <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/identities/machine-identities" />
            </CardTitle>
            <CardDescription>
              所有机器身份，覆盖您的{" "}
              {isSubOrganization ? "sub-organization" : "组织"}，包括作用域限定在单个项目内的部分。
            </CardDescription>
            <CardAction>
              <OrgPermissionCan
                I={OrgPermissionIdentityActions.Create}
                a={OrgPermissionSubjects.Identity}
              >
                {(isAllowed) => (
                  <Button
                    variant={isSubOrganization ? "sub-org" : "org"}
                    onClick={() => {
                      handlePopUpOpen("identity");
                    }}
                    isDisabled={!isAllowed}
                  >
                    <PlusIcon />
                    {isSubOrganization ? "添加" : "创建"}
                  </Button>
                )}
              </OrgPermissionCan>
            </CardAction>
          </CardHeader>
          <CardContent>
            <IdentityTable handlePopUpOpen={handlePopUpOpen} />
          </CardContent>
        </Card>
      )}
      {view === "templates" && (
        <Card>
          <CardHeader>
            <CardTitle>
              机器身份认证模板
              <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/identities/auth-templates" />
            </CardTitle>
            <CardDescription>
              在多个机器身份之间复用身份验证配置，以保持设置一致并更易于管理。
            </CardDescription>
            <CardAction>
              <OrgPermissionCan
                I={OrgPermissionMachineIdentityAuthTemplateActions.CreateTemplates}
                a={OrgPermissionSubjects.MachineIdentityAuthTemplate}
              >
                {(isAllowed) => (
                  <Button
                    variant={isSubOrganization ? "sub-org" : "org"}
                    onClick={() => {
                      if (subscription && !subscription.machineIdentityAuthTemplates) {
                        handlePopUpOpen("upgradePlan", {
                          isEnterpriseFeature: true,
                          text: "Your current plan does not include access to creating Machine Identity Auth Templates. To unlock this feature, please upgrade to Infisical Enterprise plan."
                        });
                        return;
                      }
                      handlePopUpOpen("createTemplate");
                    }}
                    isDisabled={!isAllowed}
                  >
                    <PlusIcon />
                    创建
                  </Button>
                )}
              </OrgPermissionCan>
            </CardAction>
          </CardHeader>
          <OrgPermissionCan
            I={OrgPermissionMachineIdentityAuthTemplateActions.ListTemplates}
            a={OrgPermissionSubjects.MachineIdentityAuthTemplate}
          >
            {(isAllowed) =>
              isAllowed ? (
                <CardContent className={areAuthTemplatesEmpty ? "hidden" : undefined}>
                  <IdentityAuthTemplatesTable
                    handlePopUpOpen={handlePopUpOpen}
                    onEmptyStateChange={setAreAuthTemplatesEmpty}
                  />
                </CardContent>
              ) : null
            }
          </OrgPermissionCan>
        </Card>
      )}
      {view === "templates" && (
        <>
          <IdentityAuthTemplateModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
          <MachineAuthTemplateUsagesModal
            isOpen={popUp.viewUsages.isOpen}
            onClose={() => handlePopUpClose("viewUsages")}
            templateId={
              (popUp?.viewUsages?.data as { template: { id: string; name: string } })?.template
                ?.id || ""
            }
            templateName={
              (popUp?.viewUsages?.data as { template: { id: string; name: string } })?.template
                ?.name || ""
            }
          />
          <ConfirmDeleteDialog
            isOpen={popUp.deleteTemplate.isOpen}
            name={(popUp?.deleteTemplate?.data as { name: string })?.name || "template"}
            isPending={isDeletingTemplate}
            onOpenChange={(isOpen) => handlePopUpToggle("deleteTemplate", isOpen)}
            onConfirm={() =>
              onDeleteTemplateSubmit(
                (popUp?.deleteTemplate?.data as { templateId: string })?.templateId
              )
            }
          />
        </>
      )}
      {view === "identities" && (
        <>
          <IdentityTokenAuthTokenModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
          <CreateOrgIdentitySheet
            isOpen={popUp.identity.isOpen}
            onOpenChange={(open) => handlePopUpToggle("identity", open)}
          />
          <ConfirmDeleteDialog
            isOpen={popUp.deleteIdentity.isOpen}
            name={(popUp?.deleteIdentity?.data as { name: string })?.name || "machine identity"}
            isPending={isDeletingIdentity}
            onOpenChange={(isOpen) => handlePopUpToggle("deleteIdentity", isOpen)}
            onConfirm={() =>
              onDeleteIdentitySubmit(
                (popUp?.deleteIdentity?.data as { identityId: string })?.identityId
              )
            }
          />
        </>
      )}
      <UpgradeGate
        paywallKey="organization.identity"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...MachineIdentityTemplatesUpgradeIntent,
          isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
        }}
      />
    </>
  );
};

export const IdentitySection = withPermission(() => <IdentitySectionContent />, {
  action: OrgPermissionIdentityActions.Read,
  subject: OrgPermissionSubjects.Identity,
  accessRestrictedMode: "dialog"
});

export const IdentityAuthTemplatesSection = () => <IdentitySectionContent view="templates" />;

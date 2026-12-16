import { useState } from "react";
import { PlusIcon } from "lucide-react";

import { GroupsUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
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
  OrgPermissionGroupActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useDeleteGroup } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { GroupWizardSteps } from "./groupWizardSteps";
import { OrgGroupModal } from "./OrgGroupModal";
import { OrgGroupsTable } from "./OrgGroupsTable";

export { GroupWizardSteps };

export const OrgGroupsSection = () => {
  const { subscription } = useSubscription();
  const { currentOrg, isSubOrganization } = useOrganization();
  const { mutateAsync: deleteMutateAsync } = useDeleteGroup();
  const [wizardStep, setWizardStep] = useState<GroupWizardSteps>(GroupWizardSteps.CreateGroup);

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "group",
    "groupMembers",
    "deleteGroup",
    "upgradePlan"
  ] as const);

  const handleAddGroupModal = () => {
    if (!subscription?.groups) {
      handlePopUpOpen("upgradePlan");
    } else {
      if (!isSubOrganization) {
        setWizardStep(GroupWizardSteps.CreateGroup);
      }
      handlePopUpOpen("group");
    }
  };

  const onDeleteGroupSubmit = async ({
    name,
    groupId,
    isLinkedGroup
  }: {
    name: string;
    groupId: string;
    isLinkedGroup?: boolean;
  }) => {
    await deleteMutateAsync({
      id: groupId,
      organizationId: currentOrg?.id
    });
    createNotification({
      text: isLinkedGroup
        ? "已成功取消用户组与子组织的关联"
        : `已成功删除名为 ${name} 的用户组`,
      type: "success"
    });

    handlePopUpClose("deleteGroup");
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {isSubOrganization ? "子" : ""}组织用户组
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/groups" />
          </CardTitle>
          <CardDescription>
            创建和管理 {isSubOrganization ? "sub-" : ""}组织用户组
          </CardDescription>
          <CardAction>
            <OrgPermissionCan I={OrgPermissionGroupActions.Create} a={OrgPermissionSubjects.Groups}>
              {(isAllowed) => (
                <Button
                  variant={isSubOrganization ? "sub-org" : "org"}
                  onClick={() => handleAddGroupModal()}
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
          <OrgGroupsTable handlePopUpOpen={handlePopUpOpen} />
        </CardContent>
      </Card>
      <OrgGroupModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
        wizardStep={wizardStep}
        setWizardStep={setWizardStep}
        isSubOrganization={isSubOrganization}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteGroup.isOpen}
        title={
          (popUp?.deleteGroup?.data as { name: string; isLinkedGroup?: boolean })?.isLinkedGroup
            ? `确定要取消用户组“${(popUp?.deleteGroup?.data as { name: string })?.name || ""}”与此子组织的关联吗？`
            : `确定要删除名为 ${(popUp?.deleteGroup?.data as { name: string })?.name || ""} 的用户组吗？`
        }
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteGroup", isOpen)}
        confirmKey="confirm"
        onConfirm={() =>
          onDeleteGroupSubmit(
            popUp?.deleteGroup?.data as { name: string; groupId: string; isLinkedGroup?: boolean }
          )
        }
      />
      <UpgradeGate
        intent={GroupsUpgradeIntent}
        paywallKey="organization.org-groups"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
      />
    </>
  );
};

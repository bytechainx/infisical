import { PlusIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { AddToProductDialog } from "@app/components/organization/ProductAccess";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { useOrganization, useUser } from "@app/context";
import {
  useAddUserToWsNonE2EE,
  useDeleteUserFromWorkspace,
  useGetOrgMembership,
  useGetOrgMembershipProjectMemberships
} from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { getUserProjectsFirstPageParams, UserProjectsTable } from "./UserProjectsTable";

type Props = {
  membershipId: string;
};

export const UserProjectsSection = ({ membershipId }: Props) => {
  const { user } = useUser();
  const { currentOrg } = useOrganization();

  const userId = user?.id || "";
  const orgId = currentOrg?.id || "";

  const { data: membership } = useGetOrgMembership(orgId, membershipId);
  const { data: projectMemberships } = useGetOrgMembershipProjectMemberships(
    orgId,
    membershipId,
    getUserProjectsFirstPageParams()
  );

  const { mutateAsync: removeUserFromWorkspace } = useDeleteUserFromWorkspace();
  const { mutateAsync: addUserToProject } = useAddUserToWsNonE2EE();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "addUserToProduct",
    "removeUserFromProject"
  ] as const);

  const {
    data: allProjectMemberships,
    isPending: isAllMembershipsLoading,
    isError: isAllMembershipsError
  } = useGetOrgMembershipProjectMemberships(
    orgId,
    membershipId,
    {},
    { enabled: popUp.addUserToProduct.isOpen }
  );

  const handleRemoveUser = async (projectId: string, projectType: string, username: string) => {
    await removeUserFromWorkspace({ projectId, projectType, usernames: [username], orgId });
    createNotification({
      text: "用户移除成功",
      type: "success"
    });
    handlePopUpClose("removeUserFromProject");
  };

  if (!membership) {
    return null;
  }

  const canAddToProduct = userId !== membership.user.id;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>产品</CardTitle>
          <CardDescription>管理此用户可以访问的产品和项目</CardDescription>
          {canAddToProduct && Boolean(projectMemberships?.totalCount) && (
            <CardAction>
              <Button
                onClick={() => {
                  handlePopUpOpen("addUserToProduct");
                }}
                size="xs"
                variant="outline"
              >
                <PlusIcon />
                添加到产品
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <UserProjectsTable
            membershipId={membershipId}
            handlePopUpOpen={handlePopUpOpen}
            canAddToProduct={canAddToProduct}
          />
        </CardContent>
      </Card>
      <AddToProductDialog
        isOpen={popUp.addUserToProduct.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("addUserToProduct", isOpen)}
        title="将用户添加到产品"
        actorLabel="user"
        memberProjectIds={allProjectMemberships?.memberships.map(({ project }) => project.id)}
        isMembershipsLoading={isAllMembershipsLoading}
        isMembershipsError={isAllMembershipsError}
        excludeV1Projects
        onAddToProject={(project, roleSlug) =>
          addUserToProject({
            projectId: project.id,
            projectType: project.type,
            usernames: [membership.user.username],
            roleSlugs: [roleSlug],
            orgId
          })
        }
      />
      <ConfirmationAlertDialog
        isOpen={popUp.removeUserFromProject.isOpen}
        confirmKey="remove"
        title={`确定要将此用户从 ${(popUp?.removeUserFromProject?.data as { projectName: string })?.projectName || ""} 中移除吗？`}
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("removeUserFromProject", isOpen)}
        onConfirm={() => {
          const popupData = popUp?.removeUserFromProject?.data as {
            username: string;
            projectId: string;
            projectType: string;
            projectName: string;
          };

          return handleRemoveUser(popupData.projectId, popupData.projectType, popupData.username);
        }}
      />
    </>
  );
};

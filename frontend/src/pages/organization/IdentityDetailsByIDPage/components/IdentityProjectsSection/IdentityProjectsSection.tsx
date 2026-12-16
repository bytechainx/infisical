import { PlusIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { AddToProductDialog } from "@app/components/organization/ProductAccess";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import {
  useCreateProjectIdentityMembership,
  useDeleteProjectIdentityMembership,
  useGetIdentityProjectMemberships
} from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { usePopUp } from "@app/hooks/usePopUp";

import { getIdentityProjectsFirstPageParams, IdentityProjectsTable } from "./IdentityProjectsTable";

type Props = {
  identityId: string;
};

type RemoveIdentityPopUpData = {
  identityId: string;
  identityName: string;
  projectId: string;
  projectType: ProjectType;
  projectName: string;
};

export const IdentityProjectsSection = ({ identityId }: Props) => {
  const { mutateAsync: deleteMutateAsync, isPending: isRemoving } =
    useDeleteProjectIdentityMembership();
  const { mutateAsync: addIdentityToProject } = useCreateProjectIdentityMembership();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "addIdentityToProduct",
    "removeIdentityFromProject"
  ] as const);

  const {
    data: allProjectMemberships,
    isPending: isAllMembershipsLoading,
    isError: isAllMembershipsError
  } = useGetIdentityProjectMemberships(
    identityId,
    {},
    { enabled: popUp.addIdentityToProduct.isOpen }
  );

  const removeIdentityData = popUp.removeIdentityFromProject.data as
    | RemoveIdentityPopUpData
    | undefined;

  const onRemoveIdentitySubmit = async () => {
    if (!removeIdentityData) return;

    await deleteMutateAsync({
      identityId: removeIdentityData.identityId,
      projectId: removeIdentityData.projectId,
      projectType: removeIdentityData.projectType
    });

    createNotification({
      text: "机器身份移除成功",
      type: "success"
    });

    handlePopUpClose("removeIdentityFromProject");
  };

  const { data: projectMemberships } = useGetIdentityProjectMemberships(
    identityId,
    getIdentityProjectsFirstPageParams()
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>产品</CardTitle>
          <CardDescription>
            管理此机器身份可以访问的产品和项目
          </CardDescription>
          {Boolean(projectMemberships?.totalCount) && (
            <CardAction>
              <Button
                onClick={() => {
                  handlePopUpOpen("addIdentityToProduct");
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
          <IdentityProjectsTable identityId={identityId} handlePopUpOpen={handlePopUpOpen} />
        </CardContent>
      </Card>
      <AlertDialog
        isPending={isRemoving}
        open={popUp.removeIdentityFromProject.isOpen}
        confirmationValue="confirm"
        onOpenChange={(isOpen) => {
          handlePopUpToggle("removeIdentityFromProject", isOpen);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>移除机器身份</AlertDialogTitle>
            <AlertDialogDescription>
              移除{" "}
              <span className="font-medium text-foreground">
                {removeIdentityData?.identityName ?? "此身份"}
              </span>{" "}
              来自{" "}
              <span className="font-medium text-foreground">
                {removeIdentityData?.projectName ?? "此项目"}
              </span>
              。该机器身份将失去通过此成员资格获得的所有访问权限。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            onConfirm={() => onRemoveIdentitySubmit().catch(() => undefined)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                onRemoveIdentitySubmit().catch(() => undefined);
              }}
            >
              移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AddToProductDialog
        isOpen={popUp.addIdentityToProduct.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("addIdentityToProduct", isOpen)}
        title="将机器身份添加到产品"
        actorLabel="machine identity"
        memberProjectIds={allProjectMemberships?.identityMemberships.map(
          ({ project }) => project.id
        )}
        isMembershipsLoading={isAllMembershipsLoading}
        isMembershipsError={isAllMembershipsError}
        onAddToProject={(project, roleSlug) =>
          addIdentityToProject({
            identityId,
            projectId: project.id,
            projectType: project.type,
            role: roleSlug
          })
        }
      />
    </>
  );
};

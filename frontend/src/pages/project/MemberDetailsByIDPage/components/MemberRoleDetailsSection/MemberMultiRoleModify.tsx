import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlertIcon, PlusIcon, RefreshCwIcon, TrashIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  IconButton,
  PageLoader,
  SheetFooter
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useProject,
  useSubscription
} from "@app/context";
import { useScopeVariant } from "@app/hooks";
import { useUpdateUserWorkspaceRole } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import { TWorkspaceUser } from "@app/hooks/api/types";

import { formRoleToPayload, roleAssignmentSchema, toFormAssignment } from "./roleAssignment";
import { RoleAssignmentRow } from "./RoleAssignmentRow";
import { useMemberRoleGrant } from "./useMemberRoleGrant";

const roleFormSchema = z.object({ roles: roleAssignmentSchema.array() });
type TRoleForm = z.infer<typeof roleFormSchema>;

type Props = {
  projectMember: TWorkspaceUser;
  onOpenUpgradeModal: () => void;
  onClose: () => void;
};

export const MemberMultiRoleModify = ({ projectMember, onOpenUpgradeModal, onClose }: Props) => {
  const scopeVariant = useScopeVariant();
  const { subscription } = useSubscription();
  const { projectId, currentProject } = useProject();
  const {
    isRolesLoading,
    isRolesError,
    refetchRoles,
    assignableRoleSlugs,
    getRolesForSelect,
    isEditDisabled
  } = useMemberRoleGrant(projectMember);
  const updateMembershipRole = useUpdateUserWorkspaceRole();

  const roleForm = useForm<TRoleForm>({
    resolver: zodResolver(roleFormSchema),
    values: { roles: projectMember?.roles?.map(toFormAssignment) ?? [] }
  });
  const selectedRoleList = useFieldArray({ name: "roles", control: roleForm.control });

  const handleRoleUpdate = async (data: TRoleForm) => {
    if (updateMembershipRole.isPending) return;

    const sanitizedRoles = data.roles.map(formRoleToPayload);
    const hasCustomRoleSelected = sanitizedRoles.some(
      (el) => !Object.values(ProjectMembershipRole).includes(el.role as ProjectMembershipRole)
    );

    if (hasCustomRoleSelected && subscription && !subscription?.rbac) {
      onOpenUpgradeModal();
      return;
    }

    const isCertManager = currentProject?.type === ProjectType.CertificateManager;
    await updateMembershipRole.mutateAsync({
      projectId,
      projectType: currentProject?.type,
      membershipId: isCertManager ? projectMember.user.id : projectMember.id,
      roles: sanitizedRoles
    });
    createNotification({ text: "成功更新角色", type: "success" });
    onClose();
  };

  if (isRolesError) {
    return (
      <div className="p-4">
        <Alert variant="danger">
          <CircleAlertIcon />
          <AlertTitle>
            无法加载{" "}
            {currentProject?.type === ProjectType.CertificateManager ? "角色" : "项目角色"}
          </AlertTitle>
          <AlertDescription>
            <span>重试以编辑此用户的角色。</span>
            <Button
              size="xs"
              variant="danger"
              onClick={() => refetchRoles().catch(() => undefined)}
            >
              <RefreshCwIcon />
              重试
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (isRolesLoading) {
    return (
      <div className="h-40">
        <PageLoader lottieClassName="w-16" />
      </div>
    );
  }

  return (
    <form
      onSubmit={roleForm.handleSubmit(handleRoleUpdate)}
      className="flex flex-1 flex-col overflow-hidden"
    >
      <div className="flex thin-scrollbar flex-1 flex-col gap-3 overflow-y-auto p-4">
        {selectedRoleList.fields.map(({ id }, index) => (
          <RoleAssignmentRow
            key={id}
            control={roleForm.control}
            setValue={roleForm.setValue}
            namePrefix={`roles.${index}.`}
            showLabels={index === 0}
            isEditDisabled={isEditDisabled}
            assignableRoleSlugs={assignableRoleSlugs}
            getRolesForSelect={getRolesForSelect}
            action={
              <IconButton
                size="md"
                variant="outline"
                aria-label="移除角色"
                className="shrink-0 hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                isDisabled={isEditDisabled || selectedRoleList.fields.length === 1}
                onClick={() => {
                  if (selectedRoleList.fields.length > 1) {
                    selectedRoleList.remove(index);
                  }
                }}
              >
                <TrashIcon />
              </IconButton>
            }
          />
        ))}
        <ProjectPermissionCan I={ProjectPermissionActions.Edit} a={ProjectPermissionSub.Member}>
          {(isAllowed) => (
            <Button
              type="button"
              variant="outline"
              className="self-start"
              isDisabled={!isAllowed || isEditDisabled}
              onClick={() =>
                selectedRoleList.append({
                  slug: ProjectMembershipRole.Member,
                  temporaryAccess: { isTemporary: false }
                })
              }
            >
              <PlusIcon />
              添加角色
            </Button>
          )}
        </ProjectPermissionCan>
      </div>
      <SheetFooter className="justify-end border-t">
        <Button type="button" variant="outline" onClick={onClose}>
          取消
        </Button>
        <Button
          type="submit"
          variant={scopeVariant}
          isDisabled={!roleForm.formState.isDirty || isEditDisabled}
          isPending={roleForm.formState.isSubmitting}
        >
          保存角色
        </Button>
      </SheetFooter>
    </form>
  );
};

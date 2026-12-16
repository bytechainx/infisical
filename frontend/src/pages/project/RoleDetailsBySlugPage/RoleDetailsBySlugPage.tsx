import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  CopyIcon,
  EllipsisIcon,
  InfoIcon,
  PencilIcon,
  TrashIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PageHeader
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission
} from "@app/context";
import { getProjectBaseURL, hidesProjects } from "@app/helpers/project";
import { useDeleteProjectRole, useGetProjectRoleBySlug } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import { usePopUp } from "@app/hooks/usePopUp";
import { DeleteProjectRoleDialog } from "@app/pages/project/RoleDetailsBySlugPage/components/DeleteProjectRoleDialog";
import { DuplicateProjectRoleModal } from "@app/pages/project/RoleDetailsBySlugPage/components/DuplicateProjectRoleModal";
import { EditProjectRoleDialog } from "@app/pages/project/RoleDetailsBySlugPage/components/EditProjectRoleDialog";
import { RolePermissionsSection } from "@app/pages/project/RoleDetailsBySlugPage/components/RolePermissionsSection";
import { ProjectAccessControlTabs } from "@app/types/project";

const Page = () => {
  const navigate = useNavigate();
  const roleSlug = useParams({
    strict: false,
    select: (el) => el.roleSlug as string
  });
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const { currentOrg } = useOrganization();
  const projectId = currentProject?.id || "";
  const orgId = currentOrg?.id || "";

  const isCertManager = currentProject?.type === ProjectType.CertificateManager;
  const { data } = useGetProjectRoleBySlug(projectId, roleSlug as string, currentProject?.type);
  const displayName = data?.name ?? "";

  const { mutateAsync: deleteProjectRole, isPending: isDeletingRole } = useDeleteProjectRole();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "role",
    "deleteRole",
    "duplicateRole"
  ] as const);

  const onDeleteRoleSubmit = async () => {
    if (!currentProject?.slug || !data?.id) return;

    await deleteProjectRole({
      projectId,
      // Legacy Certificate Manager custom roles use the generic project-role endpoint.
      id: data.id
    });

    createNotification({
      text: isCertManager ? "角色删除成功" : "项目角色删除成功",
      type: "success"
    });
    handlePopUpClose("deleteRole");
    navigate({
      to: `${getProjectBaseURL(currentProject.type)}/access-management` as const,
      params: {
        projectId,
        orgId
      },
      search: {
        selectedTab: ProjectAccessControlTabs.Roles
      }
    });
  };

  const isCustomRole = !Object.values(ProjectMembershipRole).includes(
    (data?.slug ?? "") as ProjectMembershipRole
  );
  const canEditRole = permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.Role);

  return (
    <div className="mx-auto flex flex-col justify-between text-foreground">
      {data && (
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope={currentProject.type}
            title={displayName}
            description={
              <>
                {data.slug} {data.description && `- ${data.description}`}
              </>
            }
            backLink={
              <Link
                to={`${getProjectBaseURL(currentProject.type)}/access-management`}
                params={{
                  projectId,
                  orgId
                }}
                search={{
                  selectedTab: ProjectAccessControlTabs.Roles
                }}
              >
                <ChevronLeftIcon aria-hidden className="size-4" />
                {hidesProjects(currentProject?.type) ? "角色" : "项目角色"}
              </Link>
            }
          >
            {isCustomRole && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    选项
                    <EllipsisIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(data.id))) return;
                      createNotification({
                        text: "已将 ID 复制到剪贴板",
                        type: "info"
                      });
                    }}
                  >
                    <CopyIcon />
                    复制 ID
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(data.slug))) return;
                      createNotification({
                        text: "已将 Slug 复制到剪贴板",
                        type: "info"
                      });
                    }}
                  >
                    <CopyIcon />
                    复制 Slug
                  </DropdownMenuItem>
                  <ProjectPermissionCan
                    I={ProjectPermissionActions.Edit}
                    a={ProjectPermissionSub.Role}
                  >
                    {(isAllowed) => (
                      <DropdownMenuItem
                        onClick={() =>
                          handlePopUpOpen("role", {
                            roleSlug
                          })
                        }
                        isDisabled={!isAllowed}
                      >
                        <PencilIcon />
                        编辑角色
                      </DropdownMenuItem>
                    )}
                  </ProjectPermissionCan>
                  <ProjectPermissionCan
                    I={ProjectPermissionActions.Create}
                    a={ProjectPermissionSub.Role}
                  >
                    {(isAllowed) => (
                      <DropdownMenuItem
                        onClick={() => {
                          handlePopUpOpen("duplicateRole");
                        }}
                        isDisabled={!isAllowed}
                      >
                        <CopyIcon />
                        复制角色
                      </DropdownMenuItem>
                    )}
                  </ProjectPermissionCan>
                  <ProjectPermissionCan
                    I={ProjectPermissionActions.Delete}
                    a={ProjectPermissionSub.Role}
                  >
                    {(isAllowed) => (
                      <DropdownMenuItem
                        variant="danger"
                        onClick={() => handlePopUpOpen("deleteRole")}
                        isDisabled={!isAllowed}
                      >
                        <TrashIcon />
                        删除角色
                      </DropdownMenuItem>
                    )}
                  </ProjectPermissionCan>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </PageHeader>
          <div className="flex flex-col gap-4">
            {isCertManager && isCustomRole && (
              <Alert variant="info">
                <InfoIcon />
                <AlertTitle>自定义角色在证书管理中作为成员生效</AlertTitle>
                <AlertDescription>
                  在新的证书管理流程中，访问权限通过应用成员身份（管理员或成员）授予。此处定义的权限仅适用于旧版端点——拥有此角色的用户在证书管理中将被视为成员，且仅能查看其已明确加入的应用内的资源。
                </AlertDescription>
              </Alert>
            )}
            <RolePermissionsSection
              roleSlug={roleSlug}
              isDisabled={!isCustomRole || !canEditRole}
            />
          </div>
        </div>
      )}
      <EditProjectRoleDialog
        isOpen={popUp.role.isOpen}
        role={data}
        onOpenChange={(isOpen) => handlePopUpToggle("role", isOpen)}
      />
      <DeleteProjectRoleDialog
        isOpen={popUp.deleteRole.isOpen}
        roleName={data?.name ?? (isCertManager ? "role" : "project role")}
        confirmationKey="confirm"
        isPending={isDeletingRole}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteRole", isOpen)}
        onConfirm={onDeleteRoleSubmit}
      />
      <DuplicateProjectRoleModal
        isOpen={popUp.duplicateRole.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("duplicateRole", isOpen)}
        roleSlug={roleSlug}
      />
    </div>
  );
};

export const RoleDetailsBySlugPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("page-titles.role")} />
      <link rel="icon" href="/infisical.ico" />
      <ProjectPermissionCan
        I={ProjectPermissionActions.Read}
        a={ProjectPermissionSub.Role}
        renderGuardBanner
        passThrough={false}
      >
        <Page />
      </ProjectPermissionCan>
    </>
  );
};

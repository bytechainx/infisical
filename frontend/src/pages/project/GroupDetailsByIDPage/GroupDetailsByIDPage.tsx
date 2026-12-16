import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  PageHeader,
  Skeleton
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import { getProjectBaseURL, getProjectLabel, hidesProjects } from "@app/helpers/project";
import { usePopUp } from "@app/hooks";
import { useDeleteGroupFromWorkspace } from "@app/hooks/api";
import { useGetWorkspaceGroupMembershipDetails } from "@app/hooks/api/projects/queries";
import { ProjectAccessControlTabs } from "@app/types/project";

import { GroupDetailsSection } from "./components/GroupDetailsSection";
import { GroupMembersSection } from "./components/GroupMembersSection";

const Page = () => {
  const groupId = useParams({
    strict: false,
    select: (el) => el.groupId as string
  });

  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  const { data: groupMembership, isPending } = useGetWorkspaceGroupMembershipDetails(
    currentProject.id,
    groupId,
    currentProject.type
  );

  const { mutateAsync: deleteMutateAsync, isPending: isRemovingGroup } =
    useDeleteGroupFromWorkspace();
  const navigate = useNavigate();

  const { handlePopUpToggle, popUp, handlePopUpClose, handlePopUpOpen } = usePopUp([
    "deleteGroup"
  ] as const);

  const onRemoveGroupSubmit = async () => {
    if (!groupMembership) return;

    try {
      await deleteMutateAsync({
        groupId: groupMembership.group.id,
        projectId: currentProject.id,
        projectType: currentProject.type
      });
    } catch {
      return;
    }

    createNotification({
      text: `已成功从 ${getProjectLabel(currentProject.type).toLowerCase()} 移除用户组`,
      type: "success"
    });

    handlePopUpClose("deleteGroup");

    navigate({
      to: `${getProjectBaseURL(currentProject.type)}/access-management`,
      params: {
        orgId: currentOrg.id,
        projectId: currentProject.id
      },
      search: {
        selectedTab: ProjectAccessControlTabs.Groups
      }
    });
  };

  const productLabel = getProjectLabel(currentProject.type);

  if (isPending) {
    return (
      <div
        className="@container mx-auto flex max-w-8xl flex-col gap-5"
        role="status"
        aria-label="正在加载用户组详情"
        aria-busy="true"
      >
        <Skeleton className="h-4 w-36" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex flex-col gap-5 @4xl:flex-row">
          <Skeleton className="h-64 w-full @4xl:max-w-[24rem] @4xl:shrink-0" />
          <Skeleton className="h-64 min-w-0 flex-1" />
        </div>
      </div>
    );
  }

  const backLinkProps = {
    to: `${getProjectBaseURL(currentProject.type)}/access-management`,
    params: {
      projectId: currentProject.id,
      orgId: currentOrg.id
    },
    search: {
      selectedTab: ProjectAccessControlTabs.Groups
    }
  } as const;
  const backLinkLabel = hidesProjects(currentProject.type) ? "Groups" : "Project Groups";

  return (
    <div className="@container mx-auto flex max-w-8xl flex-col">
      {groupMembership ? (
        <>
          <PageHeader
            scope={currentProject.type}
            title={groupMembership.group.name}
            description={`配置并管理 ${productLabel.toLowerCase()} 访问控制`}
            backLink={
              <Link {...backLinkProps}>
                <ChevronLeftIcon aria-hidden className="size-4" />
                {backLinkLabel}
              </Link>
            }
          >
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
                    if (!(await copyToClipboardOrNotify(groupMembership.group.id))) return;
                    createNotification({
                      text: "用户组 ID 已复制到剪贴板",
                      type: "info"
                    });
                  }}
                >
                  复制组 ID
                </DropdownMenuItem>

                <ProjectPermissionCan
                  I={ProjectPermissionActions.Delete}
                  a={ProjectPermissionSub.Groups}
                >
                  {(isAllowed) => (
                    <DropdownMenuItem
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() => handlePopUpOpen("deleteGroup")}
                    >
                      移出 {productLabel}
                    </DropdownMenuItem>
                  )}
                </ProjectPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </PageHeader>
          <div className="flex flex-col gap-5 @4xl:flex-row">
            <GroupDetailsSection groupMembership={groupMembership} />
            <GroupMembersSection groupMembership={groupMembership} />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-8">
          <Link
            {...backLinkProps}
            className="flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ChevronLeftIcon aria-hidden className="size-4" />
            {backLinkLabel}
          </Link>
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>未找到用户组</EmptyTitle>
              <EmptyDescription>
                此用户组不可用或不再分配给该{" "}
                {productLabel.toLowerCase()}.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      )}
      <ConfirmationAlertDialog
        isOpen={popUp.deleteGroup.isOpen}
        onOpenChange={(isOpen) => {
          if (!isRemovingGroup) handlePopUpToggle("deleteGroup", isOpen);
        }}
        title={`从 ${productLabel} 中移除“${groupMembership?.group.name}”？`}
        description={`这将移除该用户组对此 ${productLabel.toLowerCase()} 的访问权限。您稍后可重新添加该用户组。`}
        confirmKey={groupMembership?.group.name ?? ""}
        confirmLabel="Remove Group"
        isPending={isRemovingGroup}
        onConfirm={onRemoveGroupSubmit}
      />
    </div>
  );
};

export const GroupDetailsByIDPage = () => {
  const { currentProject } = useProject();
  const projectsHidden = hidesProjects(currentProject.type);
  return (
    <>
      <PageTitle title={projectsHidden ? "组" : "项目用户组"} />
      <link rel="icon" href="/infisical.ico" />
      <ProjectPermissionCan
        I={ProjectPermissionActions.Read}
        a={ProjectPermissionSub.Groups}
        passThrough={false}
        renderGuardBanner
      >
        <Page />
      </ProjectPermissionCan>
    </>
  );
};

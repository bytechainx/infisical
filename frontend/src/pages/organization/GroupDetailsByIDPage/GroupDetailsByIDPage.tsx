import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Spinner
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import { OrgPermissionGroupActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useDeleteGroup } from "@app/hooks/api";
import { useGetGroupById } from "@app/hooks/api/groups/queries";
import { usePopUp } from "@app/hooks/usePopUp";

import { GroupCreateUpdateModal } from "./components/GroupCreateUpdateModal";
import { GroupDetailsSection } from "./components/GroupDetailsSection";
import { GroupMembersSection } from "./components/GroupMembersSection";
import { GroupProjectsSection } from "./components/GroupProjectsSection";

export enum TabSections {
  Member = "members",
  Groups = "groups",
  Roles = "roles",
  Identities = "identities"
}

const Page = () => {
  const navigate = useNavigate();
  const params = useParams({
    from: ROUTE_PATHS.Organization.GroupDetailsByIDPage.id
  });
  const groupId = params.groupId as string;

  const { data, isPending } = useGetGroupById(groupId);

  const { isSubOrganization, currentOrg } = useOrganization();

  const canEditGroup = Boolean(data && currentOrg && data.group.orgId === currentOrg.id);

  const { mutateAsync: deleteMutateAsync } = useDeleteGroup();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "groupCreateUpdate",
    "deleteGroup"
  ] as const);

  const onDeleteGroupSubmit = async ({ name, id }: { name: string; id: string }) => {
    await deleteMutateAsync({
      id,
      organizationId: currentOrg?.id
    });
    createNotification({
      text: `已成功删除 ${name} 用户组`,
      type: "success"
    });
    navigate({
      to: "/organizations/$orgId/access-management" as const,
      params: { orgId: currentOrg.id },
      search: {
        selectedTab: TabSections.Groups
      }
    });

    handlePopUpClose("deleteGroup");
  };

  if (isPending)
    return (
      <div className="flex w-full items-center justify-center p-24">
        <Spinner />
      </div>
    );

  const isLinkedGroup = data && currentOrg ? data.group.orgId !== currentOrg.id : false;

  return (
    <div className="@container mx-auto flex max-w-8xl flex-col">
      {data && (
        <>
          <Link
            to="/organizations/$orgId/access-management"
            params={{ orgId: currentOrg.id }}
            search={{
              selectedTab: TabSections.Groups
            }}
            className="mb-4 flex w-fit items-center gap-x-1 text-sm text-muted transition duration-100 hover:text-muted/80"
          >
            <ChevronLeftIcon size={16} />
            {isSubOrganization ? "子" : ""}组织用户组
          </Link>
          <PageHeader
            scope={isSubOrganization ? "namespace" : "org"}
            description={`配置并管理${isSubOrganization ? "sub-" : ""}组织用户组`}
            title={data.group.name}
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
                    if (!(await copyToClipboardOrNotify(groupId))) return;
                    createNotification({
                      text: "用户组 ID 已复制到剪贴板",
                      type: "info"
                    });
                  }}
                >
                  复制组 ID
                </DropdownMenuItem>
                {canEditGroup && (
                  <OrgPermissionCan
                    I={OrgPermissionGroupActions.Edit}
                    a={OrgPermissionSubjects.Groups}
                  >
                    {(isAllowed) => (
                      <DropdownMenuItem
                        isDisabled={!isAllowed}
                        onClick={() => {
                          handlePopUpOpen("groupCreateUpdate", {
                            groupId,
                            name: data.group.name,
                            slug: data.group.slug,
                            role: data.group.roleId || data.group.role
                          });
                        }}
                      >
                        编辑用户组
                      </DropdownMenuItem>
                    )}
                  </OrgPermissionCan>
                )}
                <OrgPermissionCan
                  I={OrgPermissionGroupActions.Delete}
                  a={OrgPermissionSubjects.Groups}
                >
                  {(isAllowed) => (
                    <DropdownMenuItem
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() => {
                        handlePopUpOpen("deleteGroup", {
                          id: groupId,
                          name: data.group.name,
                          isLinkedGroup
                        });
                      }}
                    >
                      {isLinkedGroup ? "取消关联用户组" : "删除用户组"}
                    </DropdownMenuItem>
                  )}
                </OrgPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </PageHeader>
          <div className="flex flex-col gap-5 @4xl:flex-row">
            <GroupDetailsSection
              groupId={groupId}
              handlePopUpOpen={handlePopUpOpen}
              canEditGroup={canEditGroup}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-y-5">
              <GroupMembersSection
                groupId={groupId}
                groupSlug={data.group.slug}
                isLinkedGroup={isLinkedGroup}
              />
              <GroupProjectsSection groupId={groupId} hideAddToProject={isLinkedGroup} />
            </div>
          </div>
        </>
      )}
      <GroupCreateUpdateModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteGroup.isOpen}
        title={
          (popUp?.deleteGroup?.data as { isLinkedGroup?: boolean })?.isLinkedGroup
            ? `确定要取消用户组“${(popUp?.deleteGroup?.data as { name: string })?.name || ""}”与此子组织的关联吗？`
            : `确定要删除名为 ${(popUp?.deleteGroup?.data as { name: string })?.name || ""} 的用户组吗？`
        }
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteGroup", isOpen)}
        confirmKey="confirm"
        onConfirm={() =>
          onDeleteGroupSubmit(popUp?.deleteGroup?.data as { name: string; id: string })
        }
      />
    </div>
  );
};

export const GroupDetailsByIDPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("page-titles.group")} />
      <link rel="icon" href="/infisical.ico" />
      <OrgPermissionCan
        passThrough={false}
        I={OrgPermissionGroupActions.Read}
        a={OrgPermissionSubjects.Groups}
      >
        <Page />
      </OrgPermissionCan>
    </>
  );
};

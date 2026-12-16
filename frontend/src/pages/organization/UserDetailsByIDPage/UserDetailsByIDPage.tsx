import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";

import { CustomRolesUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@app/components/v3";
import { ConfirmationAlertDialog, PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import {
  OrgPermissionMemberActions,
  OrgPermissionSubjects,
  useOrganization,
  useUser
} from "@app/context";
import { withPermission } from "@app/hoc";
import {
  useDeleteOrgMembership,
  useGetOrgMembership,
  useUpdateOrgMembership
} from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";
import { OrgAccessControlTabSections } from "@app/types/org";

import { UserDetailsSection, UserOrgMembershipModal, UserProjectsSection } from "./components";
import { UserAuditLogsSection } from "./components/UserProjectsSection/UserAuditLogsSection";
import { UserGroupsSection } from "./components/UserProjectsSection/UserGroupsSection";

const Page = withPermission(
  () => {
    const navigate = useNavigate();
    const search = useParams({
      from: ROUTE_PATHS.Organization.UserDetailsByIDPage.id
    });
    const membershipId = search.membershipId as string;
    const { user } = useUser();
    const { currentOrg, isSubOrganization } = useOrganization();

    const userId = user?.id || "";
    const orgId = currentOrg?.id || "";

    const { data: membership } = useGetOrgMembership(orgId, membershipId);

    const { mutateAsync: deleteOrgMembership } = useDeleteOrgMembership();
    const { mutateAsync: updateOrgMembership } = useUpdateOrgMembership();

    const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
      "removeMember",
      "orgMembership",
      "deactivateMember",
      "upgradePlan"
    ] as const);

    const onDeactivateMemberSubmit = async (orgMembershipId: string) => {
      await updateOrgMembership({
        organizationId: orgId,
        membershipId: orgMembershipId,
        isActive: false
      });

      createNotification({
        text: "已成功在组织中停用该用户",
        type: "success"
      });

      handlePopUpClose("deactivateMember");
    };

    const onRemoveMemberSubmit = async (orgMembershipId: string) => {
      await deleteOrgMembership({
        orgId,
        membershipId: orgMembershipId
      });

      createNotification({
        text: "已成功从组织中移除用户",
        type: "success"
      });

      handlePopUpClose("removeMember");
      navigate({
        to: "/organizations/$orgId/access-management" as const,
        params: { orgId },
        search: {
          selectedTab: OrgAccessControlTabSections.Member
        }
      });
    };

    return (
      <div className="@container mx-auto flex max-w-8xl flex-col">
        {membership && (
          <>
            <Link
              to="/organizations/$orgId/access-management"
              params={{ orgId }}
              search={{
                selectedTab: OrgAccessControlTabSections.Member
              }}
              className="mb-4 flex w-fit items-center gap-x-1 text-sm text-muted transition duration-100 hover:text-muted/80"
            >
              <ChevronLeftIcon size={16} />
              {isSubOrganization ? "子" : ""}组织用户
            </Link>
            <PageHeader
              scope={isSubOrganization ? "namespace" : "org"}
              title={
                membership.user.firstName || membership.user.lastName
                  ? `${membership.user.firstName} ${membership.user.lastName ?? ""}`.trim()
                  : (membership.user.username ??
                    membership.user.email ??
                    membership.inviteEmail ??
                    "未知用户")
              }
              description={`配置并管理${isSubOrganization ? " sub-" : " "}组织用户成员资格`}
            >
              {userId !== membership.user.id && (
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
                        if (!(await copyToClipboardOrNotify(membership.user.id))) return;
                        createNotification({
                          text: "用户 ID 已复制到剪贴板",
                          type: "info"
                        });
                      }}
                    >
                      复制用户 ID
                    </DropdownMenuItem>
                    <OrgPermissionCan
                      I={OrgPermissionMemberActions.Edit}
                      a={OrgPermissionSubjects.Member}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          isDisabled={!isAllowed}
                          onClick={() =>
                            handlePopUpOpen("orgMembership", {
                              membershipId: membership.id,
                              role: membership.role,
                              roleId: membership.roleId,
                              metadata: membership.metadata
                            })
                          }
                        >
                          编辑用户
                        </DropdownMenuItem>
                      )}
                    </OrgPermissionCan>
                    <OrgPermissionCan
                      I={OrgPermissionMemberActions.Edit}
                      a={OrgPermissionSubjects.Member}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          isDisabled={!isAllowed}
                          onClick={async () => {
                            if (!membership.isActive) {
                              // activate user
                              await updateOrgMembership({
                                organizationId: orgId,
                                membershipId,
                                isActive: true
                              });

                              return;
                            }

                            // deactivate user
                            handlePopUpOpen("deactivateMember", {
                              orgMembershipId: membershipId,
                              username: membership.user.username
                            });
                          }}
                        >
                          {`${membership.isActive ? "Deactivate" : "Activate"} 用户`}
                        </DropdownMenuItem>
                      )}
                    </OrgPermissionCan>
                    <OrgPermissionCan
                      I={OrgPermissionMemberActions.Delete}
                      a={OrgPermissionSubjects.Member}
                    >
                      {(isAllowed) => (
                        <DropdownMenuItem
                          variant="danger"
                          isDisabled={!isAllowed}
                          onClick={() => {
                            handlePopUpOpen("removeMember", {
                              orgMembershipId: membershipId,
                              username: membership.user.username
                            });
                          }}
                        >
                          移除用户
                        </DropdownMenuItem>
                      )}
                    </OrgPermissionCan>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </PageHeader>
            <div className="flex flex-col gap-5 @4xl:flex-row">
              <UserDetailsSection membershipId={membershipId} handlePopUpOpen={handlePopUpOpen} />
              <div className="flex min-w-0 flex-1 flex-col gap-y-5">
                <UserProjectsSection membershipId={membershipId} />
                <UserGroupsSection orgMembership={membership} />
                <UserAuditLogsSection orgMembership={membership} />
              </div>
            </div>
          </>
        )}
        <ConfirmationAlertDialog
          isOpen={popUp.removeMember.isOpen}
          title={`确定要移除用户名为 ${(popUp?.removeMember?.data as { username: string })?.username || ""} 的成员吗？`}
          description="此操作不可逆。"
          onOpenChange={(isOpen) => handlePopUpToggle("removeMember", isOpen)}
          confirmKey="confirm"
          onConfirm={() =>
            onRemoveMemberSubmit(
              (popUp?.removeMember?.data as { orgMembershipId: string })?.orgMembershipId
            )
          }
        />
        <ConfirmationAlertDialog
          isOpen={popUp.deactivateMember.isOpen}
          title={`确定要停用用户名为 ${(popUp?.deactivateMember?.data as { username: string })?.username || ""} 的成员吗？`}
          description="此操作不可逆。"
          onOpenChange={(isOpen) => handlePopUpToggle("deactivateMember", isOpen)}
          confirmKey="confirm"
          onConfirm={() =>
            onDeactivateMemberSubmit(
              (popUp?.deactivateMember?.data as { orgMembershipId: string })?.orgMembershipId
            )
          }
          confirmLabel="Deactivate"
        />

        <UpgradeGate
          paywallKey="organization.user-details-by-id"
          isOpen={popUp.upgradePlan.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
          intent={{
            ...CustomRolesUpgradeIntent,
            isEnterpriseFeature: Boolean(popUp.upgradePlan?.data?.isEnterpriseFeature)
          }}
        />
        <UserOrgMembershipModal
          popUp={popUp}
          handlePopUpOpen={handlePopUpOpen}
          handlePopUpToggle={handlePopUpToggle}
        />
      </div>
    );
  },
  {
    action: OrgPermissionMemberActions.Read,
    subject: OrgPermissionSubjects.Member,
    accessRestrictedMode: "dialog"
  }
);

export const UserDetailsByIDPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("page-titles.user")} />
      <link rel="icon" href="/infisical.ico" />
      <Page />
    </>
  );
};

import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  OrgIcon
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import {
  OrgPermissionActions,
  OrgPermissionIdentityActions,
  OrgPermissionSubjects,
  useOrganization
} from "@app/context";
import { useDeleteOrgIdentity, useGetOrgIdentityMembershipById } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";
import { OrgAccessControlTabSections } from "@app/types/org";

import { IdentityAuthMethodModal } from "../AccessManagementPage/components/OrgIdentityTab/components/IdentitySection/IdentityAuthMethodModal";
import { OrgIdentityModal } from "../AccessManagementPage/components/OrgIdentityTab/components/IdentitySection/OrgIdentityModal";
import {
  IdentityAlertAction,
  IdentityAuthenticationSection,
  IdentityDetailsSection,
  IdentityProjectsSection
} from "./components";

const Page = () => {
  const navigate = useNavigate();
  const params = useParams({
    from: ROUTE_PATHS.Organization.IdentityDetailsByIDPage.id
  });
  const identityId = params.identityId as string;
  const { currentOrg, isSubOrganization } = useOrganization();
  const orgId = currentOrg?.id || "";
  const { data } = useGetOrgIdentityMembershipById(identityId);
  const { mutateAsync: deleteIdentity } = useDeleteOrgIdentity();
  const isAuthHidden = orgId !== data?.identity?.orgId;

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "identity",
    "deleteIdentity",
    "identityAuthMethod",
    "upgradePlan",
    "viewAuthMethod"
  ] as const);

  const onDeleteIdentitySubmit = async (id: string) => {
    await deleteIdentity({
      identityId: id,
      orgId
    });

    createNotification({
      text: "成功删除机器身份",
      type: "success"
    });

    handlePopUpClose("deleteIdentity");
    navigate({
      to: "/organizations/$orgId/access-management" as const,
      params: { orgId },
      search: {
        selectedTab: OrgAccessControlTabSections.Identities
      }
    });
  };

  const isScopeIdentity = data?.identity.orgId === currentOrg.id;

  return (
    <div className="@container mx-auto flex max-w-8xl flex-col">
      {data && (
        <>
          <Link
            to="/organizations/$orgId/access-management"
            params={{ orgId }}
            search={{
              selectedTab: OrgAccessControlTabSections.Identities
            }}
            className="mb-4 flex w-fit items-center gap-x-1 text-sm text-muted transition duration-100 hover:text-muted/80"
          >
            <ChevronLeftIcon size={16} />
            {isSubOrganization ? "子" : ""}组织机器身份
          </Link>
          <PageHeader
            scope={isSubOrganization ? "namespace" : "org"}
            description={`配置并管理${isScopeIdentity ? " machine identity and " : " "}${isSubOrganization ? "sub-" : ""}组织访问控制`}
            title={data.identity.name}
          >
            {isScopeIdentity && !data.identity.projectId && (
              <IdentityAlertAction identityId={identityId} />
            )}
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
                    if (!(await copyToClipboardOrNotify(data.identity.id))) return;
                    createNotification({
                      text: "机器身份 ID 已复制到剪贴板",
                      type: "info"
                    });
                  }}
                >
                  复制机器身份 ID
                </DropdownMenuItem>
                <OrgPermissionCan
                  I={OrgPermissionActions.Delete}
                  a={OrgPermissionSubjects.Identity}
                >
                  {(isAllowed) => (
                    <DropdownMenuItem
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() =>
                        handlePopUpOpen("deleteIdentity", {
                          identityId: data.identity.id,
                          name: data.identity.name
                        })
                      }
                    >
                      {isScopeIdentity ? "删除机器身份" : "从子组织中移除"}
                    </DropdownMenuItem>
                  )}
                </OrgPermissionCan>
              </DropdownMenuContent>
            </DropdownMenu>
          </PageHeader>
          <div className="flex flex-col gap-5 @4xl:flex-row">
            <IdentityDetailsSection
              isCurrentOrgIdentity={data.identity.orgId === currentOrg.id}
              identityId={identityId}
              handlePopUpOpen={handlePopUpOpen}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-y-5">
              {isAuthHidden ? (
                <Card>
                  <CardHeader>
                    <CardTitle>认证</CardTitle>
                    <CardDescription>配置认证方式</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Alert variant="org">
                      <OrgIcon />
                      <AlertTitle>由组织托管的机器身份</AlertTitle>
                      <AlertDescription>
                        <p>
                          此机器身份的身份验证方式由您的{" "}
                          组织
                          <OrgPermissionCan
                            I={OrgPermissionIdentityActions.Read}
                            an={OrgPermissionSubjects.Identity}
                          >
                            {(isAllowed) =>
                              isAllowed ? (
                                <>
                                  <span>
                                    <br /> 如需更改，{" "}
                                  </span>
                                  <Link
                                    to="/organizations/$orgId/identities/$identityId"
                                    className="inline-block cursor-pointer text-foreground underline underline-offset-2"
                                    params={{
                                      identityId,
                                      orgId: data.identity.orgId
                                    }}
                                  >
                                    前往组织访问控制
                                  </Link>
                                </>
                              ) : null
                            }
                          </OrgPermissionCan>
                          .
                        </p>
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                </Card>
              ) : (
                <IdentityAuthenticationSection
                  identityId={identityId}
                  handlePopUpOpen={handlePopUpOpen}
                />
              )}
              <IdentityProjectsSection identityId={identityId} />
            </div>
          </div>
        </>
      )}
      <Dialog
        open={popUp?.identity?.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("identity", isOpen)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {`${popUp?.identity?.data ? "Update" : "Create"} 机器身份`}
            </DialogTitle>
            <DialogDescription>
              {popUp?.identity?.data
                ? "更新身份的名称、角色和元数据。"
                : "在组织中创建新的机器身份。"}
            </DialogDescription>
          </DialogHeader>
          <OrgIdentityModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
        </DialogContent>
      </Dialog>
      <IdentityAuthMethodModal
        popUp={popUp}
        handlePopUpOpen={handlePopUpOpen}
        handlePopUpToggle={handlePopUpToggle}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteIdentity.isOpen}
        title={`确定要删除 ${(popUp?.deleteIdentity?.data as { name: string })?.name || ""} 吗？`}
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteIdentity", isOpen)}
        confirmKey="confirm"
        onConfirm={() =>
          onDeleteIdentitySubmit(
            (popUp?.deleteIdentity?.data as { identityId: string })?.identityId
          )
        }
      />
    </div>
  );
};

export const IdentityDetailsByIDPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("page-titles.machine-identity")} />
      <link rel="icon" href="/infisical.ico" />
      <OrgPermissionCan
        passThrough={false}
        I={OrgPermissionIdentityActions.Read}
        a={OrgPermissionSubjects.Identity}
      >
        <Page />
      </OrgPermissionCan>
    </>
  );
};

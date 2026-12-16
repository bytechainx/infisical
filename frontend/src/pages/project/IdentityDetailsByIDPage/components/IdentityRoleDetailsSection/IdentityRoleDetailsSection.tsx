import { useMemo } from "react";
import { subject } from "@casl/ability";
import { format, formatDistance } from "date-fns";
import { ClockAlertIcon, ClockIcon, EllipsisIcon, PencilIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  PageLoader,
  RowLink,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission
} from "@app/context";
import { getInstancePinningLink, getProjectBaseURL } from "@app/helpers/project";
import { formatProjectRoleName } from "@app/helpers/roles";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useUpdateProjectIdentityMembership } from "@app/hooks/api";
import { IdentityProjectMembershipV1 } from "@app/hooks/api/identities/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { TProjectRole } from "@app/hooks/api/roles/types";
import {
  canModifyByGrantConditions,
  getIdentityAssignRoleConditions
} from "@app/lib/fn/permission";

import { IdentityActionConfirmationDialog } from "../IdentityActionConfirmationDialog";
import { TIdentityRole } from "./identityRoleAssignment";
import { IdentityRoleModify } from "./IdentityRoleModify";
import { IdentitySingleRoleModify } from "./IdentitySingleRoleModify";

type Props = {
  identityMembershipDetails: IdentityProjectMembershipV1;
  isMembershipDetailsLoading?: boolean;
};

export const IdentityRoleDetailsSection = ({
  identityMembershipDetails,
  isMembershipDetailsLoading
}: Props) => {
  const scopeVariant = useScopeVariant();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "deleteRole",
    "modifyRole",
    "modifySingleRole"
  ] as const);
  const { mutateAsync: updateIdentityProjectMembership } = useUpdateProjectIdentityMembership();

  const assignRoleConditions = useMemo(
    () => getIdentityAssignRoleConditions(permission),
    [permission]
  );

  const canModifyIdentityRoles = useMemo(() => {
    const targetIdentityId = identityMembershipDetails?.identity?.id;
    if (!targetIdentityId) return false;

    return canModifyByGrantConditions({
      targetValue: targetIdentityId,
      allowed: assignRoleConditions?.identityIds,
      forbidden: assignRoleConditions?.forbiddenIdentityIds
    });
  }, [assignRoleConditions, identityMembershipDetails?.identity?.id]);

  const handleRoleDelete = async () => {
    const { id } = popUp.deleteRole.data as TProjectRole;
    const updatedRoles = identityMembershipDetails?.roles?.filter((el) => el.id !== id);
    await updateIdentityProjectMembership({
      projectId: currentProject?.id || "",
      projectType: currentProject?.type,
      identityId: identityMembershipDetails.identity.id,
      roles: updatedRoles.map(
        ({
          role,
          customRoleSlug,
          isTemporary,
          temporaryMode,
          temporaryRange,
          temporaryAccessStartTime,
          temporaryAccessEndTime
        }) => ({
          role: role === "custom" ? customRoleSlug : role,
          ...(isTemporary
            ? {
                isTemporary,
                temporaryMode,
                temporaryRange,
                temporaryAccessStartTime,
                temporaryAccessEndTime
              }
            : {
                isTemporary
              })
        })
      )
    });
    createNotification({ type: "success", text: "成功移除角色" });
    handlePopUpClose("deleteRole");
  };

  const hasRoles = Boolean(identityMembershipDetails?.roles.length);
  const isCertManager = currentProject?.type === ProjectType.CertificateManager;
  const isPam = currentProject?.type === ProjectType.PAM;
  // Products where the underlying project is an internal detail the user never sees
  const isSecretScanning = currentProject?.type === ProjectType.SecretScanning;
  const isStandaloneProduct = isCertManager || isPam || isSecretScanning;
  // PAM has a single built-in product role edited from its own Access Control page; the generic
  // multi-role editor (custom roles, temporary access) doesn't apply, so the card is read-only here.
  const isRoleEditable = !isPam;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{isStandaloneProduct ? "角色" : "项目角色"}</CardTitle>
          <CardDescription>管理分配给此机器身份的角色</CardDescription>
          {hasRoles && isRoleEditable && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Edit}
                a={subject(ProjectPermissionSub.Identity, {
                  identityId: identityMembershipDetails.identity.id
                })}
              >
                {(isAllowed) => {
                  const isEditDisabled = !isAllowed || !canModifyIdentityRoles;
                  const button = (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        handlePopUpOpen("modifyRole");
                      }}
                      isDisabled={isEditDisabled}
                    >
                      <PencilIcon />
                      编辑角色
                    </Button>
                  );
                  return isEditDisabled ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-block">{button}</span>
                      </TooltipTrigger>
                      <TooltipContent>
                        您无权编辑此身份的角色
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    button
                  );
                }}
              </ProjectPermissionCan>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {
            /* eslint-disable-next-line no-nested-ternary */
            isMembershipDetailsLoading ? (
              <div className="h-40">
                <PageLoader lottieClassName="w-16" />
              </div>
            ) : hasRoles ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/2">角色</TableHead>
                    <TableHead className="w-1/2">时长</TableHead>
                    <TableHead className="w-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {identityMembershipDetails?.roles?.map((roleDetails) => {
                    const roleSlug =
                      roleDetails.role === "custom" ? roleDetails.customRoleSlug : roleDetails.role;
                    const isTemporary = roleDetails?.isTemporary;
                    const isExpired =
                      roleDetails.isTemporary &&
                      new Date() > new Date(roleDetails.temporaryAccessEndTime || "");

                    let text = "Permanent";
                    let toolTipText = "Non-Expiring Access";
                    if (roleDetails.isTemporary) {
                      if (isExpired) {
                        text = "Access Expired";
                        toolTipText = "Timed Access Expired";
                      } else {
                        text = formatDistance(
                          new Date(roleDetails.temporaryAccessEndTime || ""),
                          new Date()
                        );
                        toolTipText = `Until ${format(
                          new Date(roleDetails.temporaryAccessEndTime || ""),
                          "yyyy-MM-dd hh:mm:ss aaa"
                        )}`;
                      }
                    }

                    const roleLink =
                      getInstancePinningLink(currentOrg.id, currentProject, `roles/${roleSlug}`) ??
                      ({
                        to: `${getProjectBaseURL(currentProject.type)}/roles/$roleSlug`,
                        params: {
                          orgId: currentOrg.id,
                          projectId: currentProject.id,
                          roleSlug
                        }
                      } as const);

                    return (
                      <TableRow
                        key={`user-project-identity-${roleDetails?.id}`}
                        linked={!isStandaloneProduct}
                      >
                        <TableCell className="max-w-0 truncate">
                          <RowLink {...roleLink} disabled={isStandaloneProduct}>
                            {roleDetails.role === "custom"
                              ? roleDetails.customRoleName
                              : formatProjectRoleName(roleDetails.role)}
                          </RowLink>
                        </TableCell>
                        <TableCell>
                          {isTemporary ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge
                                  className="capitalize"
                                  variant={isExpired ? "danger" : "warning"}
                                  data-row-interactive
                                >
                                  {isExpired ? <ClockAlertIcon /> : <ClockIcon />}
                                  {text}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>{toolTipText}</TooltipContent>
                            </Tooltip>
                          ) : (
                            text
                          )}
                        </TableCell>
                        <TableCell>
                          {isRoleEditable && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton
                                  aria-label={`打开 ${roleDetails.role === "custom"
                                      ? roleDetails.customRoleName
                                      : formatProjectRoleName(roleDetails.role)} 角色的操作菜单`}
                                  size="xs"
                                  variant="ghost"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <EllipsisIcon />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Edit}
                                  a={subject(ProjectPermissionSub.Identity, {
                                    identityId: identityMembershipDetails.identity.id
                                  })}
                                >
                                  {(isAllowed) => (
                                    <>
                                      <DropdownMenuItem
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          handlePopUpOpen("modifySingleRole", roleDetails);
                                        }}
                                        isDisabled={!isAllowed || !canModifyIdentityRoles}
                                      >
                                        修改角色
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          handlePopUpOpen("deleteRole", {
                                            id: roleDetails?.id,
                                            slug: roleDetails?.customRoleName || roleDetails?.role
                                          });
                                        }}
                                        isDisabled={!isAllowed || !canModifyIdentityRoles}
                                        variant="danger"
                                      >
                                        移除角色
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </ProjectPermissionCan>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>此机器身份没有任何角色</EmptyTitle>
                  <EmptyDescription>为此机器身份分配一个或多个角色</EmptyDescription>
                </EmptyHeader>
                {isRoleEditable && (
                  <EmptyContent>
                    <ProjectPermissionCan
                      I={ProjectPermissionActions.Edit}
                      a={subject(ProjectPermissionSub.Identity, {
                        identityId: identityMembershipDetails.identity.id
                      })}
                    >
                      {(isAllowed) => {
                        const isEditDisabled = !isAllowed || !canModifyIdentityRoles;
                        const button = (
                          <Button
                            variant={scopeVariant}
                            size="xs"
                            onClick={() => {
                              handlePopUpOpen("modifyRole");
                            }}
                            isDisabled={isEditDisabled}
                          >
                            <PencilIcon />
                            编辑角色
                          </Button>
                        );
                        return isEditDisabled ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-block">{button}</span>
                            </TooltipTrigger>
                            <TooltipContent>
                              您无权编辑此身份的角色
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          button
                        );
                      }}
                    </ProjectPermissionCan>
                  </EmptyContent>
                )}
              </Empty>
            )
          }
        </CardContent>
      </Card>
      <IdentityActionConfirmationDialog
        open={popUp.deleteRole.isOpen}
        confirmationText="remove"
        title={`确定要移除角色 ${(popUp?.deleteRole?.data as TProjectRole)?.slug || ""} 吗？`}
        description="该机器身份将失去此角色授予的权限。"
        actionLabel="移除角色"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteRole", isOpen)}
        onConfirm={handleRoleDelete}
      />
      <Dialog
        open={popUp.modifySingleRole.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("modifySingleRole", isOpen)}
      >
        <DialogContent className="overflow-visible sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>编辑角色</DialogTitle>
            <DialogDescription>
              更新此角色分配及其访问时长。
            </DialogDescription>
          </DialogHeader>
          {popUp.modifySingleRole.data && (
            <IdentitySingleRoleModify
              identityProjectMembership={identityMembershipDetails}
              role={popUp.modifySingleRole.data as TIdentityRole}
              onSuccess={() => handlePopUpClose("modifySingleRole")}
            />
          )}
        </DialogContent>
      </Dialog>
      <Sheet
        open={popUp.modifyRole.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("modifyRole", isOpen)}
      >
        <SheetContent className="sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>角色</SheetTitle>
            <SheetDescription>
              {isStandaloneProduct
                ? "选择一个或多个预定义角色以配置访问权限。"
                : "选择一个或多个预定义角色或自定义角色以配置项目权限。"}
            </SheetDescription>
          </SheetHeader>
          <IdentityRoleModify
            identityProjectMembership={identityMembershipDetails}
            onClose={() => handlePopUpClose("modifyRole")}
          />
        </SheetContent>
      </Sheet>
    </>
  );
};

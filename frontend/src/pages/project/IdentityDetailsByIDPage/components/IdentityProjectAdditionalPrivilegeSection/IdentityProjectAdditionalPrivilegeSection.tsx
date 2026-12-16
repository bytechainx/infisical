import { useMemo, useRef } from "react";
import { subject } from "@casl/ability";
import { format, formatDistance } from "date-fns";
import { ClockAlertIcon, ClockIcon, EllipsisIcon, PlusIcon } from "lucide-react";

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
  DocumentationLinkBadge,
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
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission
} from "@app/context";
import { getProjectLabel } from "@app/helpers/project";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useDeleteIdentityProjectAdditionalPrivilege } from "@app/hooks/api";
import { IdentityProjectMembershipV1 } from "@app/hooks/api/identities/types";
import { useListIdentityProjectPrivileges } from "@app/hooks/api/identityProjectAdditionalPrivilege/queries";
import {
  canModifyByGrantConditions,
  getIdentityAssignPrivilegesConditions
} from "@app/lib/fn/permission";

import { IdentityActionConfirmationDialog } from "../IdentityActionConfirmationDialog";
import { IdentityProjectAdditionalPrivilegeModifySection } from "./IdentityProjectAdditionalPrivilegeModifySection";

type Props = {
  identityMembershipDetails: IdentityProjectMembershipV1;
};

export const IdentityProjectAdditionalPrivilegeSection = ({ identityMembershipDetails }: Props) => {
  const scopeVariant = useScopeVariant();
  const sheetContainerRef = useRef<HTMLDivElement>(null);
  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "deletePrivilege",
    "modifyPrivilege"
  ] as const);
  const { permission } = useProjectPermission();
  const identityId = identityMembershipDetails?.identity?.id;
  const { projectId, currentProject } = useProject();
  const projectLabel = getProjectLabel(currentProject?.type);

  const { mutateAsync: deletePrivilege } = useDeleteIdentityProjectAdditionalPrivilege();

  const { data: identityProjectPrivileges, isPending } = useListIdentityProjectPrivileges({
    identityId: identityMembershipDetails?.identity?.id,
    projectId
  });

  const assignPrivilegesConditions = useMemo(
    () => getIdentityAssignPrivilegesConditions(permission),
    [permission]
  );

  const canModifyIdentityPrivileges = useMemo(() => {
    const targetIdentityId = identityMembershipDetails?.identity?.id;
    if (!targetIdentityId) return false;

    return canModifyByGrantConditions({
      targetValue: targetIdentityId,
      allowed: assignPrivilegesConditions?.identityIds,
      forbidden: assignPrivilegesConditions?.forbiddenIdentityIds
    });
  }, [assignPrivilegesConditions, identityMembershipDetails?.identity?.id]);

  const handlePrivilegeDelete = async () => {
    const { id } = popUp.deletePrivilege.data as { id: string };
    await deletePrivilege({
      privilegeId: id,
      projectId,
      identityId
    });
    createNotification({ type: "success", text: "成功移除权限" });
    handlePopUpClose("deletePrivilege");
  };

  const hasAdditionalPrivileges = Boolean(identityProjectPrivileges?.length);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {`${projectLabel} 额外权限`}
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/access-controls/additional-privileges#api" />
          </CardTitle>
          <CardDescription>为此机器身份分配独立策略</CardDescription>
          {hasAdditionalPrivileges && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Edit}
                a={subject(ProjectPermissionSub.Identity, {
                  identityId
                })}
              >
                {(isAllowed) => {
                  const isEditDisabled = !isAllowed || !canModifyIdentityPrivileges;
                  const button = (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        handlePopUpOpen("modifyPrivilege");
                      }}
                      isDisabled={isEditDisabled}
                    >
                      <PlusIcon />
                      添加额外权限
                    </Button>
                  );
                  return isEditDisabled ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-block">{button}</span>
                      </TooltipTrigger>
                      <TooltipContent>
                        您无权编辑此身份的权限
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
          {/* eslint-disable-next-line no-nested-ternary */}
          {isPending ? (
            <div className="h-40">
              <PageLoader lottieClassName="w-16" />
            </div>
          ) : identityProjectPrivileges?.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/2">名称</TableHead>
                  <TableHead className="w-1/2">时长</TableHead>
                  <TableHead className="w-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {!isPending &&
                  identityProjectPrivileges?.map((privilegeDetails) => {
                    const isTemporary = privilegeDetails?.isTemporary;
                    const isExpired =
                      privilegeDetails.isTemporary &&
                      new Date() > new Date(privilegeDetails.temporaryAccessEndTime || "");

                    let text = "Permanent";
                    let toolTipText = "Non-Expiring Access";
                    if (privilegeDetails.isTemporary) {
                      if (isExpired) {
                        text = "Access Expired";
                        toolTipText = "Timed Access Expired";
                      } else {
                        text = formatDistance(
                          new Date(privilegeDetails.temporaryAccessEndTime || ""),
                          new Date()
                        );
                        toolTipText = `Until ${format(
                          new Date(privilegeDetails.temporaryAccessEndTime || ""),
                          "yyyy-MM-dd hh:mm:ss aaa"
                        )}`;
                      }
                    }

                    return (
                      <TableRow key={`user-project-privilege-${privilegeDetails?.id}`}>
                        <TableCell className="max-w-0 truncate">{privilegeDetails.slug}</TableCell>
                        <TableCell>
                          {isTemporary ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge
                                  className="capitalize"
                                  variant={isExpired ? "danger" : "warning"}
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
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton
                                aria-label={`打开 ${privilegeDetails.slug || "additional privilege"} 的操作`}
                                size="xs"
                                variant="ghost"
                              >
                                <EllipsisIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <ProjectPermissionCan
                                I={ProjectPermissionActions.Edit}
                                a={subject(ProjectPermissionSub.Identity, {
                                  identityId
                                })}
                                renderTooltip
                                allowedLabel="Remove Role"
                              >
                                {(isAllowed) => (
                                  <DropdownMenuItem
                                    isDisabled={!isAllowed || !canModifyIdentityPrivileges}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handlePopUpOpen("modifyPrivilege", privilegeDetails);
                                    }}
                                  >
                                    编辑额外权限
                                  </DropdownMenuItem>
                                )}
                              </ProjectPermissionCan>
                              <ProjectPermissionCan
                                I={ProjectPermissionActions.Edit}
                                a={subject(ProjectPermissionSub.Identity, {
                                  identityId
                                })}
                                renderTooltip
                                allowedLabel="Remove Role"
                              >
                                {(isAllowed) => (
                                  <DropdownMenuItem
                                    isDisabled={!isAllowed || !canModifyIdentityPrivileges}
                                    variant="danger"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handlePopUpOpen("deletePrivilege", {
                                        id: privilegeDetails?.id,
                                        slug: privilegeDetails?.slug
                                      });
                                    }}
                                  >
                                    移除额外特权
                                  </DropdownMenuItem>
                                )}
                              </ProjectPermissionCan>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>此机器身份没有额外权限</EmptyTitle>
                <EmptyDescription>
                  添加额外权限以授予一次性访问策略
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <ProjectPermissionCan
                  I={ProjectPermissionActions.Edit}
                  a={subject(ProjectPermissionSub.Identity, {
                    identityId
                  })}
                >
                  {(isAllowed) => {
                    const isEditDisabled = !isAllowed || !canModifyIdentityPrivileges;
                    const button = (
                      <Button
                        variant={scopeVariant}
                        size="xs"
                        onClick={() => {
                          handlePopUpOpen("modifyPrivilege");
                        }}
                        isDisabled={isEditDisabled}
                      >
                        <PlusIcon />
                        添加额外权限
                      </Button>
                    );
                    return isEditDisabled ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-block">{button}</span>
                        </TooltipTrigger>
                        <TooltipContent>
                          您无权编辑此身份的权限
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      button
                    );
                  }}
                </ProjectPermissionCan>
              </EmptyContent>
            </Empty>
          )}
        </CardContent>
      </Card>
      <Sheet
        open={popUp.modifyPrivilege.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("modifyPrivilege", isOpen)}
      >
        <SheetContent ref={sheetContainerRef} className="flex h-full flex-col gap-y-0 sm:max-w-6xl">
          <SheetHeader className="border-b">
            <SheetTitle>额外权限</SheetTitle>
            <SheetDescription>
              当权限发生冲突时，额外权限优先于角色权限
            </SheetDescription>
          </SheetHeader>
          <IdentityProjectAdditionalPrivilegeModifySection
            onGoBack={() => handlePopUpClose("modifyPrivilege")}
            identityId={identityId}
            privilegeId={(popUp?.modifyPrivilege?.data as { id: string })?.id}
            isDisabled={
              permission.cannot(
                ProjectPermissionIdentityActions.Edit,
                subject(ProjectPermissionSub.Identity, {
                  identityId
                })
              ) || !canModifyIdentityPrivileges
            }
            menuPortalContainerRef={sheetContainerRef}
          />
        </SheetContent>
      </Sheet>
      <IdentityActionConfirmationDialog
        open={popUp.deletePrivilege.isOpen}
        confirmationText="remove"
        title={`确定要移除权限 ${(popUp?.deletePrivilege?.data as { slug: string; id: string })?.slug || ""} 吗？`}
        description="该机器身份将失去此额外特权授予的权限。"
        actionLabel="移除权限"
        onOpenChange={(isOpen) => handlePopUpToggle("deletePrivilege", isOpen)}
        onConfirm={handlePrivilegeDelete}
      />
    </>
  );
};

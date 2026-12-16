import { useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format, formatDistance } from "date-fns";
import {
  CircleAlertIcon,
  ClockAlertIcon,
  ClockIcon,
  EllipsisIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldIcon
} from "lucide-react";
import picomatch from "picomatch";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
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
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useUser
} from "@app/context";
import { getProjectLabel } from "@app/helpers/project";
import { usePopUp, useScopeVariant } from "@app/hooks";
import {
  useDeleteProjectUserAdditionalPrivilege,
  useListProjectUserPrivileges,
  useRevokeAccessRequest
} from "@app/hooks/api";
import { projectUserPrivilegeKeys } from "@app/hooks/api/projectUserAdditionalPrivilege/queries";
import { TWorkspaceUser } from "@app/hooks/api/types";
import {
  canModifyByGrantConditions,
  getMemberAssignPrivilegesConditions
} from "@app/lib/fn/permission";

import { MembershipProjectAdditionalPrivilegeModifySection } from "./MembershipProjectAdditionalPrivilegeModifySection";

type Props = {
  membershipDetails: TWorkspaceUser;
};

export const MemberProjectAdditionalPrivilegeSection = ({ membershipDetails }: Props) => {
  const scopeVariant = useScopeVariant();
  const sheetContainerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { user } = useUser();
  const userId = user?.id;
  const { currentProject } = useProject();
  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "deletePrivilege",
    "modifyPrivilege",
    "revokeAccess"
  ] as const);
  const { permission } = useProjectPermission();
  const deletePrivilegeMutation = useDeleteProjectUserAdditionalPrivilege();
  const revokeAccessMutation = useRevokeAccessRequest();

  const {
    data: userProjectPrivileges,
    isPending,
    isError,
    refetch: refetchPrivileges
  } = useListProjectUserPrivileges(membershipDetails?.id);

  const isOwnProjectMembershipDetails = userId === membershipDetails?.user?.id;

  const assignPrivilegesConditions = useMemo(
    () => getMemberAssignPrivilegesConditions(permission),
    [permission]
  );

  const canModifyMemberPrivileges = useMemo(() => {
    const targetEmail = membershipDetails?.user?.email;
    if (!targetEmail) return false;

    return canModifyByGrantConditions({
      targetValue: targetEmail,
      allowed: assignPrivilegesConditions?.emails,
      forbidden: assignPrivilegesConditions?.forbiddenEmails,
      isMatch: (value, pattern) => picomatch.isMatch(value, pattern, { nocase: true })
    });
  }, [assignPrivilegesConditions, membershipDetails?.user?.email]);

  const handlePrivilegeDelete = async () => {
    const { id } = popUp.deletePrivilege.data as { id: string };
    await deletePrivilegeMutation.mutateAsync({
      privilegeId: id,
      projectMembershipId: membershipDetails.id
    });
    createNotification({ type: "success", text: "成功移除权限" });
    handlePopUpClose("deletePrivilege");
  };

  const handleRevokeAccess = async () => {
    const { accessApprovalRequestId } = popUp.revokeAccess.data as {
      accessApprovalRequestId: string;
    };
    await revokeAccessMutation.mutateAsync({
      requestId: accessApprovalRequestId,
      projectSlug: currentProject?.slug || ""
    });
    await queryClient.invalidateQueries({
      queryKey: projectUserPrivilegeKeys.list(membershipDetails.id)
    });
    createNotification({ type: "success", text: "访问权限吊销成功" });
    handlePopUpClose("revokeAccess");
  };

  const hasAdditionalPrivileges = Boolean(userProjectPrivileges?.length);
  const projectLabel = getProjectLabel(currentProject?.type);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {`${projectLabel} 额外权限`}
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/access-controls/additional-privileges#api" />
          </CardTitle>
          <CardDescription>为此用户分配独立策略</CardDescription>
          {!isOwnProjectMembershipDetails && hasAdditionalPrivileges && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Edit}
                a={ProjectPermissionSub.Member}
              >
                {(isAllowed) => {
                  const isEditDisabled = !isAllowed || !canModifyMemberPrivileges;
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
                        您无权编辑此用户的权限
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
          {isError && (
            <Alert variant="danger">
              <CircleAlertIcon />
              <AlertTitle>无法加载额外权限</AlertTitle>
              <AlertDescription>
                <span>重试以加载此用户的附加权限。</span>
                <Button
                  size="xs"
                  variant="danger"
                  onClick={() => refetchPrivileges().catch(() => undefined)}
                >
                  <RefreshCwIcon />
                  重试
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {!isError && isPending && (
            <div className="h-40 w-full">
              <PageLoader lottieClassName="w-16" />
            </div>
          )}
          {!isError &&
            !isPending &&
            (userProjectPrivileges?.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/2">名称</TableHead>
                    <TableHead className="w-1/2">时长</TableHead>
                    {!isOwnProjectMembershipDetails && <TableHead variant="action" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!isPending &&
                    userProjectPrivileges?.map((privilegeDetails) => {
                      const isTemporary = privilegeDetails?.isTemporary;
                      const isLinkedToAccessApproval = privilegeDetails?.isLinkedToAccessApproval;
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
                          <TableCell className="flex items-center gap-2">
                            <span className="truncate">{privilegeDetails.slug}</span>
                            {isLinkedToAccessApproval && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge className="capitalize" variant="info">
                                    <ShieldIcon />
                                    已管理
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  此权限由访问审批请求管理。
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </TableCell>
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
                          {!isOwnProjectMembershipDetails && (
                            <TableCell variant="action">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <IconButton
                                    size="xs"
                                    variant="ghost"
                                    aria-label="打开附加权限操作"
                                  >
                                    <EllipsisIcon />
                                  </IconButton>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {isLinkedToAccessApproval ? (
                                    <ProjectPermissionCan
                                      I={ProjectPermissionMemberActions.AssignAdditionalPrivileges}
                                      a={ProjectPermissionSub.Member}
                                    >
                                      {(isAllowed) => {
                                        const isApproverForPrivilege =
                                          privilegeDetails.policyApproverUserIds?.includes(
                                            userId || ""
                                          );
                                        return (
                                          <DropdownMenuItem
                                            isDisabled={
                                              !privilegeDetails.accessApprovalRequestId ||
                                              ((!isAllowed || !canModifyMemberPrivileges) &&
                                                !isApproverForPrivilege)
                                            }
                                            variant="danger"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handlePopUpOpen("revokeAccess", {
                                                accessApprovalRequestId:
                                                  privilegeDetails.accessApprovalRequestId,
                                                slug: privilegeDetails.slug
                                              });
                                            }}
                                          >
                                            撤销访问
                                          </DropdownMenuItem>
                                        );
                                      }}
                                    </ProjectPermissionCan>
                                  ) : (
                                    <>
                                      <ProjectPermissionCan
                                        I={ProjectPermissionActions.Edit}
                                        a={ProjectPermissionSub.Member}
                                      >
                                        {(isAllowed) => (
                                          <DropdownMenuItem
                                            isDisabled={!isAllowed || !canModifyMemberPrivileges}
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
                                        a={ProjectPermissionSub.Member}
                                      >
                                        {(isAllowed) => (
                                          <DropdownMenuItem
                                            isDisabled={!isAllowed || !canModifyMemberPrivileges}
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
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>此用户没有额外权限</EmptyTitle>
                  <EmptyDescription>
                    添加额外权限以授予一次性访问策略
                  </EmptyDescription>
                </EmptyHeader>
                {!isOwnProjectMembershipDetails && (
                  <EmptyContent>
                    <ProjectPermissionCan
                      I={ProjectPermissionActions.Edit}
                      a={ProjectPermissionSub.Member}
                    >
                      {(isAllowed) => {
                        const isEditDisabled = !isAllowed || !canModifyMemberPrivileges;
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
                              您无权编辑此用户的权限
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
            ))}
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
          <MembershipProjectAdditionalPrivilegeModifySection
            onGoBack={() => handlePopUpClose("modifyPrivilege")}
            projectMembershipId={membershipDetails?.id}
            privilegeId={(popUp?.modifyPrivilege?.data as { id: string })?.id}
            isDisabled={
              isOwnProjectMembershipDetails ||
              permission.cannot(ProjectPermissionMemberActions.Edit, ProjectPermissionSub.Member)
            }
            menuPortalContainerRef={sheetContainerRef}
          />
        </SheetContent>
      </Sheet>
      <ConfirmationAlertDialog
        isOpen={popUp.deletePrivilege.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("deletePrivilege", isOpen);
        }}
        title={`确定要移除额外权限“${(popUp?.deletePrivilege?.data as { slug: string; id: string })?.slug}”吗？`}
        description={
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>
              此策略将不再向此用户授予额外访问权限。
            </AlertDescription>
          </Alert>
        }
        confirmKey="remove"
        confirmLabel="Remove Privilege"
        isPending={deletePrivilegeMutation.isPending}
        onConfirm={handlePrivilegeDelete}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.revokeAccess.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("revokeAccess", isOpen);
        }}
        title={`确定要吊销“${(popUp?.revokeAccess?.data as { slug: string })?.slug}”的访问权限吗？`}
        description={
          <Alert variant="danger" appearance="borderless">
            <AlertDescription>
              这将吊销该访问审批请求并移除其关联权限。
            </AlertDescription>
          </Alert>
        }
        confirmKey="revoke"
        confirmLabel="Revoke Access"
        isPending={revokeAccessMutation.isPending}
        onConfirm={handleRevokeAccess}
      />
    </>
  );
};

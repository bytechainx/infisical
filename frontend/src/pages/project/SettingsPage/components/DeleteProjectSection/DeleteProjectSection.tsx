import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { addDays, format } from "date-fns";
import { Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription as AlertContent,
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
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Toggle,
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
import { projectTypeToUrlSlug } from "@app/helpers/project";
import { useScopeVariant, useToggle } from "@app/hooks";
import { useDeleteWorkspace, useLeaveProject, useUpdateProject } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";
import { secretScanningV2Keys } from "@app/hooks/api/secretScanningV2/queries";
import { usePopUp } from "@app/hooks/usePopUp";

const CONFIRM_KEYWORD = "confirm";

const DELETE_CONSEQUENCES: Partial<Record<ProjectType, string>> = {
  [ProjectType.AgentVault]:
    "Running agents and proxies stop working, and its session logs can no longer be viewed."
};

export const DeleteProjectSection = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "scheduleDeleteWorkspace",
    "deleteWorkspace",
    "leaveWorkspace"
  ] as const);

  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const scopeVariant = useScopeVariant();
  const { memberships } = useProjectPermission();
  const isDirectMember = Boolean(memberships?.some((membership) => !membership.actorGroupId));
  const [isDeleting, setIsDeleting] = useToggle();
  const [isLeaving, setIsLeaving] = useToggle();
  const deleteWorkspace = useDeleteWorkspace();
  const leaveProject = useLeaveProject();
  const { mutateAsync: updateProject, isPending: isUpdatingDeleteProtection } = useUpdateProject();
  const hasDeleteProtection = currentProject?.hasDeleteProtection ?? false;
  const isRestorable = currentProject?.type === ProjectType.SecretManager;

  const handleDeleteWorkspaceSubmit = async (hardDelete: boolean) => {
    setIsDeleting.on();
    try {
      if (!currentProject?.id) return;

      await deleteWorkspace.mutateAsync({
        projectID: currentProject?.id,
        hardDelete
      });

      createNotification({
        text: "成功删除项目",
        type: "success"
      });

      // Secret Scanning's list page redirects into its cached active project, which may be this one.
      queryClient.removeQueries({ queryKey: secretScanningV2Keys.all });
      navigate({
        to: "/organizations/$orgId/projects/$type",
        params: { orgId: currentOrg.id, type: projectTypeToUrlSlug(currentProject.type) }
      });
      handlePopUpClose("scheduleDeleteWorkspace");
      handlePopUpClose("deleteWorkspace");
    } finally {
      setIsDeleting.off();
    }
  };

  const handleLeaveWorkspaceSubmit = async () => {
    try {
      if (!currentProject) return;

      setIsLeaving.on();

      await leaveProject.mutateAsync({
        projectId: currentProject.id
      });

      navigate({
        to: "/organizations/$orgId/projects",
        params: { orgId: currentOrg.id }
      });
      handlePopUpClose("leaveWorkspace");
    } finally {
      setIsLeaving.off();
    }
  };

  const handleToggleDeleteProjectProtection = async (state: boolean) => {
    if (!currentProject) return;

    await updateProject({
      projectId: currentProject.id,
      hasDeleteProtection: state
    });

    createNotification({
      text: `已成功 ${state ? "enabled" : "disabled"} 删除保护`,
      type: "success"
    });
  };

  const leaveButton = (
    <Button
      size="sm"
      isPending={isLeaving}
      isDisabled={!isDirectMember}
      variant="neutral"
      onClick={() => handlePopUpOpen("leaveWorkspace")}
    >
      {`退出 ${currentProject?.name}`}
    </Button>
  );

  const renderDeleteButton = (isAllowed: boolean) => {
    const isDisabled =
      !isAllowed || isDeleting || isUpdatingDeleteProtection || hasDeleteProtection;
    const deleteButton = (
      <Button
        size="sm"
        isPending={isDeleting}
        isDisabled={isDisabled}
        variant="danger"
        onClick={() =>
          handlePopUpOpen(isRestorable ? "scheduleDeleteWorkspace" : "deleteWorkspace")
        }
      >
        <Trash2Icon />
        {`删除 ${currentProject?.name}`}
      </Button>
    );

    if (!isAllowed || (!hasDeleteProtection && !isUpdatingDeleteProtection)) return deleteButton;

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable wrapper required so the tooltip explains why the inner button is disabled */}
          <span tabIndex={0}>{deleteButton}</span>
        </TooltipTrigger>
        <TooltipContent>
          {hasDeleteProtection
            ? "删除此项目前请先禁用删除保护。"
            : "正在更新删除保护。"}
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <>
      <Card className="mb-6 gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">删除保护</CardTitle>
          <CardDescription>防止此项目被意外删除。</CardDescription>
          <CardAction className="@xs:self-center">
            <ProjectPermissionCan
              I={ProjectPermissionActions.Edit}
              a={ProjectPermissionSub.Settings}
            >
              {(isAllowed) => (
                <Toggle
                  id="hasDeleteProtection"
                  variant={scopeVariant}
                  checked={hasDeleteProtection}
                  disabled={!isAllowed || isUpdatingDeleteProtection}
                  aria-label="切换删除保护"
                  onCheckedChange={handleToggleDeleteProjectProtection}
                />
              )}
            </ProjectPermissionCan>
          </CardAction>
        </CardHeader>
        <CardFooter className="min-h-8 border-t border-neutral/15 bg-neutral/5 p-4 pl-6">
          <p className="text-sm text-muted">
            {hasDeleteProtection
              ? "删除保护已启用。删除此项目前请先将其禁用。"
              : "删除保护已禁用。拥有权限的成员可以删除此项目。"}
          </p>
        </CardFooter>
      </Card>

      <Card className="mb-6 gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">退出项目</CardTitle>
          <CardDescription>移除您对此项目及其内容的访问权限。</CardDescription>
        </CardHeader>
        <CardFooter className="min-h-8 justify-end border-t border-neutral/15 bg-neutral/5 p-4">
          {isDirectMember ? (
            leaveButton
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable wrapper required so the tooltip explains why the inner button is disabled */}
                <span tabIndex={0}>{leaveButton}</span>
              </TooltipTrigger>
              <TooltipContent>
                您通过用户组成为成员。请退出该用户组以移除访问权限。
              </TooltipContent>
            </Tooltip>
          )}
        </CardFooter>
      </Card>

      <Card className="mb-6 gap-0 overflow-hidden border-danger/25 p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">危险操作区</CardTitle>
          <CardDescription>永久删除此项目及其所有数据。</CardDescription>
        </CardHeader>
        <CardFooter className="min-h-8 justify-end border-t border-danger/15 bg-danger/5 p-4">
          <ProjectPermissionCan
            I={ProjectPermissionActions.Delete}
            a={ProjectPermissionSub.Project}
          >
            {renderDeleteButton}
          </ProjectPermissionCan>
        </CardFooter>
      </Card>

      <AlertDialog
        isPending={isDeleting}
        open={popUp.scheduleDeleteWorkspace.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("scheduleDeleteWorkspace", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>计划删除 {currentProject?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {currentProject?.name} 将立即无法访问，并于以下时间永久删除：{" "}
              <span className="font-medium text-foreground">
                {format(addDays(new Date(), 14), "MMM d, yyyy")}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="list-disc pl-4 text-sm text-label">
            <li>
              组织管理员可在 14 天内恢复该项目。密钥、环境和历史记录均会保留。
            </li>
            <li>14 天后，所有项目数据将被清除且无法恢复。</li>
          </ul>
          <AlertDialogFooter className="sm:justify-between">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                handlePopUpClose("scheduleDeleteWorkspace");
                handlePopUpOpen("deleteWorkspace");
              }}
              isDisabled={isDeleting}
            >
              立即删除
            </Button>
            <div className="flex gap-2">
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                variant={scopeVariant}
                onClick={(event) => {
                  event.preventDefault();
                  handleDeleteWorkspaceSubmit(false);
                }}
              >
                确认
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isPending={isDeleting}
        open={popUp.deleteWorkspace.isOpen}
        confirmationValue={CONFIRM_KEYWORD}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteWorkspace", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要删除此项目吗？</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <Alert variant="danger" appearance="borderless">
                <AlertContent>
                  永久删除 {currentProject?.name} 及其所有数据。此操作不可撤销。
                  {currentProject && DELETE_CONSEQUENCES[currentProject.type] && (
                    <> {DELETE_CONSEQUENCES[currentProject.type]}</>
                  )}
                </AlertContent>
              </Alert>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            inputProps={{ placeholder: `在此输入 ${CONFIRM_KEYWORD}` }}
            onConfirm={() => {
              handleDeleteWorkspaceSubmit(isRestorable);
            }}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(event) => {
                event.preventDefault();
                handleDeleteWorkspaceSubmit(isRestorable);
              }}
            >
              删除项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isPending={isLeaving}
        open={popUp.leaveWorkspace.isOpen}
        confirmationValue={CONFIRM_KEYWORD}
        onOpenChange={(isOpen) => handlePopUpToggle("leaveWorkspace", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要离开此项目吗？</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <Alert variant="warning" appearance="borderless">
                <AlertContent>
                  正在离开 {currentProject?.name} 将移除您对该项目及其内容的访问权限。
                </AlertContent>
              </Alert>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogConfirmationField
            inputProps={{ placeholder: `在此输入 ${CONFIRM_KEYWORD}` }}
            onConfirm={() => {
              handleLeaveWorkspaceSubmit();
            }}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="warning"
              onClick={(event) => {
                event.preventDefault();
                handleLeaveWorkspaceSubmit();
              }}
            >
              退出项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

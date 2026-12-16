import { BsMicrosoftTeams, BsSlack } from "react-icons/bs";
import axios from "axios";
import { Info, MoreHorizontal, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  Skeleton,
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
import { OrgPermissionActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { withPermission } from "@app/hoc";
import { usePopUp, useScopeVariant } from "@app/hooks";
import {
  fetchSlackReinstallUrl,
  useCheckMicrosoftTeamsIntegrationInstallationStatus,
  useDeleteMicrosoftTeamsIntegration,
  useDeleteSlackIntegration,
  useGetSlackIntegrationAlertCount,
  useGetWorkflowIntegrations
} from "@app/hooks/api";
import {
  WorkflowIntegrationPlatform,
  WorkflowIntegrationStatus
} from "@app/hooks/api/workflowIntegrations/types";

import { AddWorkflowIntegrationForm } from "./AddWorkflowIntegrationForm";
import { IntegrationFormDetails } from "./IntegrationFormDetails";

const renderStatus = (status: WorkflowIntegrationStatus) => {
  if (status === WorkflowIntegrationStatus.Installed) {
    return <Badge variant="success">已安装</Badge>;
  }

  if (status === WorkflowIntegrationStatus.Pending) {
    return <Badge variant="warning">待处理</Badge>;
  }

  return <Badge variant="danger">失败</Badge>;
};

export const OrgWorkflowIntegrationTab = withPermission(
  () => {
    const scopeVariant = useScopeVariant();
    const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
      "addWorkflowIntegration",
      "integrationDetails",
      "removeIntegration"
    ] as const);

    const { currentOrg } = useOrganization();
    const { data: workflowIntegrations, isPending: isWorkflowIntegrationsLoading } =
      useGetWorkflowIntegrations(currentOrg?.id);

    const { mutateAsync: deleteSlackIntegration, isPending: isDeletingSlackIntegration } =
      useDeleteSlackIntegration();
    const {
      mutateAsync: deleteMicrosoftTeamsIntegration,
      isPending: isDeletingMicrosoftTeamsIntegration
    } = useDeleteMicrosoftTeamsIntegration();
    const { mutateAsync: checkMicrosoftTeamsInstallationStatus } =
      useCheckMicrosoftTeamsIntegrationInstallationStatus();

    const isDeletingIntegration = isDeletingSlackIntegration || isDeletingMicrosoftTeamsIntegration;

    const removeIntegrationData = popUp.removeIntegration.data as
      | { id: string; slug: string; platform: WorkflowIntegrationPlatform }
      | undefined;

    const {
      data: slackAlertCount = 0,
      isLoading: isLoadingSlackAlertCount,
      isError: isSlackAlertCountError
    } = useGetSlackIntegrationAlertCount(
      popUp.removeIntegration.isOpen &&
        removeIntegrationData?.platform === WorkflowIntegrationPlatform.SLACK
        ? removeIntegrationData.id
        : undefined
    );

    let slackAlertWarning = "";
    if (isSlackAlertCountError) {
      slackAlertWarning =
        " Infisical could not check which alerts post through it. Any that do will fail to send until they are edited to use another Slack integration.";
    } else if (slackAlertCount > 0) {
      slackAlertWarning = ` ${slackAlertCount} alert${slackAlertCount === 1 ? " posts" : "s post"} through it and will fail to send until ${slackAlertCount === 1 ? "it is" : "they are"} edited to use another Slack integration.`;
    }

    const handleRemoveIntegration = async () => {
      if (!currentOrg || !removeIntegrationData) {
        return;
      }

      const { platform, id, slug } = removeIntegrationData;
      if (platform === WorkflowIntegrationPlatform.SLACK) {
        await deleteSlackIntegration({
          id,
          orgId: currentOrg?.id
        });
      }

      if (platform === WorkflowIntegrationPlatform.MICROSOFT_TEAMS) {
        await deleteMicrosoftTeamsIntegration({
          id,
          orgId: currentOrg?.id
        });
      }

      handlePopUpClose("removeIntegration");
      createNotification({
        text: `已删除集成“${slug}”`,
        type: "success"
      });
    };

    const triggerSlackReinstall = async (id: string) => {
      try {
        const slackReinstallUrl = await fetchSlackReinstallUrl({
          id
        });

        if (slackReinstallUrl) {
          window.location.href = slackReinstallUrl;
        }
      } catch (err) {
        if (axios.isAxiosError(err)) {
          createNotification({
            text: (err.response?.data as { message: string })?.message,
            type: "error"
          });
        }
      }
    };

    const triggerMicrosoftTeamsInstallationStatusCheck = async (id: string) => {
      await checkMicrosoftTeamsInstallationStatus({
        workflowIntegrationId: id,
        orgId: currentOrg?.id
      });

      createNotification({
        text: "Microsoft Teams 机器人已成功安装到您的 Microsoft Teams 租户中",
        type: "success"
      });
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle>工作流集成</CardTitle>
          <CardDescription>
            将 Infisical 连接到其他平台以实现通知和工作流集成。
          </CardDescription>
          <CardAction>
            <OrgPermissionCan I={OrgPermissionActions.Create} an={OrgPermissionSubjects.Settings}>
              {(isAllowed) => (
                <Button
                  variant={scopeVariant}
                  size="sm"
                  onClick={() => {
                    handlePopUpOpen("addWorkflowIntegration");
                  }}
                  isDisabled={!isAllowed}
                >
                  <Plus />
                  添加集成
                </Button>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!isWorkflowIntegrationsLoading && workflowIntegrations?.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>未连接任何工作流集成</EmptyTitle>
                <EmptyDescription>
                  连接 Slack 或 Microsoft Teams 以启用通知和审批工作流。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/3">提供商</TableHead>
                  <TableHead>别名</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="w-px text-right" aria-label="操作" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isWorkflowIntegrationsLoading &&
                  Array.from({ length: 2 }).map((_, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`workflow-integration-skeleton-${idx}`}>
                      <TableCell colSpan={4}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!isWorkflowIntegrationsLoading &&
                  workflowIntegrations?.map((workflowIntegration) => (
                    <TableRow key={workflowIntegration.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {workflowIntegration.integration === WorkflowIntegrationPlatform.SLACK ? (
                            <BsSlack />
                          ) : (
                            <BsMicrosoftTeams />
                          )}
                          <span className="capitalize">
                            {workflowIntegration.integration.replaceAll("-", " ")}
                          </span>
                          {workflowIntegration.description && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span>
                                  <Info className="size-3.5 text-muted" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>{workflowIntegration.description}</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-0">
                        <p className="truncate">{workflowIntegration.slug}</p>
                      </TableCell>
                      <TableCell>{renderStatus(workflowIntegration.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton
                                variant="ghost"
                                size="xs"
                                aria-label={`集成 ${workflowIntegration.slug} 的操作`}
                              >
                                <MoreHorizontal />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                              <DropdownMenuItem
                                onClick={() =>
                                  handlePopUpOpen("integrationDetails", {
                                    id: workflowIntegration.id,
                                    platform: workflowIntegration.integration
                                  })
                                }
                              >
                                <Info />
                                查看详情
                              </DropdownMenuItem>
                              {workflowIntegration.integration ===
                                WorkflowIntegrationPlatform.SLACK && (
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Create}
                                  an={OrgPermissionSubjects.Settings}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      isDisabled={!isAllowed}
                                      onClick={() => triggerSlackReinstall(workflowIntegration.id)}
                                    >
                                      <RotateCcw />
                                      重新安装
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                              )}
                              {workflowIntegration.integration ===
                                WorkflowIntegrationPlatform.MICROSOFT_TEAMS && (
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Edit}
                                  an={OrgPermissionSubjects.Settings}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      isDisabled={!isAllowed}
                                      onClick={() =>
                                        triggerMicrosoftTeamsInstallationStatusCheck(
                                          workflowIntegration.id
                                        )
                                      }
                                    >
                                      <ShieldCheck />
                                      检查安装状态
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                              )}
                              <OrgPermissionCan
                                I={OrgPermissionActions.Delete}
                                an={OrgPermissionSubjects.Settings}
                              >
                                {(isAllowed) => (
                                  <DropdownMenuItem
                                    variant="danger"
                                    isDisabled={!isAllowed}
                                    onClick={() =>
                                      handlePopUpOpen("removeIntegration", {
                                        id: workflowIntegration.id,
                                        slug: workflowIntegration.slug,
                                        platform: workflowIntegration.integration
                                      })
                                    }
                                  >
                                    <Trash2 />
                                    删除
                                  </DropdownMenuItem>
                                )}
                              </OrgPermissionCan>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <AddWorkflowIntegrationForm
          isOpen={popUp.addWorkflowIntegration.isOpen}
          onToggle={(state) => handlePopUpToggle("addWorkflowIntegration", state)}
        />
        <IntegrationFormDetails
          isOpen={popUp.integrationDetails?.isOpen}
          workflowPlatform={popUp.integrationDetails?.data?.platform}
          id={popUp.integrationDetails?.data?.id}
          onOpenChange={(state) => handlePopUpToggle("integrationDetails", state)}
        />
        <ConfirmationAlertDialog
          isOpen={popUp.removeIntegration.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("removeIntegration", isOpen)}
          title={`删除集成“${removeIntegrationData?.slug ?? ""}”？`}
          description={`使用此集成的项目将停止向其发送通知。${slackAlertWarning} 此操作无法撤销。`}
          confirmKey={removeIntegrationData?.slug ?? ""}
          isPending={isDeletingIntegration || isLoadingSlackAlertCount}
          onConfirm={handleRemoveIntegration}
        />
      </Card>
    );
  },
  {
    action: OrgPermissionActions.Read,
    subject: OrgPermissionSubjects.Settings,
    accessRestrictedMode: "dialog"
  }
);

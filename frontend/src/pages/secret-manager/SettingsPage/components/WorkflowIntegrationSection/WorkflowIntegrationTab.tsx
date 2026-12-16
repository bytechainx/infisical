import { Plus, Trash2 } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { withProjectPermission } from "@app/hoc";
import { usePopUp } from "@app/hooks";
import {
  useDeleteProjectWorkflowIntegration,
  useGetWorkspaceWorkflowIntegrationConfig
} from "@app/hooks/api";
import { WorkflowIntegrationPlatform } from "@app/hooks/api/workflowIntegrations/types";

import { AddWorkflowIntegrationSheet } from "./components/AddWorkflowIntegrationSheet";
import { EditWorkflowIntegrationSheet } from "./components/EditWorkflowIntegrationSheet";
import { MicrosoftTeamsConfigRow } from "./components/MicrosoftTeamsConfigRow";
import { SlackConfigRow } from "./components/SlackConfigRow";
import { WORKFLOW_INTEGRATION_PLATFORM_LABELS } from "./constants";

export const WorkflowIntegrationTab = withProjectPermission(
  () => {
    const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
      "addWorkflowIntegration",
      "removeIntegration",
      "editIntegration"
    ] as const);

    const { currentProject } = useProject();
    const { data: slackConfig, isPending: isSlackConfigLoading } =
      useGetWorkspaceWorkflowIntegrationConfig({
        projectId: currentProject?.id ?? "",
        integration: WorkflowIntegrationPlatform.SLACK
      });

    const { data: microsoftTeamsConfig, isPending: isMicrosoftTeamsConfigLoading } =
      useGetWorkspaceWorkflowIntegrationConfig({
        projectId: currentProject?.id ?? "",
        integration: WorkflowIntegrationPlatform.MICROSOFT_TEAMS
      });

    const { mutateAsync: deleteIntegration } = useDeleteProjectWorkflowIntegration();

    const isConfigLoading = isSlackConfigLoading || isMicrosoftTeamsConfigLoading;
    const hasConfiguredIntegration = !!slackConfig || !!microsoftTeamsConfig;

    const removeIntegrationData = popUp.removeIntegration.data as
      | { integration: WorkflowIntegrationPlatform; integrationId: string }
      | undefined;
    const removeIntegrationLabel = removeIntegrationData
      ? WORKFLOW_INTEGRATION_PLATFORM_LABELS[removeIntegrationData.integration]
      : "workflow";

    const handleRemoveIntegration = async () => {
      if (!currentProject.id || !removeIntegrationData) {
        return;
      }

      await deleteIntegration({
        projectId: currentProject.id,
        integration: removeIntegrationData.integration,
        integrationId: removeIntegrationData.integrationId
      });

      handlePopUpClose("removeIntegration");
      createNotification({
        type: "success",
        text: `已从此项目中移除 ${removeIntegrationLabel} 集成`
      });
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle>工作流集成</CardTitle>
          <CardDescription>
            将访问请求、密钥审批请求及密钥同步错误的通知发送至 Slack 或 Microsoft Teams。
          </CardDescription>
          <CardAction>
            <ProjectPermissionCan
              I={ProjectPermissionActions.Edit}
              a={ProjectPermissionSub.Settings}
            >
              {(isAllowed) => (
                <Button
                  variant="project"
                  size="sm"
                  onClick={() => handlePopUpOpen("addWorkflowIntegration")}
                  isDisabled={!isAllowed}
                >
                  <Plus />
                  添加集成
                </Button>
              )}
            </ProjectPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!isConfigLoading && !hasConfiguredIntegration ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>尚未配置任何工作流集成</EmptyTitle>
                <EmptyDescription>
                  添加工作流集成，将此项目的通知发送至 Slack 或 Microsoft Teams。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/5">提供商</TableHead>
                  <TableHead>访问请求通知</TableHead>
                  <TableHead>密钥请求通知</TableHead>
                  <TableHead>密钥同步错误通知</TableHead>
                  <TableHead className="w-px text-right" aria-label="操作" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isConfigLoading &&
                  Array.from({ length: 2 }).map((_, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`workflow-integration-skeleton-${idx}`}>
                      <TableCell colSpan={5}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!isConfigLoading && (
                  <>
                    <SlackConfigRow handlePopUpOpen={handlePopUpOpen} slackConfig={slackConfig} />
                    <MicrosoftTeamsConfigRow
                      handlePopUpOpen={handlePopUpOpen}
                      microsoftTeamsConfig={microsoftTeamsConfig}
                    />
                  </>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <AddWorkflowIntegrationSheet
          isOpen={popUp.addWorkflowIntegration.isOpen}
          onOpenChange={(state) => handlePopUpToggle("addWorkflowIntegration", state)}
        />
        <EditWorkflowIntegrationSheet
          isOpen={popUp.editIntegration.isOpen}
          onClose={() => handlePopUpClose("editIntegration")}
          integration={popUp.editIntegration.data?.integration}
        />
        <AlertDialog
          open={popUp.removeIntegration.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("removeIntegration", isOpen)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia>
                <Trash2 />
              </AlertDialogMedia>
              <AlertDialogTitle>
                移除 {removeIntegrationLabel} 集成从该项目中移除吗？
              </AlertDialogTitle>
              <AlertDialogDescription>
                此项目将停止向以下目标发送通知： {removeIntegrationLabel}。您稍后可以重新添加该集成。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction variant="danger" onClick={handleRemoveIntegration}>
                移除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
    );
  },
  {
    action: ProjectPermissionActions.Read,
    subject: ProjectPermissionSub.Settings,
    accessRestrictedMode: "dialog"
  }
);

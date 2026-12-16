import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  ToggleLeft,
  ToggleRight,
  Trash2
} from "lucide-react";

import { createNotification, dismissNotification } from "@app/components/notifications";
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
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { withProjectPermission } from "@app/hoc";
import { usePopUp } from "@app/hooks";
import {
  useCreateWebhook,
  useDeleteWebhook,
  useGetWebhooks,
  useTestWebhook,
  useUpdateWebhook
} from "@app/hooks/api";
import {
  TWebhook,
  WEBHOOK_EVENT_METADATA,
  WEBHOOK_EVENTS,
  WebhookEvent
} from "@app/hooks/api/webhooks/types";

import { AddWebhookForm, TFormSchema } from "./AddWebhookForm";
import { EditWebhookEventsModal } from "./EditWebhookEventsModal";

export const WebhooksTab = withProjectPermission(
  () => {
    const { t } = useTranslation();

    const { currentProject } = useProject();
    const projectId = currentProject?.id || "";
    const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
      "addWebhook",
      "deleteWebhook",
      "editWebhook"
    ] as const);

    const { data: webhooks, isPending: isWebhooksLoading } = useGetWebhooks(projectId);

    // mutation
    const { mutateAsync: createWebhook } = useCreateWebhook();
    const {
      mutateAsync: testWebhook,
      variables: testWebhookVars,
      isPending: isTestWebhookSubmitting
    } = useTestWebhook();
    const {
      mutateAsync: updateWebhook,
      variables: updateWebhookVars,
      isPending: isUpdateWebhookSubmitting
    } = useUpdateWebhook();
    const { mutateAsync: deleteWebhook } = useDeleteWebhook();

    const handleWebhookCreate = async (data: TFormSchema) => {
      // eventsFilter is the allowlist of events to trigger on
      const eventsFilter = WEBHOOK_EVENTS.filter((event) => data.enabledEvents[event]).map(
        (event) => ({ eventName: event })
      );

      await createWebhook({
        ...data,
        eventsFilter,
        projectId
      });
      handlePopUpClose("addWebhook");
      createNotification({
        type: "success",
        text: "Webhook 创建成功"
      });
    };

    const handleWebhookDisable = async (webhookId: string, isDisabled: boolean) => {
      await updateWebhook({
        webhookId,
        projectId,
        isDisabled
      });
      createNotification({
        type: "success",
        text: "Webhook 更新成功"
      });
    };

    const handleWebhookEventsUpdate = async (
      webhookId: string,
      settings: Record<WebhookEvent, boolean>
    ) => {
      // eventsFilter is the allowlist; every checked event goes in.
      const eventsFilter = WEBHOOK_EVENTS.filter((event) => settings[event]).map((event) => ({
        eventName: event
      }));

      await updateWebhook({
        webhookId,
        projectId,
        eventsFilter
      });
      handlePopUpClose("editWebhook");
      createNotification({
        type: "success",
        text: "Webhook 事件更新成功"
      });
    };

    const handleWebhookDelete = async () => {
      const webhookId = popUp?.deleteWebhook?.data as string;
      await deleteWebhook({
        webhookId,
        projectId
      });
      handlePopUpClose("deleteWebhook");
      createNotification({
        type: "success",
        text: "Webhook 删除成功"
      });
    };

    const handleWebhookTest = async (webhookId: string) => {
      const toastId = createNotification({
        type: "loading",
        text: "正在触发 Webhook..."
      });
      try {
        await testWebhook({
          webhookId,
          projectId
        });
        createNotification({
          type: "success",
          text: "Webhook 触发成功"
        });
      } finally {
        dismissNotification(toastId);
      }
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.webhooks.title")}</CardTitle>
          <CardDescription>{t("settings.webhooks.description")}</CardDescription>
          <CardAction>
            <ProjectPermissionCan
              I={ProjectPermissionActions.Create}
              a={ProjectPermissionSub.Webhooks}
            >
              {(isAllowed) => (
                <Button
                  variant="project"
                  size="sm"
                  onClick={() => handlePopUpOpen("addWebhook")}
                  isDisabled={!isAllowed}
                >
                  <Plus />
                  添加 Webhook
                </Button>
              )}
            </ProjectPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!isWebhooksLoading && webhooks && webhooks.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>未找到 Webhook</EmptyTitle>
                <EmptyDescription>添加 Webhook 以开始使用。</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">URL</TableHead>
                  <TableHead className="w-1/5">环境</TableHead>
                  <TableHead className="w-1/5">密钥路径</TableHead>
                  <TableHead>
                    <div className="flex items-center gap-1">
                      <span>事件</span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <Info className="size-3.5 text-muted" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          配置为触发此 Webhook 的事件。
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="w-px text-right" aria-label="操作" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isWebhooksLoading &&
                  Array.from({ length: 3 }).map((_, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`webhook-skeleton-${idx}`}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!isWebhooksLoading &&
                  webhooks?.map((webhook) => {
                    const {
                      id,
                      url,
                      environment,
                      secretPath,
                      lastStatus,
                      isDisabled,
                      updatedAt,
                      lastRunErrorMessage
                    } = webhook;

                    // eventsFilter is the allowlist; empty means every event is enabled.
                    const filteredSet = new Set(webhook.eventsFilter.map((e) => e.eventName));
                    const enabledEvents =
                      webhook.eventsFilter.length === 0
                        ? [...WEBHOOK_EVENTS]
                        : WEBHOOK_EVENTS.filter((event) => filteredSet.has(event));
                    const enabledEventsCount = enabledEvents.length;
                    const hasEnabledEvents = enabledEventsCount > 0;
                    const allEventsEnabled = enabledEventsCount === WEBHOOK_EVENTS.length;

                    return (
                      <TableRow key={id} className="h-12">
                        <TableCell className="max-w-0">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="min-w-0">
                                <p className="truncate">{url}</p>
                                <p className="truncate text-xs text-muted">{id}</p>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-2xl">
                              <span className="break-all">{url}</span>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="max-w-0">
                          <p className="truncate">{environment.slug}</p>
                        </TableCell>
                        <TableCell className="max-w-0">
                          <p className="truncate">{secretPath}</p>
                        </TableCell>
                        <TableCell>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <Badge variant="neutral">
                                  {allEventsEnabled && "所有事件"}
                                  {!hasEnabledEvents && "暂无事件"}
                                  {hasEnabledEvents &&
                                    !allEventsEnabled &&
                                    `${enabledEventsCount} 个事件${enabledEventsCount === 1 ? "" : "s"}`}
                                </Badge>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {hasEnabledEvents ? (
                                <div className="text-xs">
                                  <p className="mb-1 font-medium">已启用的事件：</p>
                                  <ul className="list-disc space-y-0.5 pl-4">
                                    {enabledEvents.map((event) => (
                                      <li key={event}>{WEBHOOK_EVENT_METADATA[event].label}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : (
                                "此 Webhook 未由任何事件触发。"
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          {/* eslint-disable-next-line no-nested-ternary */}
                          {isDisabled ? (
                            <Badge variant="neutral">已禁用</Badge>
                          ) : !lastStatus ? (
                            <span className="text-muted">-</span>
                          ) : (
                            <Badge
                              variant={lastStatus === "failed" ? "danger" : "success"}
                              className="capitalize"
                            >
                              {lastStatus}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span>
                                    <Info />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="text-xs">
                                    <div>
                                      更新时间：{" "}
                                      {format(new Date(updatedAt), "yyyy-MM-dd, hh:mm aaa")}
                                    </div>
                                    {lastRunErrorMessage && (
                                      <div className="mt-2 text-danger">
                                        错误： {lastRunErrorMessage}
                                      </div>
                                    )}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton
                                  variant="ghost"
                                  size="xs"
                                  aria-label={`Webhook ${url} 的操作`}
                                >
                                  <MoreHorizontal />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Edit}
                                  a={ProjectPermissionSub.Webhooks}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      onClick={() => handleWebhookTest(id)}
                                      isDisabled={
                                        (isTestWebhookSubmitting &&
                                          testWebhookVars?.webhookId === id) ||
                                        !isAllowed
                                      }
                                    >
                                      <Send />
                                      测试
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Edit}
                                  a={ProjectPermissionSub.Webhooks}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      onClick={() => handlePopUpOpen("editWebhook", webhook)}
                                      isDisabled={!isAllowed}
                                    >
                                      <Pencil />
                                      编辑
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Edit}
                                  a={ProjectPermissionSub.Webhooks}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      onClick={() => handleWebhookDisable(id, !isDisabled)}
                                      isDisabled={
                                        (isUpdateWebhookSubmitting &&
                                          updateWebhookVars?.webhookId === id) ||
                                        !isAllowed
                                      }
                                    >
                                      {isDisabled ? <ToggleRight /> : <ToggleLeft />}
                                      {isDisabled ? "启用" : "禁用"}
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Delete}
                                  a={ProjectPermissionSub.Webhooks}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      variant="danger"
                                      onClick={() => handlePopUpOpen("deleteWebhook", id)}
                                      isDisabled={!isAllowed}
                                    >
                                      <Trash2 />
                                      删除
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          )}
        </CardContent>
        <AddWebhookForm
          environments={currentProject?.environments}
          isOpen={popUp?.addWebhook?.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("addWebhook", isOpen)}
          onCreateWebhook={handleWebhookCreate}
        />
        <AlertDialog
          open={popUp.deleteWebhook.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("deleteWebhook", isOpen)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia>
                <Trash2 />
              </AlertDialogMedia>
              <AlertDialogTitle>删除此 Webhook？</AlertDialogTitle>
              <AlertDialogDescription>
                此 Webhook 将停止接收事件。此操作无法撤销。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction variant="danger" onClick={handleWebhookDelete}>
                删除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <EditWebhookEventsModal
          isOpen={popUp.editWebhook.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("editWebhook", isOpen)}
          webhook={popUp.editWebhook.data as TWebhook | undefined}
          isSubmitting={
            isUpdateWebhookSubmitting &&
            updateWebhookVars?.webhookId === (popUp.editWebhook.data as TWebhook | undefined)?.id
          }
          onSave={async (settings) => {
            const webhookId = (popUp.editWebhook.data as TWebhook | undefined)?.id;
            if (!webhookId) return;
            await handleWebhookEventsUpdate(webhookId, settings);
          }}
        />
      </Card>
    );
  },
  {
    action: ProjectPermissionActions.Read,
    subject: ProjectPermissionSub.Webhooks,
    accessRestrictedMode: "dialog"
  }
);

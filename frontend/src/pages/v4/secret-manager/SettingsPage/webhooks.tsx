import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";
import { z } from "zod";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  type TWebhook,
  WEBHOOK_EVENT_METADATA,
  WEBHOOK_EVENTS,
  type WebhookEvent,
  WebhookType
} from "@app/hooks/api/webhooks/types";

import { useProjectPermission } from "../../access/permissions";
import { useProjectScope } from "../../access/project/scope";
import { dismissToast, saved, toast } from "../../access/toast";
import { AccessRestricted, projectPermission, RESTRICTED } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";

const eventLabel = (event: WebhookEvent) => {
  const { label } = WEBHOOK_EVENT_METADATA[event];
  return label.charAt(0) + label.slice(1).toLowerCase();
};

const EVENT_OPTIONS = WEBHOOK_EVENTS.map((event) => ({
  value: event,
  label: eventLabel(event),
  description: WEBHOOK_EVENT_METADATA[event].description
}));

const enabledEventsOf = (webhook: TWebhook): WebhookEvent[] => {
  if (webhook.eventsFilter.length === 0) return [...WEBHOOK_EVENTS];
  const filtered = new Set(webhook.eventsFilter.map((entry) => entry.eventName));
  return WEBHOOK_EVENTS.filter((event) => filtered.has(event));
};

const toEventsFilter = (events: readonly string[]) =>
  WEBHOOK_EVENTS.filter((event) => events.includes(event)).map((eventName) => ({ eventName }));

const EventsField = ({
  value,
  onChange
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) => (
  <Field
    wide
    label="事件"
    description={value.length ? undefined : "未选择事件。Webhook 将在所有事件发生时触发。"}
  >
    <MultiSelect
      label="事件"
      placeholder="选择事件"
      allLabel="All events"
      options={EVENT_OPTIONS}
      value={value}
      onChange={onChange}
    />
  </Field>
);

const TYPE_OPTIONS = [
  { value: WebhookType.GENERAL, label: "常规" },
  { value: WebhookType.SLACK, label: "Slack" },
  { value: WebhookType.MICROSOFT_TEAMS, label: "Microsoft Teams" }
];

const URL_PLACEHOLDER: Record<WebhookType, string> = {
  [WebhookType.GENERAL]: "https://",
  [WebhookType.SLACK]: "https://hooks.slack.com/services/...",
  [WebhookType.MICROSOFT_TEAMS]: "https://<tenant>.webhook.office.com/webhookb2/..."
};

const webhookSchema = z
  .object({
    environment: z.string().trim(),
    webhookUrl: z.string().trim().url("请输入有效的 URL"),
    webhookSecretKey: z.string().trim().optional(),
    secretPath: z.string().trim(),
    type: z.nativeEnum(WebhookType)
  })
  .superRefine((data, ctx) => {
    if (data.type === WebhookType.SLACK && !data.webhookUrl.includes("hooks.slack.com")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a Slack incoming webhook URL (hooks.slack.com)",
        path: ["webhookUrl"]
      });
    }
  });

type WebhookDraft = z.infer<typeof webhookSchema>;

const AddWebhookSheet = ({
  projectId,
  open,
  onOpenChange
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { data: project } = useV4Adapter("projectSettings").useProject(projectId);
  const createWebhook = useV4Adapter("projectIntegrations").useCreateWebhook();
  const environments = (project?.environments ?? []).map(({ slug, name }) => ({
    value: slug,
    label: name
  }));
  const blank = (): WebhookDraft => ({
    type: WebhookType.GENERAL,
    environment: environments[0]?.value ?? "",
    secretPath: "",
    webhookUrl: "",
    webhookSecretKey: ""
  });
  const [draft, setDraft] = useState(blank);
  const [events, setEvents] = useState<string[]>([...WEBHOOK_EVENTS]);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const issues = submitted
    ? webhookSchema.safeParse(draft).error?.flatten().fieldErrors
    : undefined;
  const set = (patch: Partial<WebhookDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const isGeneral = draft.type === WebhookType.GENERAL;

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setDraft(blank());
      setEvents([...WEBHOOK_EVENTS]);
      setSubmitted(false);
    }
    onOpenChange(next);
  };

  const submit = async () => {
    setSubmitted(true);
    const parsed = webhookSchema.safeParse(draft);
    if (!parsed.success) return;
    setPending(true);
    try {
      await createWebhook.mutateAsync({
        projectId,
        type: parsed.data.type,
        environment: parsed.data.environment,
        secretPath: parsed.data.secretPath,
        webhookUrl: parsed.data.webhookUrl,
        webhookSecretKey: isGeneral ? parsed.data.webhookSecretKey : undefined,
        eventsFilter: toEventsFilter(events)
      });
      saved("Webhook created");
      handleOpenChange(false);
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent size="md" pending={pending}>
        <form
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <SheetHeader>
            <SheetTitle>添加 Webhook</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <Stack gap={16}>
              <Field wide label="类型">
                <Select
                  label="类型"
                  value={draft.type}
                  options={TYPE_OPTIONS}
                  onChange={(type) => set({ type: type as WebhookType })}
                />
              </Field>
              <Field wide label="环境" error={issues?.environment?.[0]}>
                <Combobox
                  label="环境"
                  placeholder="选择环境"
                  value={draft.environment}
                  options={environments}
                  invalid={Boolean(issues?.environment)}
                  onChange={(environment) => set({ environment })}
                />
              </Field>
              <Field
                wide
                label="密钥路径"
                description="输入 / 以匹配该环境中的所有密钥路径。"
                error={issues?.secretPath?.[0]}
              >
                <Input
                  mono
                  placeholder="/"
                  value={draft.secretPath}
                  invalid={Boolean(issues?.secretPath)}
                  onChange={(event) => set({ secretPath: event.target.value })}
                />
              </Field>
              {isGeneral && (
                <Field
                  wide
                  label="密钥"
                  optional
                  description="对每个请求进行签名，以便您验证其是否来自 Infisical。"
                >
                  <Input
                    placeholder="在 Webhook 设置期间提供"
                    value={draft.webhookSecretKey}
                    onChange={(event) => set({ webhookSecretKey: event.target.value })}
                  />
                </Field>
              )}
              <Field
                wide
                label={isGeneral ? "Webhook 地址" : "传入 Webhook URL"}
                error={issues?.webhookUrl?.[0]}
              >
                <Input
                  mono
                  placeholder={URL_PLACEHOLDER[draft.type]}
                  value={draft.webhookUrl}
                  invalid={Boolean(issues?.webhookUrl)}
                  onChange={(event) => set({ webhookUrl: event.target.value })}
                />
              </Field>
              <EventsField value={events} onChange={setEvents} />
            </Stack>
          </SheetBody>
          <SheetFooter>
            <Button type="submit" variant="accent" loading={pending}>
              创建 Webhook
            </Button>
            <SheetClose asChild>
              <Button variant="outline">取消</Button>
            </SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};

const EditEventsDialog = ({ webhook, onClose }: { webhook: TWebhook; onClose: () => void }) => {
  const { projectId } = useProjectScope();
  const updateWebhook = useV4Adapter("projectIntegrations").useUpdateWebhook();
  const [events, setEvents] = useState<string[]>(() => enabledEventsOf(webhook));
  const [pending, setPending] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent pending={pending}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            try {
              await updateWebhook.mutateAsync({
                webhookId: webhook.id,
                projectId,
                eventsFilter: toEventsFilter(events)
              });
              saved("Webhook events saved");
              onClose();
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={16}>
            <DialogHeader>
              <DialogTitle>编辑 Webhook 事件</DialogTitle>
            </DialogHeader>
            <EventsField value={events} onChange={setEvents} />
            <DialogFooter>
              <Button
                variant="outline"
                disabledReason={pending ? "Wait for the save to finish" : undefined}
                onClick={onClose}
              >
                取消
              </Button>
              <Button type="submit" variant="accent" loading={pending}>
                保存
              </Button>
            </DialogFooter>
          </Stack>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const EventsCell = ({ webhook }: { webhook: TWebhook }) => {
  const enabled = enabledEventsOf(webhook);
  let label = `${enabled.length} event${enabled.length === 1 ? "" : "s"}`;
  if (enabled.length === WEBHOOK_EVENTS.length) label = "All events";
  if (!enabled.length) label = "No events";
  return (
    <Tooltip
      content={
        enabled.length
          ? enabled.map(eventLabel).join(", ")
          : "此 Webhook 未由任何事件触发。"
      }
    >
      <Badge tone="soft">{label}</Badge>
    </Tooltip>
  );
};

const StatusCell = ({ webhook }: { webhook: TWebhook }) => {
  if (webhook.isDisabled)
    return (
      <StatusText tone="neutral" icon="minus">
        已禁用
      </StatusText>
    );
  const failedRun = webhook.lastStatus === "failed";
  return (
    <Tooltip
      content={
        <Stack gap={4}>
          <span>上次运行 {format(new Date(webhook.updatedAt), "MMM d, yyyy, h:mm a")}</span>
          {webhook.lastRunErrorMessage && <span>{webhook.lastRunErrorMessage}</span>}
        </Stack>
      }
    >
      <StatusText tone={failedRun ? "bad" : "ok"} icon={failedRun ? "alert-c" : "check-c"}>
        {failedRun ? "失败" : "已成功"}
      </StatusText>
    </Tooltip>
  );
};

export const WebhooksSettings = () => {
  const { projectId } = useProjectScope();
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const adapter = useV4Adapter("projectIntegrations");
  const webhooks = adapter.useWebhooks(projectId);
  const updateWebhook = adapter.useUpdateWebhook();
  const testWebhook = adapter.useTestWebhook();
  const deleteWebhook = adapter.useDeleteWebhook();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<TWebhook>();
  const [deleting, setDeleting] = useState<TWebhook>();
  const [busy, setBusy] = useState<string>();
  const [deletePending, setDeletePending] = useState(false);

  if (permissionPending) return <Card title="Webhooks" />;
  if (!permission.can(ProjectPermissionActions.Read, ProjectPermissionSub.Webhooks))
    return (
      <AccessRestricted
        missing={[projectPermission(ProjectPermissionActions.Read, ProjectPermissionSub.Webhooks)]}
      />
    );

  const canCreate = permission.can(ProjectPermissionActions.Create, ProjectPermissionSub.Webhooks);
  const canEdit = permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.Webhooks);
  const canDelete = permission.can(ProjectPermissionActions.Delete, ProjectPermissionSub.Webhooks);
  const rows = webhooks.data ?? [];

  const runOn = async (webhook: TWebhook, task: () => Promise<unknown>) => {
    setBusy(webhook.id);
    try {
      await task();
    } finally {
      setBusy(undefined);
    }
  };

  const test = (webhook: TWebhook) =>
    runOn(webhook, async () => {
      const loading = toast({ tone: "loading", title: "正在触发 Webhook" });
      try {
        await testWebhook.mutateAsync({ webhookId: webhook.id, projectId });
        saved("Webhook triggered");
      } finally {
        dismissToast(loading);
      }
    });

  const toggle = (webhook: TWebhook) =>
    runOn(webhook, async () => {
      await updateWebhook.mutateAsync({
        webhookId: webhook.id,
        projectId,
        isDisabled: !webhook.isDisabled
      });
      saved(webhook.isDisabled ? "Webhook enabled" : "Webhook disabled");
    });

  const columns: DataTableColumn<TWebhook>[] = [
    {
      id: "url",
      header: "URL",
      grow: true,
      mono: true,
      text: (webhook) => webhook.url,
      render: (webhook) => webhook.url
    },
    {
      id: "environment",
      header: "环境",
      width: 160,
      render: (webhook) => webhook.environment.name
    },
    {
      id: "secretPath",
      header: "密钥路径",
      width: 180,
      mono: true,
      render: (webhook) => webhook.secretPath || "/"
    },
    {
      id: "events",
      header: "事件",
      width: 130,
      render: (webhook) => <EventsCell webhook={webhook} />
    },
    {
      id: "status",
      header: "状态",
      width: 130,
      render: (webhook) =>
        webhook.isDisabled || webhook.lastStatus ? <StatusCell webhook={webhook} /> : null
    }
  ];

  const rowActions: DataTableRowActions<TWebhook> = {
    inline: [
      {
        label: "编辑事件",
        icon: "pencil",
        onSelect: setEditing,
        disabledReason: () => (canEdit ? undefined : RESTRICTED)
      }
    ],
    menuDisabledReason: (webhook) => (busy === webhook.id ? "Updating this webhook" : undefined),
    renderMenu: (webhook) => (
      <>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}

          onSelect={() => test(webhook)}
        >
          <Icon name="send" />
          发送测试
        </DropdownMenuItem>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}

          onSelect={() => toggle(webhook)}
        >
          <Icon name={webhook.isDisabled ? "check-c" : "minus"} />
          {webhook.isDisabled ? "启用" : "禁用"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}

          onSelect={() => setDeleting(webhook)}
        >
          <Icon name="trash" />
          删除
        </DropdownMenuItem>
      </>
    )
  };

  const hasRows = webhooks.isPending || rows.length > 0;
  return (
    <>
      <Card
        variant="framed"
        title="Webhooks"
        action={
          <Button
            variant="outline"
            icon="plus"
            disabledReason={canCreate ? undefined : RESTRICTED}
            onClick={() => setAdding(true)}
          >
            添加 Webhook
          </Button>
        }
      >
        {hasRows ? (
          <DataTable
            label="Webhooks"
            rows={rows}
            columns={columns}
            rowActions={rowActions}
            getRowId={(webhook) => webhook.id}
            rowLabel={(webhook) => webhook.url}
            loading={webhooks.isPending}
            loadingRows={3}
          />
        ) : (
          <EmptyState
            size="sm"
            icon="webhook"
            title="暂无 Webhook"
            description="添加一个以在密钥变更时通知外部服务。"
          />
        )}
      </Card>
      <AddWebhookSheet projectId={projectId} open={adding} onOpenChange={setAdding} />
      {editing && <EditEventsDialog webhook={editing} onClose={() => setEditing(undefined)} />}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" pending={deletePending}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除此 Webhook？</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.url} 将停止接收事件。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!deleting) return;
                setDeletePending(true);
                try {
                  await deleteWebhook.mutateAsync({ webhookId: deleting.id, projectId });
                  saved("Webhook deleted");
                  setDeleting(undefined);
                } finally {
                  setDeletePending(false);
                }
              }}
            >
              删除 Webhook
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

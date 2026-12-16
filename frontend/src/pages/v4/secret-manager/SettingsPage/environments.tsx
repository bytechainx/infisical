import { useId, useRef, useState } from "react";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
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
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogClose,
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
import { RowButton } from "@infisical/cipher/ui/row-link";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import slugify from "@sindresorhus/slugify";
import { addDays, format, intervalToDuration } from "date-fns";
import { z } from "zod";

import { hasEnvironmentCapacity } from "@app/components/license/UpgradeGate/environment-limit";
import { EnvironmentLimitUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type {
  ProjectDeletedEnv,
  ProjectDeletedEnvActor,
  ProjectEnv
} from "@app/hooks/api/projects/types";

import { useProjectPermission } from "../../access/permissions";
import { useProjectScope } from "../../access/project/scope";
import { failed, saved } from "../../access/toast";
import { AccessRestricted, projectPermission, RESTRICTED } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license";

const GRACE_DAYS = 14;

const environmentSchema = z.object({
  name: z.string().min(1, "输入环境名称"),
  slug: z
    .string()
    .trim()
    .min(1, "输入 Slug")
    .max(64, "请使用不超过 64 个字符")
    .refine((value) => slugify(value, { lowercase: true }) === value, {
      message: "请使用小写字母、数字和连字符"
    })
});

type EnvironmentDraft = z.infer<typeof environmentSchema>;

const actorLabel = (actor: ProjectDeletedEnvActor | null) => {
  if (!actor) return "Someone";
  if (actor.type === "identity") return actor.name || "An identity";
  return actor.firstName || actor.username || actor.email || "A user";
};

const remainingUntil = (target: Date) => {
  const now = new Date();
  if (target.getTime() <= now.getTime()) return null;
  const duration = intervalToDuration({ start: now, end: target });
  const parts = (
    [
      [duration.years, "y"],
      [duration.months, "mo"],
      [duration.days, "d"],
      [duration.hours, "h"],
      [duration.minutes, "m"]
    ] as const
  )
    .filter(([value]) => value && value > 0)
    .slice(0, 2);
  if (parts.length === 0) return "<1m";
  return parts.map(([value, suffix]) => `${value}${suffix}`).join(" ");
};

const EnvironmentDialog = ({
  projectId,
  environment,
  open,
  onOpenChange
}: {
  projectId: string;
  environment?: ProjectEnv;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const adapter = useV4Adapter("projectEnvironments");
  const create = adapter.useCreateEnvironment();
  const update = adapter.useUpdateEnvironment();
  const formId = useId();
  const [draft, setDraft] = useState<EnvironmentDraft>({
    name: environment?.name ?? "",
    slug: environment?.slug ?? ""
  });
  const slugTouched = useRef(Boolean(environment));
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const issues = submitted
    ? environmentSchema.safeParse(draft).error?.flatten().fieldErrors
    : undefined;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{environment ? "编辑环境" : "创建环境"}</DialogTitle>
        </DialogHeader>
        <form
          id={formId}
          noValidate
          onSubmit={async (event) => {
            event.preventDefault();
            setSubmitted(true);
            const parsed = environmentSchema.safeParse(draft);
            if (!parsed.success) return;
            setPending(true);
            try {
              if (environment) {
                await update.mutateAsync({ projectId, id: environment.id, ...parsed.data });
                saved("Environment updated");
              } else {
                await create.mutateAsync({ projectId, ...parsed.data });
                saved("Environment created");
              }
              onOpenChange(false);
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={16}>
            <Field label="名称" error={issues?.name?.[0]}>
              <Input
                autoComplete="off"
                value={draft.name}
                invalid={Boolean(issues?.name)}
                onChange={(event) => {
                  const name = event.target.value;
                  setDraft({
                    name,
                    slug: slugTouched.current ? draft.slug : slugify(name, { lowercase: true })
                  });
                }}
              />
            </Field>
            <Field
              label="标识"
              description="用于在 CLI、API 和 SDK 中引用此环境。"
              error={issues?.slug?.[0]}
            >
              <Input
                mono
                autoComplete="off"
                value={draft.slug}
                invalid={Boolean(issues?.slug)}
                onChange={(event) => {
                  slugTouched.current = true;
                  setDraft({ ...draft, slug: event.target.value });
                }}
              />
            </Field>
          </Stack>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">取消</Button>
          </DialogClose>
          <Button type="submit" form={formId} loading={pending}>
            {environment ? "保存" : "创建环境"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type Confirm = { kind: "schedule" | "hard-delete" | "restore"; environment: ProjectEnv };

const ConfirmDialogs = ({
  projectId,
  confirm,
  onClose,
  onSwitch
}: {
  projectId: string;
  confirm?: Confirm;
  onClose: () => void;
  onSwitch: (next: Confirm) => void;
}) => {
  const adapter = useV4Adapter("projectEnvironments");
  const remove = adapter.useDeleteEnvironment();
  const restore = adapter.useRestoreEnvironment();
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState(confirm);
  if (confirm && confirm !== shown) setShown(confirm);
  const environment = shown?.environment;

  const run = async (action: () => Promise<unknown>, message: string) => {
    setPending(true);
    const done = await action().then(
      () => true,
      () => false
    );
    setPending(false);
    if (!done) return;
    saved(message);
    onClose();
  };

  const onOpenChange = (open: boolean) => {
    if (!open && !pending) onClose();
  };

  return (
    <>
      <AlertDialog open={confirm?.kind === "schedule"} onOpenChange={onOpenChange}>
        <AlertDialogContent tone="danger" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>计划删除 {environment?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              它现在将无法访问，并将于以下日期永久删除{" "}
              {format(addDays(new Date(), GRACE_DAYS), "MMM d, yyyy")}。在此之前，您可以恢复它及其密钥、文件夹和历史记录。超过该期限后，其密钥数据将被彻底清除且无法恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert tone="warn">
            <AlertDescription>
              引用以下内容的服务令牌和集成 {environment?.slug} 停止解析。请在宽限期结束前修复或移除它们。
            </AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <Button
              variant="danger-ghost"
              size="sm"
              disabledReason={pending ? "Wait for the deletion to be scheduled" : undefined}
              onClick={() => environment && onSwitch({ kind: "hard-delete", environment })}
            >
              立即删除
            </Button>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                if (!environment) return;
                run(
                  () => remove.mutateAsync({ projectId, id: environment.id }),
                  "Environment scheduled for deletion"
                );
              }}
            >
              计划删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirm?.kind === "hard-delete"} onOpenChange={onOpenChange}>
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>永久删除 {environment?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              这将跳过宽限期。其密钥、文件夹和历史记录将立即被清除且无法恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert tone="bad">
            <AlertDescription>
              引用以下内容的服务令牌和集成 {environment?.slug} 立即失败。
            </AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                if (!environment) return;
                run(
                  () => remove.mutateAsync({ projectId, id: environment.id, hardDelete: true }),
                  "Environment deleted"
                );
              }}
            >
              立即删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirm?.kind === "restore"} onOpenChange={onOpenChange}>
        <AlertDialogContent tone="neutral" icon="history" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>恢复 {environment?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              它将连同其密钥、文件夹和历史记录一起恢复可访问状态，且引用 {environment?.slug} 重新解析。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (!environment) return;
                run(
                  () => restore.mutateAsync({ projectId, id: environment.id }),
                  "Environment restored"
                );
              }}
            >
              恢复环境
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const PendingDeletion = ({ environment }: { environment: ProjectDeletedEnv }) => {
  const deleteAfter = new Date(environment.deleteAfter);
  const remaining = remainingUntil(deleteAfter);
  return (
    <Tooltip
      content={
        <>
          {remaining
            ? `已计划于 ${format(deleteAfter, "MMM d, yyyy, h:mm a")}`
            : "等待下次每日清理"}
          <br />
          删除者 {actorLabel(environment.deletedBy)} 于{" "}
          {format(new Date(environment.softDeletedAt), "MMM d, yyyy")}
        </>
      }
    >
      <StatusText tone="warn" icon="clock" tabIndex={0}>
        {remaining ? `将于 ${remaining} 后删除` : "即将删除"}
      </StatusText>
    </Tooltip>
  );
};

const deletedColumns: DataTableColumn<ProjectDeletedEnv>[] = [
  {
    id: "name",
    header: "名称",
    primary: true,
    grow: true,
    render: (environment) => environment.name
  },
  {
    id: "slug",
    header: "标识",
    mono: true,
    width: 200,
    render: (environment) => environment.slug
  },
  {
    id: "status",
    header: "状态",
    width: 180,
    render: (environment) => <PendingDeletion environment={environment} />
  }
];

const PendingDeletionCard = ({
  environments,
  canDelete,
  onConfirm
}: {
  environments: ProjectDeletedEnv[];
  canDelete: boolean;
  onConfirm: (confirm: Confirm) => void;
}) => (
  <Card variant="framed" title="待删除" flush>
    <DataTable
      label="待删除的环境"
      rows={environments}
      columns={deletedColumns}
      getRowId={(environment) => environment.id}
      rowLabel={(environment) => environment.name}
      rowActions={{
        inline: [
          {
            label: "恢复环境",
            icon: "history",
            disabledReason: () => (canDelete ? undefined : RESTRICTED),
            onSelect: (environment) => onConfirm({ kind: "restore", environment })
          }
        ],
        renderMenu: (environment) => (
          <DropdownMenuItem
            variant="destructive"
            disabledReason={canDelete ? undefined : RESTRICTED}

            onSelect={() => onConfirm({ kind: "hard-delete", environment })}
          >
            <Icon name="trash" />
            立即删除
          </DropdownMenuItem>
        )
      }}
    />
  </Card>
);

const blockedReasons = ({
  canCreate,
  canEdit,
  count,
  limit
}: {
  canCreate: boolean;
  canEdit: boolean;
  count: number;
  limit?: number;
}) => {
  const overLimit = limit ? Math.max(0, count - limit) : 0;
  const planLimit = `Your plan allows ${limit} environments.`;

  const createBlocked = canCreate ? undefined : RESTRICTED;

  let editBlocked: string | undefined;
  if (!canEdit) editBlocked = RESTRICTED;
  else if (overLimit > 0)
    editBlocked = `${planLimit} Upgrade, or delete ${overLimit} environment${overLimit === 1 ? "" : "s"}, to edit.`;

  return { createBlocked, editBlocked };
};

const useEnvironmentOrder = (
  projectId: string,
  serverOrder: ProjectEnv[] | undefined,
  refreshFailed: boolean
) => {
  const update = useV4Adapter("projectEnvironments").useUpdateEnvironment();
  const [moving, setMoving] = useState(false);
  const [reordered, setReordered] = useState<{ base: ProjectEnv[]; order: ProjectEnv[] }>();
  const awaitingRefresh = reordered !== undefined && reordered.base === serverOrder;
  const active = (awaitingRefresh ? reordered.order : serverOrder) ?? [];

  const reorder = async (next: ProjectEnv[]) => {
    if (!serverOrder) return;
    const changed = next.flatMap((env, index) => (env.id === active[index].id ? [] : [index]));
    if (changed.length === 0) return;
    const first = changed[0];
    const last = changed[changed.length - 1];
    const movedUp = next[first].id === active[last].id;
    const environment = movedUp ? next[first] : next[last];
    const position = (movedUp ? first : last) + 1;
    setReordered({ base: serverOrder, order: next });
    setMoving(true);
    try {
      await update.mutateAsync({ projectId, id: environment.id, position });
      saved("Environment order saved");
    } catch (error) {
      setReordered(undefined);
      failed("Couldn't save the environment order", error);
    } finally {
      setMoving(false);
    }
  };

  return { active, busy: moving || (awaitingRefresh && !refreshFailed), reorder };
};

export const EnvironmentsSettings = () => {
  const { orgId, projectId } = useProjectScope();
  const adapter = useV4Adapter("projectEnvironments");
  const { data: project, isPending, error: projectError } = adapter.useProject(projectId);
  const { data: environmentLimit } = adapter.useEnvironmentLimit(orgId);
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const [dialog, setDialog] = useState<{ open: boolean; key: number; environment?: ProjectEnv }>({
    open: false,
    key: 0
  });
  const [confirm, setConfirm] = useState<Confirm>();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const { active, busy, reorder } = useEnvironmentOrder(
    projectId,
    project?.environments,
    Boolean(projectError)
  );

  const can = (action: ProjectPermissionActions) =>
    permission.can(action, ProjectPermissionSub.Environments);
  const canRead = can(ProjectPermissionActions.Read);
  const canEdit = can(ProjectPermissionActions.Edit);
  const canDelete = can(ProjectPermissionActions.Delete);

  const deleted = project?.deletedEnvironments ?? [];
  const { createBlocked, editBlocked } = blockedReasons({
    canCreate: can(ProjectPermissionActions.Create),
    canEdit,
    count: active.length,
    limit: environmentLimit
  });

  const openEdit = (environment: ProjectEnv) => {
    if (!editBlocked) setDialog({ open: true, key: Date.now(), environment });
  };

  const activeColumns: DataTableColumn<ProjectEnv>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      minWidth: 160,
      render: (environment) => (
        <RowButton disabled={Boolean(editBlocked)} onClick={() => openEdit(environment)}>
          {environment.name}
        </RowButton>
      )
    },
    {
      id: "slug",
      header: "标识",
      mono: true,
      width: 280,
      render: (environment) => environment.slug
    }
  ];

  const activeActions: DataTableRowActions<ProjectEnv> = {
    renderMenu: (environment) => (
      <>
        <DropdownMenuItem
          disabledReason={editBlocked}

          onSelect={() => openEdit(environment)}
        >
          <Icon name="pencil" />
          编辑环境
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}

          onSelect={() => setConfirm({ kind: "schedule", environment })}
        >
          <Icon name="trash" />
          删除环境
        </DropdownMenuItem>
      </>
    )
  };

  const loading = isPending || permissionPending;
  const hasRows = loading || active.length > 0;

  return (
    <Stack gap={24}>
      <Card
        variant="framed"
        title="环境"
        action={
          <Button
            variant="accent"
            icon="plus"
            disabledReason={createBlocked}
            onClick={() => {
              if (hasEnvironmentCapacity(environmentLimit, active.length)) {
                setDialog({ open: true, key: Date.now() });
                return;
              }
              openUpgradeGate({
                intent: EnvironmentLimitUpgradeIntent,
                paywallKey: "secret-manager.environment"
              });
            }}
          >
            创建环境
          </Button>
        }
      >
        {!loading && !canRead && (
          <AccessRestricted
            missing={[
              projectPermission(ProjectPermissionActions.Read, ProjectPermissionSub.Environments)
            ]}
          />
        )}
        {(loading || canRead) &&
          (hasRows ? (
            <DataTable
              label="环境"
              rows={active}
              columns={activeColumns}
              loading={loading}
              loadingRows={3}
              getRowId={(environment) => environment.id}
              rowLabel={(environment) => environment.name}
              rowActions={activeActions}
              reorder={canEdit ? { onReorder: reorder, isRowDisabled: () => busy } : undefined}
            />
          ) : (
            <EmptyState size="sm" icon="layers" title="暂无环境" />
          ))}
      </Card>
      {canRead && deleted.length > 0 && (
        <PendingDeletionCard environments={deleted} canDelete={canDelete} onConfirm={setConfirm} />
      )}
      <EnvironmentDialog
        key={dialog.key}
        projectId={projectId}
        environment={dialog.environment}
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      />
      <ConfirmDialogs
        projectId={projectId}
        confirm={confirm}
        onClose={() => setConfirm(undefined)}
        onSwitch={setConfirm}
      />
      {upgradeGate}
    </Stack>
  );
};

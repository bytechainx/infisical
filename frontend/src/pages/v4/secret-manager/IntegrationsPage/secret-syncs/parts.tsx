import { type ComponentPropsWithRef, useState } from "react";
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
import { Detail, DetailGroup, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { BanIcon, EraserIcon } from "lucide-react";

import { ProjectPermissionSecretSyncActions } from "@app/context/ProjectPermissionContext/types";
import { SECRET_SYNC_IMPORT_BEHAVIOR_MAP } from "@app/helpers/secretSyncs";
import { SecretSyncImportBehavior, SecretSyncStatus } from "@app/hooks/api/secretSyncs/enums";
import type { TSecretSync } from "@app/hooks/api/secretSyncs/types";
import { getSecretSyncPermissionSubject } from "@app/lib/fn/permission";

import { useProjectPermission } from "../../../access/permissions";
import { formatDateTime } from "../../../access/roles";
import { failed, saved, toast } from "../../../access/toast";
import { RESTRICTED } from "../../../access/ui";
import { copyText } from "../../../clipboard";
import { useV4Adapter } from "../../../data/adapters";
import { destinationNameOf, importSourceOf, messageOf, SYNC_STATE, syncStateOf } from "./model";

export const useSyncBlock = (projectId: string) => {
  const { permission, isPending } = useProjectPermission(projectId);
  return (sync: TSecretSync, action: ProjectPermissionSecretSyncActions) =>
    isPending || permission.can(action as never, getSecretSyncPermissionSubject(sync) as never)
      ? undefined
      : RESTRICTED;
};

type StatusSize = "md" | "control-sm";

const StatusLabel = ({
  tone,
  icon,
  size,
  ...props
}: ComponentPropsWithRef<"span"> & {
  tone?: "neutral" | "ok" | "bad";
  icon: "clock" | "check-c" | "alert";
  size?: StatusSize;
}) =>
  size ? (
    <Badge
      {...props}
      tone={!tone || tone === "neutral" ? "outline" : tone}
      icon={icon}
      size={size}
      collapse={size === "control-sm"}
    />
  ) : (
    <StatusText {...props} tone={tone} icon={icon} />
  );

export const SyncStatus = ({ sync, size }: { sync: TSecretSync; size?: StatusSize }) => {
  const state = SYNC_STATE[syncStateOf(sync)];
  const failure = messageOf(sync.syncStatus, sync.lastSyncMessage);
  const note =
    sync.syncStatus === SecretSyncStatus.Succeeded ? sync.lastSyncMessage || undefined : undefined;
  const status = (
    <StatusLabel tone={state.tone} icon={state.icon} size={size} tabIndex={0}>
      {state.label}
    </StatusLabel>
  );
  if (!sync.lastSyncedAt && !failure && !note) return status;
  return (
    <Tooltip
      side="left"
      content={
        <Stack gap={8}>
          {sync.lastSyncedAt && (
            <span>上次同步 {formatDateTime(String(sync.lastSyncedAt))}</span>
          )}
          {failure && <span style={{ whiteSpace: "pre-wrap" }}>{failure}</span>}
          {note && <span>{note}</span>}
        </Stack>
      }
    >
      {status}
    </Tooltip>
  );
};

const JOB_LABELS = {
  import: { running: "Importing secrets", failed: "Import failed", done: "Secrets imported" },
  remove: { running: "Removing secrets", failed: "Removal failed", done: "Secrets removed" }
};

const JobStatus = ({
  kind,
  status,
  message,
  at,
  size
}: {
  kind: "import" | "remove";
  status: SecretSyncStatus | null;
  message: string | null;
  at: Date | null;
  size?: StatusSize;
}) => {
  if (!status) return null;
  const labels = JOB_LABELS[kind];
  if (status === SecretSyncStatus.Succeeded) {
    if (!at || Date.now() - new Date(at).getTime() > 15_000) return null;
    return (
      <StatusLabel tone="ok" icon="check-c" size={size}>
        {labels.done}
      </StatusLabel>
    );
  }
  if (status === SecretSyncStatus.Failed)
    return (
      <Tooltip
        side="left"
        content={<span style={{ whiteSpace: "pre-wrap" }}>{messageOf(status, message)}</span>}
      >
        <StatusLabel tone="bad" icon="alert" size={size} tabIndex={0} data-row-interactive>
          {labels.failed}
        </StatusLabel>
      </Tooltip>
    );
  if (size)
    return (
      <StatusLabel icon="clock" size={size}>
        {labels.running}
      </StatusLabel>
    );
  return <StatusText loading>{labels.running}</StatusText>;
};

export const SyncJobs = ({ sync, size }: { sync: TSecretSync; size?: StatusSize }) => (
  <>
    <JobStatus
      kind="import"
      status={sync.importStatus}
      message={sync.lastImportMessage}
      at={sync.lastImportedAt}
      size={size}
    />
    <JobStatus
      kind="remove"
      status={sync.removeStatus}
      message={sync.lastRemoveMessage}
      at={sync.lastRemovedAt}
      size={size}
    />
  </>
);

export const AutoSyncOff = ({ size }: { size?: StatusSize }) => (
  <Badge
    tone="outline"
    icon={BanIcon}
    size={size}
    collapse
    reason="Changes to the source aren't synced until you turn auto-sync back on."
    data-row-interactive
  >
    自动同步已关闭
  </Badge>
);

export type SyncDialogKind = "import" | "remove" | "delete";

export const useSyncActions = (projectId: string) => {
  const adapter = useV4Adapter("secrets");
  const trigger = adapter.useTriggerSecretSync();
  const update = adapter.useUpdateSecretSync();
  const { data: options } = adapter.useSecretSyncOptions();
  const blockFor = useSyncBlock(projectId);
  const optionOf = (sync: TSecretSync) =>
    options?.find((option) => option.destination === sync.destination);

  const triggerSync = async (sync: TSecretSync) => {
    try {
      await trigger.mutateAsync({ syncId: sync.id, destination: sync.destination, projectId });
    } catch (error) {
      failed(`Couldn't start a sync for ${sync.name}`, error);
      return;
    }
    saved(`Sync started for ${sync.name}`);
  };

  const toggleAutoSync = async (sync: TSecretSync) => {
    const isAutoSyncEnabled = !sync.isAutoSyncEnabled;
    try {
      await update.mutateAsync({
        syncId: sync.id,
        destination: sync.destination,
        isAutoSyncEnabled,
        projectId
      });
    } catch (error) {
      failed(`Couldn't ${isAutoSyncEnabled ? "turn on" : "turn off"} auto-sync`, error);
      return;
    }
    saved(`Auto-sync ${isAutoSyncEnabled ? "on" : "off"} for ${sync.name}`);
  };

  const importBlock = (sync: TSecretSync) =>
    optionOf(sync) && !optionOf(sync)?.canImportSecrets
      ? `${destinationNameOf(sync.destination)} doesn't support importing secrets`
      : blockFor(sync, ProjectPermissionSecretSyncActions.ImportSecrets);

  const removeBlock = (sync: TSecretSync) =>
    optionOf(sync) && !optionOf(sync)?.canRemoveSecretsOnDeletion
      ? `${destinationNameOf(sync.destination)} doesn't support removing synced secrets`
      : blockFor(sync, ProjectPermissionSecretSyncActions.RemoveSecrets);

  return {
    triggerSync,
    toggleAutoSync,
    blockFor,
    importBlock,
    removeBlock,
    canRemoveOnDelete: (sync: TSecretSync) => Boolean(optionOf(sync)?.canRemoveSecretsOnDeletion)
  };
};

export type SyncActions = ReturnType<typeof useSyncActions>;

const copySyncId = async (sync: TSecretSync) => {
  if (await copyText(sync.id)) toast({ tone: "ok", title: "同步 ID 已复制到剪贴板" });
};

export const SyncMenuItems = ({
  sync,
  actions,
  onOpen
}: {
  sync: TSecretSync;
  actions: SyncActions;
  onOpen: (kind: SyncDialogKind) => void;
}) => (
  <>
    <DropdownMenuItem onSelect={() => copySyncId(sync)}>
      <Icon name="copy" />
      复制同步 ID
    </DropdownMenuItem>
    <DropdownMenuItem disabledReason={actions.importBlock(sync)} onSelect={() => onOpen("import")}>
      <Icon name="download" />
      导入密钥
    </DropdownMenuItem>
    <DropdownMenuItem disabledReason={actions.removeBlock(sync)} onSelect={() => onOpen("remove")}>
      <Icon icon={EraserIcon} />
      移除已同步的密钥
    </DropdownMenuItem>
    <DropdownMenuItem
      disabledReason={actions.blockFor(sync, ProjectPermissionSecretSyncActions.Edit)}
      onSelect={() => actions.toggleAutoSync(sync)}
    >
      <Icon name={sync.isAutoSyncEnabled ? "x" : "sync"} />
      {sync.isAutoSyncEnabled ? "关闭自动同步" : "开启自动同步"}
    </DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem
      variant="destructive"
      disabledReason={actions.blockFor(sync, ProjectPermissionSecretSyncActions.Delete)}
      onSelect={() => onOpen("delete")}
    >
      <Icon name="trash" />
      删除同步
    </DropdownMenuItem>
  </>
);

const ImportDialog = ({
  sync,
  projectId,
  onClose
}: {
  sync: TSecretSync;
  projectId: string;
  onClose: () => void;
}) => {
  const run = useV4Adapter("secrets").useImportSecretSyncSecrets();
  const [behavior, setBehavior] = useState<SecretSyncImportBehavior>();
  const [pending, setPending] = useState(false);
  const name = destinationNameOf(sync.destination);
  const source = importSourceOf(sync);
  const submit = async () => {
    if (!behavior) return;
    setPending(true);
    try {
      await run.mutateAsync({
        syncId: sync.id,
        destination: sync.destination,
        importBehavior: behavior,
        projectId
      });
    } catch (error) {
      failed(`Couldn't start importing from ${name}`, error);
      setPending(false);
      return;
    }
    saved(`Importing secrets from ${name}`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`确定要从 ${name} 导入密钥吗？`}</DialogTitle>
        </DialogHeader>
        <DetailGroup>
          <Detail>
            <DetailLabel>{`来自 ${name}`}</DetailLabel>
            <DetailValue>
              <Stack gap={2}>
                <span>{source.primaryText}</span>
                {source.secondaryText && <SmallText muted>{source.secondaryText}</SmallText>}
              </Stack>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>至 Infisical</DetailLabel>
            <DetailValue>
              <Stack gap={2}>
                <span>{sync.folder?.path ?? "源文件夹已删除"}</span>
                {sync.environment && <SmallText muted>{sync.environment.name}</SmallText>}
              </Stack>
            </DetailValue>
          </Detail>
        </DetailGroup>
        <Select
          label="导入行为"
          aria-label="导入行为"
          placeholder="选择行为..."
          value={behavior ?? ""}
          onValueChange={(value) => setBehavior(value as SecretSyncImportBehavior)}
          options={Object.values(SecretSyncImportBehavior).map((value) => {
            const details = SECRET_SYNC_IMPORT_BEHAVIOR_MAP[value](name);
            return {
              value,
              label:
                value === SecretSyncImportBehavior.PrioritizeSource
                  ? "优先使用 Infisical 值"
                  : `优先使用 ${name} 值`,
              description: details.description
            };
          })}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            loading={pending}
            disabledReason={behavior ? undefined : "Select an import behavior"}
            onClick={submit}
          >
            导入密钥
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const RemoveDialog = ({
  sync,
  projectId,
  onClose
}: {
  sync: TSecretSync;
  projectId: string;
  onClose: () => void;
}) => {
  const run = useV4Adapter("secrets").useRemoveSecretSyncSecrets();
  const [pending, setPending] = useState(false);
  const name = destinationNameOf(sync.destination);
  const submit = async () => {
    setPending(true);
    try {
      await run.mutateAsync({ syncId: sync.id, destination: sync.destination, projectId });
    } catch (error) {
      failed(`Couldn't start removing secrets from ${name}`, error);
      setPending(false);
      return;
    }
    saved(`Removing synced secrets from ${name}`);
    onClose();
  };
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" icon="alert" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要从 ${name} 中移除已同步的密钥吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            此同步写入目标位置的所有密钥都将在目标处删除。Infisical 中的密钥将保持不变。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            移除密钥
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const DeleteDialog = ({
  sync,
  projectId,
  canRemoveSecrets,
  onClose,
  onDeleted
}: {
  sync: TSecretSync;
  projectId: string;
  canRemoveSecrets: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const run = useV4Adapter("secrets").useDeleteSecretSync();
  const [removeSecrets, setRemoveSecrets] = useState(false);
  const [pending, setPending] = useState(false);
  const name = destinationNameOf(sync.destination);
  const submit = async () => {
    setPending(true);
    try {
      await run.mutateAsync({
        syncId: sync.id,
        destination: sync.destination,
        removeSecrets,
        projectId
      });
    } catch (error) {
      failed(`Couldn't delete ${sync.name}`, error);
      setPending(false);
      return;
    }
    saved(`Deleted ${sync.name}`);
    onClose();
    onDeleted?.();
  };
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${sync.name}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            密钥将停止同步到 {name}。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        {canRemoveSecrets && (
          <Switch
            layout="row"
            label="移除已同步的密钥"
            description={`同时删除此同步写入 ${name} 的密钥。`}
            checked={removeSecrets}
            onCheckedChange={setRemoveSecrets}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            删除同步
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const SyncDialog = ({
  dialog,
  projectId,
  actions,
  onClose,
  onDeleted
}: {
  dialog?: { kind: SyncDialogKind; sync: TSecretSync };
  projectId: string;
  actions: SyncActions;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  if (!dialog) return null;
  const { kind, sync } = dialog;
  if (kind === "import")
    return <ImportDialog sync={sync} projectId={projectId} onClose={onClose} />;
  if (kind === "remove")
    return <RemoveDialog sync={sync} projectId={projectId} onClose={onClose} />;
  return (
    <DeleteDialog
      sync={sync}
      projectId={projectId}
      canRemoveSecrets={actions.canRemoveOnDelete(sync)}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
};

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
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { BanIcon, EraserIcon, ToggleLeftIcon, ToggleRightIcon } from "lucide-react";

import { getPaloAltoNetworksProfileLabel, getPkiSyncFailureMessage } from "@app/helpers/pkiSyncs";
import { PkiSync, PkiSyncStatus } from "@app/hooks/api/pkiSyncs/enums";
import type {
  TPaloAltoNetworksSslTlsProfilePkiSync,
  TPkiSync,
  TPkiSyncRemovalOptions
} from "@app/hooks/api/pkiSyncs/types";

import { formatDateTime } from "../../../access/roles";
import { failed, saved } from "../../../access/toast";
import { RESTRICTED } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import {
  destinationNameOf,
  type PkiSyncPermissions,
  usePkiSyncOption,
  usePkiSyncPermissions
} from "./shared";

type SyncState = PkiSyncStatus | "never";

export const SYNC_STATE: Record<
  SyncState,
  {
    label: string;
    tone: "neutral" | "ok" | "bad";
    icon: "clock" | "check-c" | "alert";
    order: number;
  }
> = {
  [PkiSyncStatus.Failed]: { label: "同步失败", tone: "bad", icon: "alert", order: 0 },
  [PkiSyncStatus.Pending]: { label: "排队中", tone: "neutral", icon: "clock", order: 1 },
  [PkiSyncStatus.Running]: { label: "同步中", tone: "neutral", icon: "clock", order: 1 },
  [PkiSyncStatus.Succeeded]: { label: "已同步", tone: "ok", icon: "check-c", order: 2 },
  never: { label: "未同步", tone: "neutral", icon: "clock", order: 3 }
};

export const syncStateOf = (sync: TPkiSync): SyncState => sync.syncStatus ?? "never";

type BadgeSize = "sm" | "control-sm";

const BADGE_TONES = { neutral: "outline", ok: "ok", bad: "bad" } as const;

export const SyncStatus = ({ sync, badge }: { sync: TPkiSync; badge?: BadgeSize }) => {
  const state = SYNC_STATE[syncStateOf(sync)];
  const failure = getPkiSyncFailureMessage(sync.syncStatus, sync.lastSyncMessage);
  const running = sync.syncStatus === PkiSyncStatus.Running;
  let status = running ? (
    <StatusText loading tabIndex={0}>
      {state.label}
    </StatusText>
  ) : (
    <StatusText tone={state.tone} icon={state.icon} tabIndex={0}>
      {state.label}
    </StatusText>
  );
  if (badge)
    status = (
      <Badge
        tone={BADGE_TONES[state.tone]}
        icon={running ? "sync" : state.icon}
        size={badge}
        collapse={badge === "control-sm"}
        tabIndex={0}
      >
        {state.label}
      </Badge>
    );
  const settled =
    sync.syncStatus === PkiSyncStatus.Succeeded || sync.syncStatus === PkiSyncStatus.Failed;
  if (!sync.syncStatus) {
    return (
      <Tooltip content="此同步尚未运行，因此尚未向目标推送任何内容。">
        {status}
      </Tooltip>
    );
  }
  if (!settled || (!sync.lastSyncedAt && !failure)) return status;
  return (
    <Tooltip
      side="left"
      content={
        <Stack gap={8}>
          {sync.lastSyncedAt && (
            <span>上次同步 {formatDateTime(String(sync.lastSyncedAt))}</span>
          )}
          {failure && <span style={{ whiteSpace: "pre-wrap" }}>{failure}</span>}
        </Stack>
      }
    >
      {status}
    </Tooltip>
  );
};

const JOB_LABELS = {
  import: {
    running: "Importing certificates",
    failed: "Import failed",
    done: "Certificates imported"
  },
  remove: {
    running: "Removing certificates",
    failed: "Removal failed",
    done: "Certificates removed"
  }
};

const JobStatus = ({
  kind,
  status,
  message,
  at,
  badge
}: {
  kind: "import" | "remove";
  status: PkiSyncStatus | null;
  message: string | null;
  at: string | null;
  badge?: BadgeSize;
}) => {
  if (!status) return null;
  const labels = JOB_LABELS[kind];
  if (status === PkiSyncStatus.Succeeded) {
    if (!at || Date.now() - new Date(at).getTime() > 15_000) return null;
    return badge ? (
      <Badge tone="ok" icon="check-c" size={badge} collapse>
        {labels.done}
      </Badge>
    ) : (
      <StatusText tone="ok" icon="check-c">
        {labels.done}
      </StatusText>
    );
  }
  if (status === PkiSyncStatus.Failed)
    return (
      <Tooltip
        side="left"
        content={
          <span style={{ whiteSpace: "pre-wrap" }}>
            {getPkiSyncFailureMessage(status, message) ?? labels.failed}
          </span>
        }
      >
        {badge ? (
          <Badge tone="bad" icon="alert" size={badge} collapse tabIndex={0}>
            {labels.failed}
          </Badge>
        ) : (
          <StatusText tone="bad" icon="alert" tabIndex={0} data-row-interactive>
            {labels.failed}
          </StatusText>
        )}
      </Tooltip>
    );
  return badge ? (
    <Badge tone="outline" icon="sync" size={badge} collapse>
      {labels.running}
    </Badge>
  ) : (
    <StatusText loading>{labels.running}</StatusText>
  );
};

export const SyncJobs = ({
  sync,
  canImport,
  badge
}: {
  sync: TPkiSync;
  canImport?: boolean;
  badge?: BadgeSize;
}) => (
  <>
    {canImport !== false && (
      <JobStatus
        kind="import"
        status={sync.importStatus}
        message={sync.lastImportMessage}
        at={sync.lastImportedAt}
        badge={badge}
      />
    )}
    <JobStatus
      kind="remove"
      status={sync.removeStatus}
      message={sync.lastRemoveMessage}
      at={sync.lastRemovedAt}
      badge={badge}
    />
  </>
);

export const AutoSyncOff = ({ badge }: { badge?: BadgeSize }) => (
  <Badge
    tone="outline"
    icon={BanIcon}
    size={badge}
    collapse
    reason="Certificate changes aren't synced to the destination until you turn auto-sync back on."
    data-row-interactive
  >
    自动同步已关闭
  </Badge>
);

export const usePkiSyncActions = () => {
  const adapter = useV4Adapter("pkiSyncs");
  const trigger = adapter.useTriggerSync();
  const update = adapter.useUpdateSync();

  const triggerSync = async (sync: TPkiSync) => {
    try {
      await trigger.mutateAsync({
        syncId: sync.id,
        destination: sync.destination,
        projectId: sync.projectId
      });
    } catch (error) {
      failed(`Couldn't start a sync for ${sync.name}`, error);
      return;
    }
    saved(`Sync queued for ${sync.name}`);
  };

  const toggleAutoSync = async (sync: TPkiSync) => {
    const isAutoSyncEnabled = !sync.isAutoSyncEnabled;
    try {
      await update.mutateAsync({
        syncId: sync.id,
        projectId: sync.projectId,
        destination: sync.destination,
        isAutoSyncEnabled
      });
    } catch (error) {
      failed(`Couldn't turn ${isAutoSyncEnabled ? "on" : "off"} auto-sync`, error);
      return;
    }
    saved(`Auto-sync ${isAutoSyncEnabled ? "on" : "off"} for ${sync.name}`);
  };

  return { triggerSync, toggleAutoSync, isToggling: update.isPending };
};

export type PkiSyncDialogKind = "import" | "remove" | "delete";

export const PkiSyncMenuItems = ({
  sync,
  permissions,
  onOpen,
  onToggleAutoSync,
  onCopyId
}: {
  sync: TPkiSync;
  permissions: PkiSyncPermissions;
  onOpen: (kind: PkiSyncDialogKind) => void;
  onToggleAutoSync: () => void;
  onCopyId: () => void;
}) => {
  const { syncOption } = usePkiSyncOption(sync.destination);
  const name = destinationNameOf(sync.destination);
  return (
    <>
      <DropdownMenuItem onSelect={onCopyId}>
        <Icon name="copy" />
        复制同步 ID
      </DropdownMenuItem>
      {syncOption?.canImportCertificates && (
        <DropdownMenuItem
          disabledReason={permissions.canImportCertificates ? undefined : RESTRICTED}
          onSelect={() => onOpen("import")}
        >
          <Icon name="download" />
          从以下来源导入证书 {name}
        </DropdownMenuItem>
      )}
      {syncOption?.canRemoveCertificates && (
        <DropdownMenuItem
          disabledReason={permissions.canRemoveCertificates ? undefined : RESTRICTED}
          onSelect={() => onOpen("remove")}
        >
          <Icon icon={EraserIcon} />
          移除已同步的证书
        </DropdownMenuItem>
      )}
      <DropdownMenuItem
        disabledReason={permissions.canEdit ? undefined : RESTRICTED}
        onSelect={onToggleAutoSync}
      >
        <Icon icon={sync.isAutoSyncEnabled ? ToggleLeftIcon : ToggleRightIcon} />
        {sync.isAutoSyncEnabled ? "关闭自动同步" : "开启自动同步"}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        variant="destructive"
        disabledReason={permissions.canDelete ? undefined : RESTRICTED}
        onSelect={() => onOpen("delete")}
      >
        <Icon name="trash" />
        删除同步
      </DropdownMenuItem>
    </>
  );
};

export const hasPkiSyncRemovalOptions = (destination: PkiSync) =>
  destination === PkiSync.PaloAltoNetworksSslTlsProfile;

export const arePkiSyncRemovalOptionsComplete = (
  destination: PkiSync,
  { remainingCertificateCount }: { remainingCertificateCount: number },
  value: TPkiSyncRemovalOptions
) =>
  destination !== PkiSync.PaloAltoNetworksSslTlsProfile ||
  remainingCertificateCount > 0 ||
  Boolean(value.replacementCertificateName);

const PaloAltoReplacementField = ({
  sync,
  value,
  onChange
}: {
  sync: TPaloAltoNetworksSslTlsProfilePkiSync;
  value: TPkiSyncRemovalOptions;
  onChange: (value: TPkiSyncRemovalOptions) => void;
}) => {
  const adapter = useV4Adapter("pkiSyncs");
  const { destinationConfig } = sync;
  const { data: certificates = [], isPending } = adapter.usePaloAltoCertificates(
    sync.connection.id,
    destinationConfig.template
  );
  const { data: syncCertificates, isPending: syncPending } = adapter.useSyncCertificates(sync.id, {
    limit: 100
  });
  const syncNames = new Set(
    syncCertificates?.certificates.map((entry) => entry.externalIdentifier)
  );
  const options = certificates.filter(
    (certificate) =>
      (certificate.vsys === null ||
        certificate.vsys === destinationConfig.sslTlsServiceProfileVsys) &&
      !(certificate.vsys === null && syncNames.has(certificate.name))
  );
  return (
    <Field
      label="替换证书"
      description="SSL/TLS 服务配置文件不能没有证书。请选择要切换到的证书。"
    >
      <Combobox
        label="替换证书"
        loading={isPending || syncPending}
        value={(value.replacementCertificateName as string | undefined) ?? ""}
        placeholder="选择设备上的证书"
        options={options.map((certificate) => ({
          value: certificate.name,
          label: getPaloAltoNetworksProfileLabel(certificate)
        }))}
        onValueChange={(next) =>
          onChange({ ...value, replacementCertificateName: next || undefined })
        }
      />
    </Field>
  );
};

export const PkiSyncRemovalOptionsFields = ({
  sync,
  value,
  onChange
}: {
  sync: TPkiSync;
  value: TPkiSyncRemovalOptions;
  onChange: (value: TPkiSyncRemovalOptions) => void;
}) =>
  sync.destination === PkiSync.PaloAltoNetworksSslTlsProfile ? (
    <PaloAltoReplacementField sync={sync} value={value} onChange={onChange} />
  ) : null;

export const PkiSyncDialog = ({
  dialog,
  onClose,
  onDeleted
}: {
  dialog?: { kind: PkiSyncDialogKind; sync: TPkiSync };
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const adapter = useV4Adapter("pkiSyncs");
  const remove = adapter.useDeleteSync();
  const importCertificates = adapter.useTriggerImport();
  const removeCertificates = adapter.useTriggerRemove();
  const [pending, setPending] = useState(false);
  const [removalOptions, setRemovalOptions] = useState<TPkiSyncRemovalOptions>({});
  const sync = dialog?.sync;
  const name = sync ? destinationNameOf(sync.destination) : "";
  const close = () => {
    setRemovalOptions({});
    onClose();
  };

  const run = async (action: () => Promise<unknown>, failure: string, success: string) => {
    setPending(true);
    try {
      await action();
    } catch (error) {
      failed(failure, error);
      return false;
    } finally {
      setPending(false);
    }
    saved(success);
    close();
    return true;
  };

  return (
    <>
      <AlertDialog open={dialog?.kind === "delete"} onOpenChange={(next) => !next && close()}>
        <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除 ${sync?.name ?? "sync"}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除该 {name} 证书同步。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!sync) return;
                const done = await run(
                  () =>
                    remove.mutateAsync({
                      syncId: sync.id,
                      projectId: sync.projectId,
                      destination: sync.destination
                    }),
                  `Couldn't delete ${sync.name}`,
                  `${sync.name} deleted`
                );
                if (done) onDeleted?.();
              }}
            >
              删除同步
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={dialog?.kind === "import"} onOpenChange={(next) => !next && close()}>
        <AlertDialogContent pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>从以下来源导入证书 {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Infisical 将检索以下位置中的证书 {name} 并使其在此处可用。仅处理尚未导入的证书。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (!sync) return;
                run(
                  () =>
                    importCertificates.mutateAsync({
                      syncId: sync.id,
                      destination: sync.destination,
                      projectId: sync.projectId
                    }),
                  `Couldn't import certificates from ${name}`,
                  `Certificate import started for ${sync.name}`
                );
              }}
            >
              导入证书
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={dialog?.kind === "remove"} onOpenChange={(next) => !next && close()}>
        <AlertDialogContent tone="danger" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>移除已同步的证书，目标为 {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              这将删除同步已添加到以下目标的证书： {name}。通过其他方式添加到该处的证书将予以保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          {sync && hasPkiSyncRemovalOptions(sync.destination) && (
            <PkiSyncRemovalOptionsFields
              sync={sync}
              value={removalOptions}
              onChange={setRemovalOptions}
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                if (!sync) return;
                run(
                  () =>
                    removeCertificates.mutateAsync({
                      syncId: sync.id,
                      destination: sync.destination,
                      projectId: sync.projectId,
                      ...(hasPkiSyncRemovalOptions(sync.destination) ? { removalOptions } : {})
                    }),
                  `Couldn't remove certificates from ${name}`,
                  `Certificate removal started for ${sync.name}`
                );
              }}
            >
              移除证书
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export { usePkiSyncPermissions };

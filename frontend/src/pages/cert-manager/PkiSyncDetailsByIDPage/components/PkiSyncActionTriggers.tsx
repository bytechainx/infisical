import { useCallback } from "react";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  EraserIcon,
  InfoIcon,
  PencilIcon,
  RefreshCwIcon,
  StethoscopeIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  Trash2Icon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  DeletePkiSyncModal,
  PkiSyncImportCertificatesModal,
  PkiSyncRemoveCertificatesModal
} from "@app/components/pki-syncs";
import { notifyUnhandledHostCommandError } from "@app/components/pki-syncs/forms/hostCommandErrors";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PKI_SYNC_MAP } from "@app/helpers/pkiSyncs";
import { usePopUp, useToggle } from "@app/hooks";
import {
  PkiSyncStatus,
  TPkiSync,
  usePkiSyncOption,
  usePkiSyncPermissions,
  useRunPkiSyncHealthCheck,
  useTriggerPkiSyncSyncCertificates,
  useUpdatePkiSync
} from "@app/hooks/api/pkiSyncs";

type Props = {
  pkiSync: TPkiSync;
  onEdit: () => void;
  onDelete: () => void;
};

export const PkiSyncActionTriggers = ({ pkiSync, onEdit, onDelete }: Props) => {
  const { destination, projectId, id } = pkiSync;

  const {
    canEdit: canEditSync,
    canDelete: canDeleteSync,
    canTriggerSync,
    canImportCertificates,
    canRemoveCertificates
  } = usePkiSyncPermissions(pkiSync);
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "importCertificates",
    "removeCertificates",
    "deleteSync"
  ] as const);

  const [isIdCopied, setIsIdCopied] = useToggle(false);

  const hasHealthCheckCommand = Boolean(
    (pkiSync.syncOptions as { healthCheckCommand?: string })?.healthCheckCommand
  );
  const triggerSyncMutation = useTriggerPkiSyncSyncCertificates();
  const runHealthCheckMutation = useRunPkiSyncHealthCheck();
  const updatePkiSyncMutation = useUpdatePkiSync();

  const { syncOption } = usePkiSyncOption(destination);

  const destinationName = PKI_SYNC_MAP[destination].name;

  const handleCopyId = useCallback(async () => {
    if (!(await copyToClipboardOrNotify(pkiSync.id))) return;
    setIsIdCopied.on();
    createNotification({
      text: "PKI 同步 ID 已复制到剪贴板",
      type: "info"
    });

    setTimeout(() => setIsIdCopied.off(), 2000);
  }, [pkiSync.id, setIsIdCopied]);

  const handleTriggerSync = useCallback(async () => {
    await triggerSyncMutation.mutateAsync({
      syncId: id,
      destination,
      projectId
    });
    createNotification({
      text: "PKI 同步任务已成功加入队列",
      type: "success"
    });
  }, [triggerSyncMutation, id, destination, projectId]);

  const handleRunHealthCheck = useCallback(async () => {
    try {
      const result = await runHealthCheckMutation.mutateAsync({
        syncId: id,
        destination,
        projectId
      });
      const passed = result.status === PkiSyncStatus.Succeeded;
      createNotification({
        title: passed ? "健康检查通过" : "健康检查失败",
        text:
          result.output || result.failureDetail || result.message || "主机未返回输出。",
        type: passed ? "success" : "error"
      });
    } catch (error) {
      notifyUnhandledHostCommandError(error, "Could not run the health check");
    }
  }, [runHealthCheckMutation, id, destination, projectId]);

  const handleToggleAutoSync = useCallback(async () => {
    await updatePkiSyncMutation.mutateAsync({
      syncId: id,
      projectId,
      destination,
      isAutoSyncEnabled: !pkiSync.isAutoSyncEnabled
    });
    createNotification({
      text: `自动同步 ${pkiSync.isAutoSyncEnabled ? "disabled" : "enabled"} 成功`,
      type: "success"
    });
  }, [updatePkiSyncMutation, id, projectId, destination, pkiSync.isAutoSyncEnabled]);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton variant="ghost" size="xs" aria-label="同步选项">
            <EllipsisIcon />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit} isDisabled={!canEditSync}>
            <PencilIcon />
            编辑同步
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleTriggerSync} isDisabled={!canTriggerSync}>
            <RefreshCwIcon />
            触发同步
          </DropdownMenuItem>
          {syncOption?.canRunHealthCheckCommand && hasHealthCheckCommand && (
            <DropdownMenuItem
              onClick={handleRunHealthCheck}
              isDisabled={!canTriggerSync || runHealthCheckMutation.isPending}
            >
              <StethoscopeIcon />
              运行健康检查
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleCopyId();
            }}
          >
            {isIdCopied ? <CheckIcon /> : <CopyIcon />}
            复制同步 ID
          </DropdownMenuItem>
          {syncOption?.canImportCertificates && (
            <DropdownMenuItem
              onClick={() => handlePopUpOpen("importCertificates")}
              isDisabled={!canImportCertificates}
            >
              <DownloadIcon />
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex h-full w-full items-center justify-between gap-1">
                    <span>导入证书</span>
                    <InfoIcon className="size-3.5 text-muted" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={14}>
                  从此来源导入证书： {destinationName} 目标位置导入 Infisical。
                </TooltipContent>
              </Tooltip>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() => handlePopUpOpen("removeCertificates")}
            isDisabled={!canRemoveCertificates}
          >
            <EraserIcon />
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex h-full w-full items-center justify-between gap-1">
                  <span>移除证书</span>
                  <InfoIcon className="ml-0.5 size-3.5 text-muted" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={14}>
                从此目标移除由 Infisical 同步的证书 {destinationName} 目标位置。
              </TooltipContent>
            </Tooltip>
          </DropdownMenuItem>
          <DropdownMenuItem
            isDisabled={!canEditSync || updatePkiSyncMutation.isPending}
            onClick={handleToggleAutoSync}
          >
            {pkiSync.isAutoSyncEnabled ? <ToggleLeftIcon /> : <ToggleRightIcon />}
            {pkiSync.isAutoSyncEnabled ? "禁用" : "启用"} 自动同步
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            isDisabled={!canDeleteSync}
            onClick={() => handlePopUpOpen("deleteSync")}
            variant="danger"
          >
            <Trash2Icon />
            删除同步
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {syncOption?.canImportCertificates && (
        <PkiSyncImportCertificatesModal
          onOpenChange={(isOpen) => handlePopUpToggle("importCertificates", isOpen)}
          isOpen={popUp.importCertificates.isOpen}
          pkiSync={pkiSync}
        />
      )}
      {syncOption?.canRemoveCertificates && (
        <PkiSyncRemoveCertificatesModal
          onOpenChange={(isOpen) => handlePopUpToggle("removeCertificates", isOpen)}
          isOpen={popUp.removeCertificates.isOpen}
          pkiSync={pkiSync}
        />
      )}
      <DeletePkiSyncModal
        onOpenChange={(isOpen) => handlePopUpToggle("deleteSync", isOpen)}
        isOpen={popUp.deleteSync.isOpen}
        pkiSync={pkiSync}
        onComplete={onDelete}
      />
    </>
  );
};

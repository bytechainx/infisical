import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  EraserIcon,
  InfoIcon,
  PencilIcon,
  RefreshCwIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  Trash2Icon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  DeleteSecretSyncModal,
  SecretSyncImportSecretsModal,
  SecretSyncRemoveSecretsModal
} from "@app/components/secret-syncs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import { ProjectPermissionSecretSyncActions } from "@app/context/ProjectPermissionContext/types";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import { usePopUp, useToggle } from "@app/hooks";
import {
  TSecretSync,
  useSecretSyncOption,
  useTriggerSecretSyncSyncSecrets,
  useUpdateSecretSync
} from "@app/hooks/api/secretSyncs";
import { getSecretSyncPermissionSubject } from "@app/lib/fn/permission";
import { IntegrationsListPageTabs } from "@app/types/integrations";

type Props = {
  secretSync: TSecretSync;
  onEdit: () => void;
};

export const SecretSyncActionTriggers = ({ secretSync, onEdit }: Props) => {
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "importSecrets",
    "removeSecrets",
    "deleteSync"
  ] as const);

  const navigate = useNavigate();

  const triggerSyncSecrets = useTriggerSecretSyncSyncSecrets();
  const updateSync = useUpdateSecretSync();

  const { destination } = secretSync;
  const { currentOrg } = useOrganization();

  const destinationName = SECRET_SYNC_MAP[destination].name;
  const { syncOption } = useSecretSyncOption(destination);

  const [isIdCopied, setIsIdCopied] = useToggle(false);

  const handleCopyId = useCallback(async () => {
    if (!(await copyToClipboardOrNotify(secretSync.id))) return;
    setIsIdCopied.on();
    createNotification({
      text: "密钥同步 ID 已复制到剪贴板",
      type: "info"
    });

    setTimeout(() => setIsIdCopied.off(), 2000);
  }, [isIdCopied]);

  const handleToggleEnableSync = async () => {
    const isAutoSyncEnabled = !secretSync.isAutoSyncEnabled;

    await updateSync.mutateAsync({
      syncId: secretSync.id,
      destination: secretSync.destination,
      isAutoSyncEnabled,
      projectId: secretSync.projectId
    });

    createNotification({
      text: `已成功为 ${destinationName} 同步 ${isAutoSyncEnabled ? "enabled" : "disabled"} 自动同步`,
      type: "success"
    });
  };

  const handleTriggerSync = async () => {
    await triggerSyncSecrets.mutateAsync({
      syncId: secretSync.id,
      destination: secretSync.destination,
      projectId: secretSync.projectId
    });

    createNotification({
      text: `已成功触发 ${destinationName} 同步`,
      type: "success"
    });
  };

  const permissionSubject = getSecretSyncPermissionSubject(secretSync);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton variant="ghost" size="xs" aria-label="同步选项">
            <EllipsisIcon />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <ProjectPermissionCan I={ProjectPermissionSecretSyncActions.Edit} a={permissionSubject}>
            {(isAllowed: boolean) => (
              <DropdownMenuItem onClick={onEdit} isDisabled={!isAllowed}>
                <PencilIcon />
                编辑同步
              </DropdownMenuItem>
            )}
          </ProjectPermissionCan>
          <ProjectPermissionCan
            I={ProjectPermissionSecretSyncActions.SyncSecrets}
            a={permissionSubject}
          >
            {(isAllowed: boolean) => (
              <DropdownMenuItem onClick={handleTriggerSync} isDisabled={!isAllowed}>
                <RefreshCwIcon />
                触发同步
              </DropdownMenuItem>
            )}
          </ProjectPermissionCan>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleCopyId();
            }}
          >
            {isIdCopied ? <CheckIcon /> : <CopyIcon />}
            复制同步 ID
          </DropdownMenuItem>
          {syncOption?.canImportSecrets && (
            <ProjectPermissionCan
              I={ProjectPermissionSecretSyncActions.ImportSecrets}
              a={permissionSubject}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  onClick={() => handlePopUpOpen("importSecrets")}
                  isDisabled={!isAllowed}
                >
                  <DownloadIcon />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex h-full w-full items-center justify-between gap-1">
                        <span>导入密钥</span>
                        <InfoIcon className="size-3.5 text-muted" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="right" sideOffset={14}>
                      从此来源导入密钥 {destinationName} 目标位置导入 Infisical。
                    </TooltipContent>
                  </Tooltip>
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
          )}
          {syncOption?.canRemoveSecretsOnDeletion && (
            <ProjectPermissionCan
              I={ProjectPermissionSecretSyncActions.RemoveSecrets}
              a={permissionSubject}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  onClick={() => handlePopUpOpen("removeSecrets")}
                  isDisabled={!isAllowed}
                >
                  <EraserIcon />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex h-full w-full items-center justify-between gap-1">
                        <span>移除密钥</span>
                        <InfoIcon className="ml-0.5 size-3.5 text-muted" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="right" sideOffset={14}>
                      移除由 Infisical 同步的密钥，目标为 {destinationName} 目标位置。
                    </TooltipContent>
                  </Tooltip>
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
          )}
          <ProjectPermissionCan I={ProjectPermissionSecretSyncActions.Edit} a={permissionSubject}>
            {(isAllowed: boolean) => (
              <DropdownMenuItem isDisabled={!isAllowed} onClick={handleToggleEnableSync}>
                {secretSync.isAutoSyncEnabled ? <ToggleLeftIcon /> : <ToggleRightIcon />}
                {secretSync.isAutoSyncEnabled ? "禁用" : "启用"} 自动同步
              </DropdownMenuItem>
            )}
          </ProjectPermissionCan>
          <ProjectPermissionCan I={ProjectPermissionSecretSyncActions.Delete} a={permissionSubject}>
            {(isAllowed: boolean) => (
              <DropdownMenuItem
                isDisabled={!isAllowed}
                onClick={() => handlePopUpOpen("deleteSync")}
                variant="danger"
              >
                <Trash2Icon />
                删除同步
              </DropdownMenuItem>
            )}
          </ProjectPermissionCan>
        </DropdownMenuContent>
      </DropdownMenu>
      <SecretSyncImportSecretsModal
        onOpenChange={(isOpen) => handlePopUpToggle("importSecrets", isOpen)}
        isOpen={popUp.importSecrets.isOpen}
        secretSync={secretSync}
      />
      <SecretSyncRemoveSecretsModal
        onOpenChange={(isOpen) => handlePopUpToggle("removeSecrets", isOpen)}
        isOpen={popUp.removeSecrets.isOpen}
        secretSync={secretSync}
      />
      <DeleteSecretSyncModal
        onOpenChange={(isOpen) => handlePopUpToggle("deleteSync", isOpen)}
        isOpen={popUp.deleteSync.isOpen}
        secretSync={secretSync}
        onComplete={() =>
          navigate({
            to: ROUTE_PATHS.SecretManager.IntegrationsListPage.path,
            params: {
              orgId: currentOrg.id,
              projectId: secretSync.projectId
            },
            search: {
              selectedTab: IntegrationsListPageTabs.SecretSyncs
            }
          })
        }
      />
    </>
  );
};

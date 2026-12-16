import { useCallback } from "react";
import {
  AlertTriangleIcon,
  BanIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
  InfoIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  Trash2Icon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  SecretSyncImportStatusBadge,
  SecretSyncRemoveStatusBadge,
  SecretSyncStatusBadge
} from "@app/components/secret-syncs";
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  ProviderIcon,
  RowLink,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import { ProjectPermissionSecretSyncActions } from "@app/context/ProjectPermissionContext/types";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import { useToggle } from "@app/hooks";
import { SecretSyncStatus, TSecretSync, useSecretSyncOption } from "@app/hooks/api/secretSyncs";
import { getSecretSyncPermissionSubject } from "@app/lib/fn/permission";

import { SecretSyncDestinationCol } from "./SecretSyncDestinationCol";

type Props = {
  secretSync: TSecretSync;
  onDelete: (secretSync: TSecretSync) => void;
  onTriggerSyncSecrets: (secretSync: TSecretSync) => void;
  onTriggerImportSecrets: (secretSync: TSecretSync) => void;
  onTriggerRemoveSecrets: (secretSync: TSecretSync) => void;
  onToggleEnable: (secretSync: TSecretSync) => void;
};

const SecretSyncDestinationSourceCell = ({
  folderPath,
  environmentName,
  includeAllSubFolders
}: {
  folderPath: string;
  environmentName: string;
  includeAllSubFolders: boolean;
}) => {
  const displayPath = includeAllSubFolders ? `${folderPath.replace(/\/+$/, "")}/**` : folderPath;

  return (
    <TableCell className="max-w-0 min-w-32!">
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="w-fit max-w-full">
            <p className="truncate text-sm">{displayPath}</p>
            <p className="truncate text-xs leading-4 text-accent">{environmentName}</p>
          </div>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-2xl break-words">
          <p className="text-sm">{displayPath}</p>
          <p className="text-xs leading-3 text-accent">{environmentName}</p>
          {includeAllSubFolders && (
            <p className="mt-1 max-w-xs text-xs">
              此路径下每个文件夹中的密钥也会一并同步。
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TableCell>
  );
};

export const SecretSyncRow = ({
  secretSync,
  onDelete,
  onTriggerSyncSecrets,
  onTriggerImportSecrets,
  onTriggerRemoveSecrets,
  onToggleEnable
}: Props) => {
  const {
    id,
    folder,
    lastSyncMessage,
    destination,
    lastSyncedAt,
    environment,
    name,
    description,
    syncStatus,
    isAutoSyncEnabled,
    projectId,
    includeAllSubFolders
  } = secretSync;

  const { currentOrg } = useOrganization();
  const { syncOption } = useSecretSyncOption(destination);

  const destinationName = SECRET_SYNC_MAP[destination].name;

  const [isIdCopied, setIsIdCopied] = useToggle(false);

  const handleCopyId = useCallback(async () => {
    if (!(await copyToClipboardOrNotify(id))) return;
    setIsIdCopied.on();
    createNotification({
      text: "密钥同步 ID 已复制到剪贴板",
      type: "info"
    });

    setTimeout(() => setIsIdCopied.off(), 2000);
  }, [isIdCopied]);

  const destinationDetails = SECRET_SYNC_MAP[destination];

  const permissionSubject = getSecretSyncPermissionSubject(secretSync);

  return (
    <TableRow
      linked
      className={twMerge(
        "group h-12",
        syncStatus === SecretSyncStatus.Failed && "bg-danger/5 hover:bg-danger/10"
      )}
    >
      <TableCell>
        <ProviderIcon
          alt={`${destinationDetails.name} 同步`}
          icon={destinationDetails.image}
          className="min-w-[26px] object-contain"
        />
      </TableCell>
      <TableCell className="max-w-0 min-w-32!">
        <div>
          <div className="flex w-full items-center">
            <RowLink
              to={ROUTE_PATHS.SecretManager.SecretSyncDetailsByIDPage.path}
              params={{
                syncId: id,
                destination,
                projectId,
                orgId: currentOrg.id
              }}
            >
              {name}
            </RowLink>
            {description && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon className="ml-1 size-3 text-accent" />
                </TooltipTrigger>
                <TooltipContent>{description}</TooltipContent>
              </Tooltip>
            )}
          </div>
          <p className="truncate text-xs leading-4 text-accent">{destinationDetails.name}</p>
        </div>
      </TableCell>
      {folder && environment ? (
        <SecretSyncDestinationSourceCell
          folderPath={folder.path}
          environmentName={environment.name}
          includeAllSubFolders={includeAllSubFolders}
        />
      ) : (
        <TableCell>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="danger">
                <AlertTriangleIcon />
                <span>源文件夹已删除</span>
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              此同步的源位置已被删除。请配置新的源或移除此同步。
            </TooltipContent>
          </Tooltip>
        </TableCell>
      )}
      <SecretSyncDestinationCol secretSync={secretSync} />
      <TableCell>
        <div className="flex items-center gap-1">
          {syncStatus && (
            <span data-row-interactive>
              <SecretSyncStatusBadge
                status={syncStatus}
                lastSyncedAt={lastSyncedAt}
                lastSyncMessage={lastSyncMessage}
              />
            </span>
          )}
          {!isAutoSyncEnabled && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="neutral">
                  <BanIcon />
                  {!syncStatus && "自动同步已禁用"}
                </Badge>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                自动同步已禁用。源位置的变更将不会自动同步至目标位置。
              </TooltipContent>
            </Tooltip>
          )}
          <SecretSyncImportStatusBadge mini secretSync={secretSync} />
          <SecretSyncRemoveStatusBadge mini secretSync={secretSync} />
        </div>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger>
              <DropdownMenuTrigger asChild>
                <IconButton
                  variant="ghost"
                  size="xs"
                  aria-label="选项"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontalIcon />
                </IconButton>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>选项</TooltipContent>
          </Tooltip>
          <DropdownMenuContent sideOffset={2} align="end">
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleCopyId();
              }}
            >
              {isIdCopied ? <CheckIcon /> : <CopyIcon />}
              复制同步 ID
            </DropdownMenuItem>
            <ProjectPermissionCan
              I={ProjectPermissionSecretSyncActions.SyncSecrets}
              a={permissionSubject}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  isDisabled={!isAllowed}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onTriggerSyncSecrets(secretSync);
                  }}
                >
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <RefreshCwIcon />
                          触发同步
                        </span>
                        <InfoIcon className="size-3.5 text-label-secondary" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="left" sideOffset={20}>
                      手动触发此 {destinationName} 目标位置。
                    </TooltipContent>
                  </Tooltip>
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
            {syncOption?.canImportSecrets && (
              <ProjectPermissionCan
                I={ProjectPermissionSecretSyncActions.ImportSecrets}
                a={permissionSubject}
              >
                {(isAllowed: boolean) => (
                  <DropdownMenuItem
                    isDisabled={!isAllowed}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTriggerImportSecrets(secretSync);
                    }}
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <DownloadIcon />
                            导入密钥
                          </span>
                          <InfoIcon className="size-3.5 text-label-secondary" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="left" sideOffset={20}>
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
                    isDisabled={!isAllowed}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTriggerRemoveSecrets(secretSync);
                    }}
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <EraserIcon />
                            移除密钥
                          </span>
                          <InfoIcon className="size-3.5 text-label-secondary" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="left" sideOffset={20}>
                        移除由 Infisical 同步的密钥，目标为 {destinationName} 目标位置。
                      </TooltipContent>
                    </Tooltip>
                  </DropdownMenuItem>
                )}
              </ProjectPermissionCan>
            )}
            <ProjectPermissionCan I={ProjectPermissionSecretSyncActions.Edit} a={permissionSubject}>
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  isDisabled={!isAllowed}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleEnable(secretSync);
                  }}
                >
                  {isAutoSyncEnabled ? <ToggleLeftIcon /> : <ToggleRightIcon />}
                  {isAutoSyncEnabled ? "禁用" : "启用"} 自动同步
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
            <ProjectPermissionCan
              I={ProjectPermissionSecretSyncActions.Delete}
              a={permissionSubject}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  variant="danger"
                  isDisabled={!isAllowed}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onDelete(secretSync);
                  }}
                >
                  <Trash2Icon />
                  删除同步
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

import { useCallback } from "react";
import {
  BanIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
  InfoIcon,
  MoreHorizontalIcon,
  RotateCwIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  Trash2Icon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  PkiSyncImportStatusBadge,
  PkiSyncRemoveStatusBadge,
  PkiSyncStatusBadge
} from "@app/components/pki-syncs";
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
import { useProject } from "@app/context";
import { PKI_SYNC_MAP } from "@app/helpers/pkiSyncs";
import { getInstancePinningLink } from "@app/helpers/project";
import { useToggle } from "@app/hooks";
import {
  PkiSyncStatus,
  TPkiSync,
  usePkiSyncOption,
  usePkiSyncPermissions
} from "@app/hooks/api/pkiSyncs";

import { PkiSyncDestinationCol } from "./PkiSyncDestinationCol";

type Props = {
  pkiSync: TPkiSync;
  onDelete: (pkiSync: TPkiSync) => void;
  onTriggerSyncCertificates: (pkiSync: TPkiSync) => void;
  onTriggerImportCertificates: (pkiSync: TPkiSync) => void;
  onTriggerRemoveCertificates: (pkiSync: TPkiSync) => void;
  onToggleEnable: (pkiSync: TPkiSync) => void;
  applicationName?: string;
};

export const PkiSyncRow = ({
  pkiSync,
  onDelete,
  onTriggerSyncCertificates,
  onTriggerImportCertificates,
  onTriggerRemoveCertificates,
  onToggleEnable,
  applicationName
}: Props) => {
  const {
    id,
    lastSyncMessage,
    destination,
    lastSyncedAt,
    name,
    description,
    syncStatus,
    isAutoSyncEnabled,
    applicationId
  } = pkiSync;

  const { syncOption } = usePkiSyncOption(destination);

  const { currentProject } = useProject();
  const [isIdCopied, setIsIdCopied] = useToggle(false);

  const {
    canRead: canReadSync,
    canEdit: canEditSync,
    canDelete: canDeleteSync,
    canTriggerSync,
    canImportCertificates,
    canRemoveCertificates
  } = usePkiSyncPermissions(pkiSync);

  const handleCopyId = useCallback(async () => {
    if (!(await copyToClipboardOrNotify(id))) return;
    setIsIdCopied.on();
    createNotification({
      text: "PKI 同步 ID 已复制到剪贴板",
      type: "info"
    });

    setTimeout(() => setIsIdCopied.off(), 2000);
  }, [id, setIsIdCopied]);

  const destinationDetails = PKI_SYNC_MAP[destination];
  const destinationName = destinationDetails.name;

  return (
    <TableRow
      linked={canReadSync}
      className={twMerge(
        "group h-14 transition-colors duration-100 [&>td]:py-2",
        syncStatus === PkiSyncStatus.Failed && "bg-danger/5 hover:bg-danger/10",
        !canReadSync && "cursor-not-allowed"
      )}
      key={`sync-${id}`}
    >
      <TableCell>
        <ProviderIcon
          alt={`${destinationDetails.name} 同步`}
          icon={destinationDetails.image}
          className="w-5 min-w-5"
        />
      </TableCell>
      <TableCell className="max-w-0 min-w-32!">
        <div>
          <div className="flex w-full items-center">
            <RowLink
              {...getInstancePinningLink(
                currentProject.orgId,
                currentProject,
                `integrations/${id}`
              )!}
              search={(applicationName ? { applicationName } : undefined) as never}
              disabled={!canReadSync}
            >
              {name}
            </RowLink>
            {description && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon className="ml-1 size-3.5 text-muted" />
                </TooltipTrigger>
                <TooltipContent>{description}</TooltipContent>
              </Tooltip>
            )}
            {!applicationId && (
              <span className="ml-2 rounded bg-surface-active px-2 py-0.5 text-[10px] tracking-wide text-foreground-secondary uppercase">
                旧版
              </span>
            )}
          </div>
          <p className="truncate text-xs leading-4 text-label-secondary">
            {destinationDetails.name}
          </p>
        </div>
      </TableCell>
      <PkiSyncDestinationCol pkiSync={pkiSync} />
      <TableCell>
        <div className="flex items-center gap-1">
          {syncStatus ? (
            <PkiSyncStatusBadge
              status={syncStatus}
              lastSyncedAt={lastSyncedAt}
              lastSyncMessage={lastSyncMessage}
            />
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="neutral">未同步</Badge>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                此同步尚未运行。尚未向目标推送任何证书。
              </TooltipContent>
            </Tooltip>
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
                自动同步已禁用。此应用中的证书变更将不会自动同步至目标位置。
              </TooltipContent>
            </Tooltip>
          )}
          {syncOption?.canImportCertificates && <PkiSyncImportStatusBadge mini pkiSync={pkiSync} />}
          <PkiSyncRemoveStatusBadge mini pkiSync={pkiSync} />
        </div>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton variant="ghost" size="xs" aria-label="选项">
              <MoreHorizontalIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent sideOffset={2} align="end">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                handleCopyId();
              }}
            >
              {isIdCopied ? <CheckIcon /> : <CopyIcon />}
              复制同步 ID
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onTriggerSyncCertificates(pkiSync);
              }}
              isDisabled={!canTriggerSync}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <RotateCwIcon />
                      触发同步
                    </span>
                    <InfoIcon className="size-3.5 text-label-secondary" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={20}>
                  {`手动触发此 ${destinationName} 目标的同步。`}
                </TooltipContent>
              </Tooltip>
            </DropdownMenuItem>
            {syncOption?.canImportCertificates && (
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerImportCertificates(pkiSync);
                }}
                isDisabled={!canImportCertificates}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <DownloadIcon />
                        导入证书
                      </span>
                      <InfoIcon className="size-3.5 text-label-secondary" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent
                    side="left"
                    sideOffset={20}
                  >{`从此 ${destinationName} 目标导入证书到 Infisical。`}</TooltipContent>
                </Tooltip>
              </DropdownMenuItem>
            )}
            {syncOption?.canRemoveCertificates && (
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerRemoveCertificates(pkiSync);
                }}
                isDisabled={!canRemoveCertificates}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <EraserIcon />
                        移除证书
                      </span>
                      <InfoIcon className="size-3.5 text-label-secondary" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent
                    side="left"
                    sideOffset={20}
                  >{`从此 ${destinationName} 目标中移除由 Infisical 同步的证书。`}</TooltipContent>
                </Tooltip>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              isDisabled={!canEditSync}
              onClick={(e) => {
                e.stopPropagation();
                onToggleEnable(pkiSync);
              }}
            >
              {isAutoSyncEnabled ? <ToggleLeftIcon /> : <ToggleRightIcon />}
              {isAutoSyncEnabled ? "禁用" : "启用"} 自动同步
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="danger"
              isDisabled={!canDeleteSync}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(pkiSync);
              }}
            >
              <Trash2Icon />
              删除同步
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

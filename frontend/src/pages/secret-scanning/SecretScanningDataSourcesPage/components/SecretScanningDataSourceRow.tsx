import { formatDistanceToNowStrict } from "date-fns";
import { CopyIcon, MoreHorizontalIcon, PencilIcon, TrashIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import { SecretScanningScanStatusBadge } from "@app/components/secret-scanning";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  ProviderIcon,
  RowLink,
  TableCell,
  TableRow
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { ProjectPermissionSub, useOrganization } from "@app/context";
import { ProjectPermissionSecretScanningDataSourceActions } from "@app/context/ProjectPermissionContext/types";
import { getInstancePinningLink } from "@app/helpers/project";
import {
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { ProjectType } from "@app/hooks/api/projects/types";
import {
  SecretScanningScanStatus,
  TSecretScanningDataSourceWithDetails
} from "@app/hooks/api/secretScanningV2";

import { DataSourceStatusBadge } from "../../components/DataSourceStatusBadge";

type Props = {
  dataSource: TSecretScanningDataSourceWithDetails;
  onDelete: (dataSource: TSecretScanningDataSourceWithDetails) => void;
  onEdit: (dataSource: TSecretScanningDataSourceWithDetails) => void;
};

export const SecretScanningDataSourceRow = ({ dataSource, onDelete, onEdit }: Props) => {
  const { currentOrg } = useOrganization();
  const {
    id,
    name,
    description,
    projectId,
    type,
    unresolvedFindings,
    resourceCount,
    lastScannedAt,
    lastScanStatus,
    lastScanStatusMessage
  } = dataSource;
  const dataSourceLink =
    getInstancePinningLink(
      currentOrg.id,
      { id: projectId, type: ProjectType.SecretScanning },
      `data-sources/${type}/${id}`
    ) ??
    ({
      to: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.path,
      params: { orgId: currentOrg.id, dataSourceId: id, type }
    } as const);
  const sourceDetails = SECRET_SCANNING_DATA_SOURCE_MAP[type];
  const resourceDescription = RESOURCE_DESCRIPTION_HELPER[type];

  const handleCopyId = async () => {
    if (!(await copyToClipboardOrNotify(id))) return;
    createNotification({ text: "数据源 ID 已复制到剪贴板", type: "info" });
  };

  const renderLastScan = () => {
    if (lastScanStatus && lastScanStatus !== SecretScanningScanStatus.Completed) {
      return (
        <SecretScanningScanStatusBadge
          status={lastScanStatus}
          statusMessage={lastScanStatusMessage}
          scannedAt={lastScannedAt}
        />
      );
    }

    if (!lastScannedAt) return <span className="text-muted">从不</span>;

    return formatDistanceToNowStrict(new Date(lastScannedAt), { addSuffix: true });
  };

  return (
    <TableRow linked>
      <TableCell>
        <div className="flex items-center gap-1.5">
          <ProviderIcon
            alt={`${sourceDetails.name} 数据源`}
            icon={sourceDetails.image}
            className="size-4"
          />
          {sourceDetails.name}
        </div>
      </TableCell>
      <TableCell isTruncatable>
        <RowLink {...dataSourceLink}>{name}</RowLink>
        {description && <p className="truncate text-xs text-muted">{description}</p>}
      </TableCell>
      <TableCell>
        {resourceCount}{" "}
        {resourceCount === 1 ? resourceDescription.singularTitle : resourceDescription.pluralTitle}
      </TableCell>
      <TableCell>
        {lastScannedAt ? (
          <span className={unresolvedFindings ? "text-danger" : undefined}>
            {unresolvedFindings ?? 0}
          </span>
        ) : (
          <span className="text-muted">-</span>
        )}
      </TableCell>
      <TableCell>{renderLastScan()}</TableCell>
      <TableCell>
        <DataSourceStatusBadge dataSource={dataSource} />
      </TableCell>
      <TableCell variant="action">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton aria-label="数据源选项" variant="ghost" size="sm">
              <MoreHorizontalIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleCopyId}>
              <CopyIcon />
              复制数据源 ID
            </DropdownMenuItem>
            <ProjectPermissionCan
              I={ProjectPermissionSecretScanningDataSourceActions.Edit}
              a={ProjectPermissionSub.SecretScanningDataSources}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem isDisabled={!isAllowed} onClick={() => onEdit(dataSource)}>
                  <PencilIcon />
                  编辑数据源
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
            <DropdownMenuSeparator />
            <ProjectPermissionCan
              I={ProjectPermissionSecretScanningDataSourceActions.Delete}
              a={ProjectPermissionSub.SecretScanningDataSources}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  isDisabled={!isAllowed}
                  variant="danger"
                  onClick={() => onDelete(dataSource)}
                >
                  <TrashIcon />
                  删除数据源
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

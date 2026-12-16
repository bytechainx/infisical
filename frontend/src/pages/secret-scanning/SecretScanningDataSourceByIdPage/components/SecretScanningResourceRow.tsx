import { useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  MoreHorizontalIcon,
  ScanSearchIcon,
  TrashIcon
} from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import { SecretScanningScanStatusBadge } from "@app/components/secret-scanning";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  RowLink,
  TableCell,
  TableRow
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization } from "@app/context";
import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { getInstancePinningLink } from "@app/helpers/project";
import {
  canAddSecretScanningResources,
  RESOURCE_DESCRIPTION_HELPER
} from "@app/helpers/secretScanningV2";
import { ProjectType } from "@app/hooks/api/projects/types";
import {
  SecretScanningScanStatus,
  TSecretScanningDataSource,
  TSecretScanningResourceWithDetails,
  useRemoveSecretScanningResource,
  useTriggerSecretScanningDataSource
} from "@app/hooks/api/secretScanningV2";

import { DataSourceTab } from "../data-source-tabs";

type Props = {
  resource: TSecretScanningResourceWithDetails;
  dataSource: TSecretScanningDataSource;
};

export const SecretScanningResourceRow = ({ resource, dataSource }: Props) => {
  const { id, name, lastScannedAt, lastScanStatus, unresolvedFindings, lastScanStatusMessage } =
    resource;
  const { currentOrg } = useOrganization();

  const findingsSearch = { selectedTab: DataSourceTab.Findings, resourceId: id };
  const pinnedLink = getInstancePinningLink(
    currentOrg.id,
    { id: dataSource.projectId, type: ProjectType.SecretScanning },
    `data-sources/${dataSource.type}/${dataSource.id}`
  );
  const findingsLink = pinnedLink
    ? { ...pinnedLink, search: findingsSearch as never }
    : ({
        to: ROUTE_PATHS.SecretScanning.DataSourceByIdPage.path,
        params: { orgId: currentOrg.id, type: dataSource.type, dataSourceId: dataSource.id },
        search: findingsSearch
      } as const);

  const [isRemoveOpen, setIsRemoveOpen] = useState(false);

  const resourceDetails = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  // a project-scoped GitLab data source scans exactly one project, so removing it would leave nothing
  const canRemove = canAddSecretScanningResources(dataSource);

  const triggerDataSourceScan = useTriggerSecretScanningDataSource();
  const removeResource = useRemoveSecretScanningResource();

  const handleTriggerScan = async () => {
    await triggerDataSourceScan.mutateAsync({
      dataSourceId: dataSource.id,
      type: dataSource.type,
      projectId: dataSource.projectId,
      resourceId: id
    });

    createNotification({
      text: `已触发对“${name}”的扫描`,
      type: "success"
    });
  };

  const handleRemove = async () => {
    await removeResource.mutateAsync({
      dataSourceId: dataSource.id,
      type: dataSource.type,
      projectId: dataSource.projectId,
      resourceId: id
    });

    setIsRemoveOpen(false);
    createNotification({
      text: `已移除“${name}”`,
      type: "success"
    });
  };

  const handleCopyId = async () => {
    if (!(await copyToClipboardOrNotify(id))) return;
    createNotification({ text: "资源 ID 已复制到剪贴板", type: "info" });
  };

  const renderStatus = () => {
    if (lastScanStatus && lastScanStatus !== SecretScanningScanStatus.Completed) {
      return (
        <SecretScanningScanStatusBadge
          status={lastScanStatus}
          statusMessage={lastScanStatusMessage}
          scannedAt={lastScannedAt}
        />
      );
    }

    if (!lastScannedAt) return <span className="text-muted">未扫描</span>;

    if (unresolvedFindings) {
      return (
        <Badge variant="warning">
          <AlertTriangleIcon />
          {unresolvedFindings} {unresolvedFindings === 1 ? "项发现" : "发现项"}
        </Badge>
      );
    }

    return (
      <Badge variant="success">
        <CheckIcon />
        未检测到密钥
      </Badge>
    );
  };

  return (
    <TableRow linked>
      <TableCell isTruncatable>
        <RowLink {...findingsLink}>{name}</RowLink>
      </TableCell>
      <TableCell>{renderStatus()}</TableCell>
      <TableCell>
        {lastScannedAt ? (
          formatDistanceToNowStrict(new Date(lastScannedAt), { addSuffix: true })
        ) : (
          <span className="text-muted">从不</span>
        )}
      </TableCell>
      <TableCell variant="action">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton
              aria-label={`${resourceDetails.singularTitle} 个选项`}
              variant="ghost"
              size="sm"
            >
              <MoreHorizontalIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleCopyId}>
              <CopyIcon />
              复制 {resourceDetails.singularTitle} ID
            </DropdownMenuItem>
            <ProjectPermissionCan
              I={ProjectPermissionSecretScanningDataSourceActions.TriggerScans}
              a={ProjectPermissionSub.SecretScanningDataSources}
            >
              {(isAllowed: boolean) => (
                <DropdownMenuItem
                  isDisabled={!isAllowed || dataSource.isDisconnected}
                  onClick={handleTriggerScan}
                >
                  <ScanSearchIcon />
                  触发扫描
                </DropdownMenuItem>
              )}
            </ProjectPermissionCan>
            {canRemove && (
              <ProjectPermissionCan
                I={ProjectPermissionSecretScanningDataSourceActions.Edit}
                a={ProjectPermissionSub.SecretScanningDataSources}
              >
                {(isAllowed: boolean) => (
                  <DropdownMenuItem
                    variant="danger"
                    isDisabled={!isAllowed}
                    onClick={() => setIsRemoveOpen(true)}
                  >
                    <TrashIcon />
                    移除 {resourceDetails.singularTitle}
                  </DropdownMenuItem>
                )}
              </ProjectPermissionCan>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <AlertDialog open={isRemoveOpen} onOpenChange={setIsRemoveOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>移除 {name}?</AlertDialogTitle>
              <AlertDialogDescription>
                此 {resourceDetails.singularNoun} 将不再被扫描，其扫描记录及其中发现的密钥将被永久删除。在其他位置也发现的密钥将保留其其他位置记录。
                {dataSource.isDiscoveryEnabled &&
                  "发现功能已开启，因此下次有人向其推送时，它将被重新添加。"}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel isDisabled={removeResource.isPending}>取消</AlertDialogCancel>
              <AlertDialogAction
                variant="danger"
                isPending={removeResource.isPending}
                onClick={(event) => {
                  event.preventDefault();
                  handleRemove();
                }}
              >
                移除 {resourceDetails.singularTitle}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </TableCell>
    </TableRow>
  );
};

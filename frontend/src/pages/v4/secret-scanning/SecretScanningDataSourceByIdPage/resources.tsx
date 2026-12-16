import { useEffect, useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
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
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetSubheader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { useParams } from "@tanstack/react-router";
import { formatDistanceToNowStrict } from "date-fns";

import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  canAddSecretScanningResources,
  getAddedResourceScanDescription,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { useDebounce } from "@app/hooks";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import {
  SecretScanningDataSource,
  SecretScanningResourceOrderBy,
  SecretScanningScanStatus
} from "@app/hooks/api/secretScanningV2/enums";
import type {
  TSecretScanningDataSource,
  TSecretScanningResourceWithDetails
} from "@app/hooks/api/secretScanningV2/types";
import { GitLabDataSourceScope } from "@app/hooks/api/secretScanningV2/types/gitlab-data-source";

import { useProjectPermission } from "../../access/permissions";
import { errorMessage, failed, toast } from "../../access/toast";
import { AccessRestricted, projectPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";

const route = v4Path("/organizations/$orgId/secret-scanning/data-sources/$type/$dataSourceId");

const ResourceStatus = ({ resource }: { resource: TSecretScanningResourceWithDetails }) => {
  const { lastScanStatus, lastScanStatusMessage, lastScannedAt, unresolvedFindings } = resource;
  if (lastScanStatus === SecretScanningScanStatus.Failed)
    return (
      <StatusText reason={lastScanStatusMessage ?? "The scan failed."} tone="bad" icon="x">
        扫描错误
      </StatusText>
    );
  if (lastScanStatus === SecretScanningScanStatus.Queued)
    return <StatusText icon="clock">排队中</StatusText>;
  if (lastScanStatus === SecretScanningScanStatus.Scanning)
    return <StatusText icon="sync">扫描中</StatusText>;
  if (!lastScannedAt) return <Meta mono={false}>未扫描</Meta>;
  if (unresolvedFindings)
    return (
      <StatusText tone="warn" icon="alert">
        {unresolvedFindings} {unresolvedFindings === 1 ? "项发现" : "发现项"}
      </StatusText>
    );
  return (
    <StatusText tone="ok" icon="check-c">
      未检测到密钥
    </StatusText>
  );
};

const AddResourceSheet = ({
  dataSource,
  open,
  onClose
}: {
  dataSource: TSecretScanningDataSource;
  open: boolean;
  onClose: () => void;
}) => {
  const scanning = useV4Adapter("secretScanning");
  const [query, setQuery] = useState("");
  const [pendingName, setPendingName] = useState<string>();
  const {
    data: resources = [],
    isPending,
    error,
    refetch
  } = scanning.useAvailableResources(
    { dataSourceId: dataSource.id, type: dataSource.type },
    { enabled: open }
  );
  const addResource = scanning.useAddResource();
  const resource = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const platform = SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type].name;
  const available = useMemo(() => {
    const search = query.trim().toLowerCase();
    return resources.filter(
      ({ name, isIncluded }) => !isIncluded && name.toLowerCase().includes(search)
    );
  }, [resources, query]);
  const hasExcluded = resources.some(({ isIncluded }) => !isIncluded);

  const add = async (resourceName: string) => {
    setPendingName(resourceName);
    try {
      await addResource.mutateAsync({
        dataSourceId: dataSource.id,
        type: dataSource.type,
        projectId: dataSource.projectId,
        resourceName
      });
    } catch (cause) {
      failed(`Failed to add ${resourceName}`, cause);
      return;
    } finally {
      setPendingName(undefined);
    }
    toast({
      tone: "ok",
      title: `已添加 ${resourceName}`,
      description: getAddedResourceScanDescription(dataSource)
    });
  };

  const body = () => {
    if (isPending)
      return (
        <Stack gap={8}>
          {["first", "second", "third"].map((row) => (
            <Skeleton key={row} style={{ height: 40 }} />
          ))}
        </Stack>
      );
    if (error)
      return (
        <EmptyState
          size="sm"
          icon="alert"
          title={`无法加载 ${resource.pluralNoun}`}
          description={
            errorMessage(error) ??
            `请检查应用连接是否仍具有对 ${platform} 的访问权限，然后重试。`
          }
          actions={
            <Button variant="outline" icon="sync" onClick={() => refetch()}>
              重试
            </Button>
          }
        />
      );
    if (!available.length && hasExcluded) return <NoResultsState onClear={() => setQuery("")} />;
    if (!available.length)
      return (
        <EmptyState
          size="sm"
          media="bare"
          icon="git"
          title={`没有可添加的 ${resource.pluralNoun}`}
          description={`此连接可访问的所有 ${resource.singularNoun} 均已完成扫描。`}
        />
      );
    return (
      <List label={`可用 ${resource.pluralNoun}`} variant="flush">
        {available.map(({ externalId, name }) => (
          <ListRow
            key={externalId}
            value={externalId}
            label={name}
            title={<code>{name}</code>}
            actions={
              <Button
                variant="outline"
                size="sm"
                loading={pendingName === name}
                disabledReason={
                  pendingName && pendingName !== name
                    ? `Wait for scanning to turn on for ${pendingName}`
                    : undefined
                }
                onClick={() => add(name)}
              >
                启用扫描
              </Button>
            }
          />
        ))}
      </List>
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setQuery("");
        onClose();
      }}
    >
      <SheetContent size="md" onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetHeader>
          <SheetTitle>添加 {resource.singularNoun}</SheetTitle>
          <SheetDescription>
            {dataSource.isHistoricalScanEnabled
              ? "添加后将立即扫描其完整历史记录。"
              : getAddedResourceScanDescription(dataSource)}
          </SheetDescription>
        </SheetHeader>
        <SheetSubheader>
          <Input
            icon="search"
            aria-label={`搜索 ${resource.pluralNoun}`}
            placeholder={`搜索 ${resource.pluralNoun}...`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </SheetSubheader>
        <SheetBody>{body()}</SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="end">
            <Button variant="outline" onClick={onClose}>
              完成
            </Button>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export const ResourcesTab = ({ dataSource }: { dataSource: TSecretScanningDataSource }) => {
  const { orgId } = useParams({ from: route });
  const scanning = useV4Adapter("secretScanning");
  const { permission } = useProjectPermission(dataSource.projectId);
  const can = (action: ProjectPermissionSecretScanningDataSourceActions) =>
    permission.can(action, ProjectPermissionSub.SecretScanningDataSources);
  const canRead = can(ProjectPermissionSecretScanningDataSourceActions.ReadResources);
  const canScan = can(ProjectPermissionSecretScanningDataSourceActions.TriggerScans);
  const canEdit = can(ProjectPermissionSecretScanningDataSourceActions.Edit);
  const [query, setQuery] = useState("");
  const [debounced] = useDebounce(query.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize("secretScanningResourcesTable", 20);
  const [sort, setSort] = useState<{ columnId: string; direction: "asc" | "desc" }>({
    columnId: SecretScanningResourceOrderBy.Name,
    direction: "asc"
  });
  const [adding, setAdding] = useState(false);
  const [addingAll, setAddingAll] = useState(false);
  const [removing, setRemoving] = useState<TSecretScanningResourceWithDetails>();
  const [pending, setPending] = useState(false);
  const { data, isPending } = scanning.useResourcesWithDetails(
    {
      dataSourceId: dataSource.id,
      type: dataSource.type,
      search: debounced || undefined,
      orderBy: sort.columnId as SecretScanningResourceOrderBy,
      orderDirection: sort.direction === "asc" ? OrderByDirection.ASC : OrderByDirection.DESC,
      offset: (page - 1) * pageSize,
      limit: pageSize
    },
    { enabled: canRead, refetchInterval: 30000 }
  );
  const triggerScan = scanning.useTriggerScan();
  const removeResource = scanning.useRemoveResource();
  const addAllResources = scanning.useAddAllResources();
  const rows = data?.resources ?? [];
  const totalCount = data?.totalCount ?? 0;
  const resource = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  const canChangeResources = canAddSecretScanningResources(dataSource);
  const addAllUnsupported =
    dataSource.type === SecretScanningDataSource.GitLab &&
    dataSource.config.scope === GitLabDataSourceScope.Account;

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(totalCount / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [totalCount, page, pageSize]);

  if (!canRead)
    return (
      <AccessRestricted
        missing={[
          projectPermission(
            ProjectPermissionSecretScanningDataSourceActions.ReadResources,
            ProjectPermissionSub.SecretScanningDataSources
          )
        ]}
      />
    );

  let scanReason: string | undefined;
  if (!canScan) scanReason = RESTRICTED;
  else if (dataSource.isDisconnected) scanReason = "This data source is disconnected";
  let addReason: string | undefined;
  if (!canEdit) addReason = RESTRICTED;
  else if (dataSource.isDisconnected) addReason = "This data source is disconnected";

  const columns: DataTableColumn<TSecretScanningResourceWithDetails>[] = [
    {
      id: SecretScanningResourceOrderBy.Name,
      header: resource.singularTitle,
      primary: true,
      sortable: true,
      grow: true,
      text: (row) => row.name,
      render: (row) => (
        <RowLink
          link={{
            to: route,
            params: { orgId, type: dataSource.type, dataSourceId: dataSource.id },
            search: { resourceId: row.id }
          }}
        >
          <code>{row.name}</code>
        </RowLink>
      )
    },
    {
      id: SecretScanningResourceOrderBy.Status,
      header: "状态",
      sortable: true,
      width: 200,
      render: (row) => <ResourceStatus resource={row} />
    },
    {
      id: SecretScanningResourceOrderBy.LastScanned,
      header: "上次扫描",
      sortable: true,
      width: 160,
      render: (row) => (
        <Meta mono={false}>
          {row.lastScannedAt
            ? formatDistanceToNowStrict(new Date(row.lastScannedAt), { addSuffix: true })
            : "从不"}
        </Meta>
      )
    }
  ];

  const scan = async (row: TSecretScanningResourceWithDetails) => {
    try {
      await triggerScan.mutateAsync({
        dataSourceId: dataSource.id,
        type: dataSource.type,
        projectId: dataSource.projectId,
        resourceId: row.id
      });
    } catch (error) {
      failed("Failed to trigger scan", error);
      return;
    }
    toast({ tone: "ok", title: `已触发对 ${row.name} 的扫描` });
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        editor="batched"
        label={`${resource.singularTitle} 筛选条件`}
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label={`搜索 ${resource.pluralNoun}`}
            placeholder={`搜索 ${resource.pluralNoun}...`}
            slashShortcut
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        }
        actions={
          canChangeResources ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button layout="trigger" variant="accent" icon="plus" disabledReason={addReason}>
                  添加 {resource.singularNoun}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setAdding(true)}>
                  <Icon name="plus" />
                  添加 {resource.singularNoun}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabledReason={
                    addAllUnsupported
                      ? "Without a group, add projects one at a time so each one is watched for new commits."
                      : undefined
                  }
                  onSelect={() => setAddingAll(true)}
                >
                  <Icon name="download" />
                  全部添加 {resource.pluralNoun}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined
        }
      />
      <DataTable
        label={resource.pluralTitle}
        rows={rows}
        columns={columns}
        loading={isPending}
        loadingRows={3}
        getRowId={(row) => row.id}
        rowLabel={(row) => row.name}
        sort={sort}
        onSortChange={(next) => {
          setSort({
            ...next,
            direction:
              next.columnId !== sort.columnId &&
              next.columnId === SecretScanningResourceOrderBy.LastScanned
                ? "desc"
                : next.direction
          });
          setPage(1);
        }}
        rowActions={{
          inline: [
            {
              label: "触发扫描",
              icon: "sync",
              disabledReason: () => scanReason,
              onSelect: scan
            }
          ],
          menuLabel: `${resource.singularTitle} options`,
          renderMenu: (row) => (
            <>
              <DropdownMenuItem
                onSelect={async () => {
                  if (await copyText(row.id))
                    toast({
                      tone: "ok",
                      title: `已将 ${resource.singularTitle} ID 复制到剪贴板`
                    });
                }}
              >
                复制 {resource.singularNoun} ID
              </DropdownMenuItem>
              {canChangeResources && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabledReason={canEdit ? undefined : RESTRICTED}
                    onSelect={() => setRemoving(row)}
                  >
                    移除 {resource.singularNoun}
                  </DropdownMenuItem>
                </>
              )}
            </>
          )
        }}
        empty={
          debounced ? (
            <NoResultsState onClear={() => setQuery("")} />
          ) : (
            <EmptyState
              size="sm"
              media="bare"
              icon="git"
              title={`暂无 ${resource.pluralNoun}`}
              description={`添加一个 ${resource.singularNoun} 以开始扫描其中的密钥。`}
            />
          )
        }
        pagination={
          totalCount > 0 ? (
            <Pagination
              label={`${resource.singularTitle} 页`}
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={totalCount}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50, 100]}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      <AddResourceSheet dataSource={dataSource} open={adding} onClose={() => setAdding(false)} />
      <AlertDialog open={addingAll} onOpenChange={setAddingAll}>
        <AlertDialogContent pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>全部添加 {resource.pluralNoun}?</AlertDialogTitle>
            <AlertDialogDescription>
              {`${SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type].name} 连接可访问的所有 ${resource.singularNoun} 均已添加。${getAddedResourceScanDescription(dataSource)}${dataSource.isDiscoveryEnabled ? ` ${resource.pluralTitle} created later are added automatically.` : ""}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={async (event) => {
                event.preventDefault();
                setPending(true);
                let added: { id: string; name: string }[];
                try {
                  added = await addAllResources.mutateAsync({
                    dataSourceId: dataSource.id,
                    type: dataSource.type,
                    projectId: dataSource.projectId
                  });
                } catch (error) {
                  failed(`Failed to add ${resource.pluralNoun}`, error);
                  return;
                } finally {
                  setPending(false);
                }
                setAddingAll(false);
                toast({
                  tone: "ok",
                  title: added.length
                    ? `已添加 ${added.length} ${added.length === 1 ? resource.singularNoun : resource.pluralNoun}`
                    : `此连接可访问的所有 ${resource.singularNoun} 均已添加`,
                  description: added.length
                    ? getAddedResourceScanDescription(dataSource)
                    : undefined
                });
              }}
            >
              全部添加 {resource.pluralNoun}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(next) => !next && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`移除 ${removing?.name ?? resource.singularNoun}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              {`此 ${resource.singularNoun} 将不再被扫描，其扫描记录与发现结果也将被永久删除。${dataSource.isDiscoveryEnabled ? " Discovery is on, so it's added back the next time someone pushes to it." : ""}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!removing) return;
                setPending(true);
                try {
                  await removeResource.mutateAsync({
                    dataSourceId: dataSource.id,
                    type: dataSource.type,
                    projectId: dataSource.projectId,
                    resourceId: removing.id
                  });
                } catch (error) {
                  failed(`Failed to remove ${removing.name}`, error);
                  return;
                } finally {
                  setPending(false);
                }
                toast({ tone: "ok", title: `已移除 ${removing.name}` });
                setRemoving(undefined);
              }}
            >
              移除 {resource.singularNoun}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};

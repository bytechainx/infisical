import { useMemo, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Switch } from "@infisical/cipher/ui/switch";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { Tooltip, TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";
import { formatDistanceToNowStrict } from "date-fns";

import { SecretScanningUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import {
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { SecretScanningScanStatus } from "@app/hooks/api/secretScanningV2/enums";
import type { TSecretScanningDataSourceWithDetails } from "@app/hooks/api/secretScanningV2/types";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";
import { ProviderLabel, providerMedia } from "@app/pages/v4/components/provider-label";

import { useProjectPermission } from "../../access/permissions";
import { errorMessage, failed, toast } from "../../access/toast";
import { AccessRestricted, projectPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { UpgradeGate } from "../../license";
import { v4Path } from "../../links";
import { DataSourceStatus } from "../components/data-source-status";
import { AddDataSourceSheet } from "./add-data-source";

const route = v4Path("/organizations/$orgId/secret-scanning/data-sources/");

type Sort = { columnId: string; direction: "asc" | "desc" };

const compare = (
  a: TSecretScanningDataSourceWithDetails,
  b: TSecretScanningDataSourceWithDetails,
  columnId: string
) => {
  if (columnId === "lastScan") {
    if (a.lastScannedAt === null && b.lastScannedAt === null) return 0;
    if (a.lastScannedAt === null) return 1;
    if (b.lastScannedAt === null) return -1;
    return new Date(b.lastScannedAt).getTime() - new Date(a.lastScannedAt).getTime();
  }
  if (columnId === "findings") {
    if (a.unresolvedFindings === null && b.unresolvedFindings === null) return 0;
    if (a.unresolvedFindings === null) return 1;
    if (b.unresolvedFindings === null) return -1;
    if (a.unresolvedFindings === 0 && a.lastScanStatus === SecretScanningScanStatus.Failed)
      return 1;
    if (b.unresolvedFindings === 0 && b.lastScanStatus === SecretScanningScanStatus.Failed)
      return -1;
    return b.unresolvedFindings - a.unresolvedFindings;
  }
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
};

const LastScan = ({ dataSource }: { dataSource: TSecretScanningDataSourceWithDetails }) => {
  const { lastScanStatus, lastScanStatusMessage, lastScannedAt } = dataSource;
  if (lastScanStatus === SecretScanningScanStatus.Failed)
    return (
      <Tooltip
        content={
          <Stack gap={4}>
            <span>{lastScanStatusMessage ?? "扫描失败。"}</span>
            {lastScannedAt && (
              <span>
                已尝试 {formatDistanceToNowStrict(new Date(lastScannedAt), { addSuffix: true })}
              </span>
            )}
          </Stack>
        }
        side="left"
      >
        <StatusText tone="bad" icon="x" tabIndex={0}>
          扫描错误
        </StatusText>
      </Tooltip>
    );
  if (lastScanStatus === SecretScanningScanStatus.Queued)
    return <StatusText icon="clock">排队中</StatusText>;
  if (lastScanStatus === SecretScanningScanStatus.Scanning)
    return <StatusText icon="sync">扫描中</StatusText>;
  if (!lastScannedAt) return <Meta mono={false}>从不</Meta>;
  return (
    <Meta mono={false}>
      {formatDistanceToNowStrict(new Date(lastScannedAt), { addSuffix: true })}
    </Meta>
  );
};

type EditDataSourceProps = {
  dataSource: TSecretScanningDataSourceWithDetails;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const EditDataSourceContent = ({
  dataSource,
  onClose,
  onSaved,
  onRequestClose,
  onDirtyChange
}: EditDataSourceProps & {
  onRequestClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) => {
  const update = useV4Adapter("secretScanning").useUpdateDataSource();
  const saved = {
    name: dataSource.name,
    description: dataSource.description ?? "",
    scanNewCommits: dataSource.isScanNewCommitsEnabled
  };
  const [draft, setDraft] = useState(saved);
  const { name, description, scanNewCommits } = draft;
  const change = (next: Partial<typeof draft>) => {
    const updated = { ...draft, ...next };
    setDraft(updated);
    onDirtyChange(JSON.stringify(updated) !== JSON.stringify(saved));
  };
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setError("Required");
      return;
    }
    setPending(true);
    try {
      await update.mutateAsync({
        dataSourceId: dataSource.id,
        type: dataSource.type,
        projectId: dataSource.projectId,
        name: name.trim(),
        description: description.trim() || null,
        isScanNewCommitsEnabled: scanNewCommits
      });
      onSaved(`Updated ${name.trim()}`);
      onClose();
    } catch (cause) {
      setError(errorMessage(cause) ?? "Failed to update data source");
    } finally {
      setPending(false);
    }
  };

  const resource = RESOURCE_DESCRIPTION_HELPER[dataSource.type];

  return (
    <SheetContent pending={pending}>
      <SheetHeader>
        <SheetTitle>编辑数据源</SheetTitle>
        <SheetDescription asChild>
          <ProviderLabel kind="secret-scanning" value={dataSource.type} size="sm">
            {/* v4-check-ignore bare-provider-name -- ProviderLabel already leads this name with its logo */}
            {SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type].name} 数据源
          </ProviderLabel>
        </SheetDescription>
      </SheetHeader>
      <SheetBody>
        <form
          id="edit-secret-scanning-data-source"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="名称" error={error}>
              <Input
                autoComplete="off"
                value={name}
                invalid={Boolean(error)}
                onChange={(event) => {
                  change({ name: event.target.value });
                  setError(undefined);
                }}
              />
            </Field>
            <Field label="描述" optional>
              <Textarea
                value={description}
                onChange={(event) => change({ description: event.target.value })}
              />
            </Field>
            <Switch
              layout="row"
              label="自动扫描"
              description={`当发生 ${resource.verb} 时扫描 ${resource.pluralNoun}。`}
              checked={scanNewCommits}
              onCheckedChange={(next) => change({ scanNewCommits: next })}
            />
          </Stack>
        </form>
      </SheetBody>
      <SheetFooter>
        <Inline gap={8} justify="end">
          <Button variant="outline" onClick={onRequestClose}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="edit-secret-scanning-data-source"
            loading={pending}
          >
            保存
          </Button>
        </Inline>
      </SheetFooter>
    </SheetContent>
  );
};

const EditDataSourceSheet = ({
  dataSource,
  onClose,
  onSaved
}: Omit<EditDataSourceProps, "dataSource"> & {
  dataSource?: TSecretScanningDataSourceWithDetails;
}) => {
  const [dirty, setDirty] = useState(false);
  const close = () => {
    setDirty(false);
    onClose();
  };
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: close
  });
  return (
    <>
      <Sheet open={Boolean(dataSource)} onOpenChange={(next) => !next && requestDiscard()}>
        {dataSource && (
          <EditDataSourceContent
            key={dataSource.id}
            dataSource={dataSource}
            onClose={close}
            onSaved={onSaved}
            onRequestClose={requestDiscard}
            onDirtyChange={setDirty}
          />
        )}
      </Sheet>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您对此数据源的更改将丢失。"
      />
    </>
  );
};

const dataSourceColumns = (
  orgId: string
): DataTableColumn<TSecretScanningDataSourceWithDetails>[] => [
  {
    id: "type",
    header: "类型",
    width: 152,
    text: (row) => SECRET_SCANNING_DATA_SOURCE_MAP[row.type].name,
    render: (row) => {
      const { name, image } = SECRET_SCANNING_DATA_SOURCE_MAP[row.type];
      return (
        <Inline gap={8} align="center" wrap={false}>
          <ProviderIcon icon={image} alt={`${name} 数据源`} size="sm" />
          {name}
        </Inline>
      );
    }
  },
  {
    id: "name",
    header: "名称",
    primary: true,
    sortable: true,
    grow: true,
    text: (row) => row.name,
    render: (row) => (
      <RowLink
        link={{
          to: v4Path("/organizations/$orgId/secret-scanning/data-sources/$type/$dataSourceId"),
          params: { orgId, type: row.type, dataSourceId: row.id }
        }}
      >
        {row.name}
      </RowLink>
    ),
    secondary: (row) => row.description
  },
  {
    id: "resources",
    header: "资源",
    width: 152,
    render: (row) => {
      const resource = RESOURCE_DESCRIPTION_HELPER[row.type];
      return `${row.resourceCount} ${row.resourceCount === 1 ? resource.singularTitle : resource.pluralTitle}`;
    }
  },
  {
    id: "findings",
    header: "未解决的发现",
    sortable: true,
    width: 184,
    render: (row) => {
      if (!row.lastScannedAt || row.unresolvedFindings === null) return null;
      if (row.unresolvedFindings === 0) return "0";
      return (
        <StatusText tone="bad" icon="alert">
          {row.unresolvedFindings}
        </StatusText>
      );
    }
  },
  {
    id: "lastScan",
    header: "上次扫描",
    sortable: true,
    width: 152,
    render: (row) => <LastScan dataSource={row} />
  },
  {
    id: "status",
    header: "状态",
    width: 144,
    render: (row) => <DataSourceStatus dataSource={row} />
  }
];

const DeleteDataSourceDialog = ({
  dataSource,
  onClose
}: {
  dataSource?: TSecretScanningDataSourceWithDetails;
  onClose: () => void;
}) => {
  const deleteDataSource = useV4Adapter("secretScanning").useDeleteDataSource();
  return (
    <AlertDialog open={Boolean(dataSource)} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={deleteDataSource.isPending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${dataSource?.name ?? "data source"}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            其发现结果和扫描历史记录也将一并删除。您无法撤销此操作。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              if (!dataSource) return;
              try {
                await deleteDataSource.mutateAsync({
                  dataSourceId: dataSource.id,
                  type: dataSource.type,
                  projectId: dataSource.projectId
                });
              } catch (error) {
                failed("Failed to delete data source", error);
                return;
              }
              toast({
                tone: "ok",
                title: `已删除 ${SECRET_SCANNING_DATA_SOURCE_MAP[dataSource.type].name} 数据源 ${dataSource.name}`
              });
              onClose();
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const DataSources = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const scanning = useV4Adapter("secretScanning");
  const { data: dataSources = [], isPending } = scanning.useDashboardDataSources(projectId, {
    refetchInterval: 30000
  });
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [sort, setSort] = useState<Sort>({ columnId: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize("secretScanningDataSourcesTable", 20);
  const [editing, setEditing] = useState<TSecretScanningDataSourceWithDetails>();
  const [deleting, setDeleting] = useState<TSecretScanningDataSourceWithDetails>();
  const [adding, setAdding] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const { data: subscription } = useV4Adapter("billing").useSubscription(orgId);
  const { permission, isPending: permissionPending } = useProjectPermission(projectId);
  const canCreate = permission.can(
    ProjectPermissionSecretScanningDataSourceActions.Create,
    ProjectPermissionSub.SecretScanningDataSources
  );
  const canRead =
    permissionPending ||
    permission.can(
      ProjectPermissionSecretScanningDataSourceActions.Read,
      ProjectPermissionSub.SecretScanningDataSources
    );
  const editReason = permission.can(
    ProjectPermissionSecretScanningDataSourceActions.Edit,
    ProjectPermissionSub.SecretScanningDataSources
  )
    ? undefined
    : RESTRICTED;
  const deleteReason = permission.can(
    ProjectPermissionSecretScanningDataSourceActions.Delete,
    ProjectPermissionSub.SecretScanningDataSources
  )
    ? undefined
    : RESTRICTED;
  const createDisabledReason = canCreate
    ? undefined
    : "You don't have permission to add data sources";
  const startAdding = () => {
    if (!subscription?.secretScanning) {
      setUpgrading(true);
      return;
    }
    setAdding(true);
  };

  const typeFilter = useMemo(
    () => new Set(filters.find((filter) => filter.field === "type")?.values ?? []),
    [filters]
  );
  const availableTypes = [...new Set(dataSources.map(({ type }) => type))];

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return dataSources
      .filter(({ type, name, connection }) => {
        if (typeFilter.size && !typeFilter.has(type)) return false;
        return (
          SECRET_SCANNING_DATA_SOURCE_MAP[type].name.toLowerCase().includes(search) ||
          name.toLowerCase().includes(search) ||
          Boolean(connection?.name.toLowerCase().includes(search))
        );
      })
      .sort((a, b) =>
        sort.direction === "asc" ? compare(a, b, sort.columnId) : compare(b, a, sort.columnId)
      );
  }, [dataSources, query, typeFilter, sort]);

  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));

  const columns = dataSourceColumns(orgId);

  const isFiltered = Boolean(query.trim()) || typeFilter.size > 0;

  if (!canRead)
    return (
      <Stack gap={24}>
        <PageHeader title="数据源" />
        <AccessRestricted
          missing={[
            projectPermission(
              ProjectPermissionSecretScanningDataSourceActions.Read,
              ProjectPermissionSub.SecretScanningDataSources
            )
          ]}
        />
      </Stack>
    );

  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          title="数据源"
          description="密钥扫描检查泄露密钥的已连接平台。"
          badges={
            <DocumentationLink
              href="https://infisical.com/docs/documentation/platform/secret-scanning/overview"
              subject="data sources"
            />
          }
          actions={
            <Button
              variant="accent"
              icon="plus"
              disabledReason={createDisabledReason}
              onClick={startAdding}
            >
              添加数据源
            </Button>
          }
        />
        <FilterBar
          label="数据源筛选条件"
          editor="batched"
          fields={[
            {
              key: "type",
              label: "平台",
              type: "multi-select",
              options: availableTypes.map((type) => ({
                value: type,
                label: SECRET_SCANNING_DATA_SOURCE_MAP[type].name,
                media: providerMedia("secret-scanning", type)
              }))
            }
          ]}
          value={filters}
          onChange={(next) => {
            setFilters(next);
            setPage(1);
          }}
          search={
            <Input
              icon="search"
              aria-label="搜索数据源"
              placeholder="搜索数据源..."
              slashShortcut
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          }
        />
        <DataTable
          label="数据源"
          rows={filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
          columns={columns}
          loading={isPending}
          loadingRows={3}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.name}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          rowActions={{
            inline: [
              {
                label: "编辑数据源",
                icon: "settings",
                disabledReason: () => editReason,
                onSelect: setEditing
              }
            ],
            menuLabel: "Data source options",
            renderMenu: (row) => (
              <>
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(row.id))
                      toast({ tone: "ok", title: "数据源 ID 已复制到剪贴板" });
                  }}
                >
                  复制数据源 ID
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={deleteReason}
                  onSelect={() => setDeleting(row)}
                >
                  删除数据源
                </DropdownMenuItem>
              </>
            )
          }}
          empty={
            isFiltered && dataSources.length ? (
              <NoResultsState
                filters={filters.length > 0}
                onClear={() => {
                  setQuery("");
                  setFilters([]);
                  setPage(1);
                }}
              />
            ) : (
              <EmptyState
                size="sm"
                media="bare"
                icon="git"
                title="暂无数据源"
                actions={
                  <Button
                    variant="outline"
                    icon="plus"
                    disabledReason={createDisabledReason}
                    onClick={startAdding}
                  >
                    添加数据源
                  </Button>
                }
              />
            )
          }
          pagination={
            filtered.length > 0 ? (
              <Pagination
                label="数据源页面"
                variant="compact"
                page={currentPage}
                onPageChange={setPage}
                total={filtered.length}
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
        <AddDataSourceSheet
          orgId={orgId}
          projectId={projectId}
          open={adding}
          onOpenChange={setAdding}
        />
        <UpgradeGate
          intent={SecretScanningUpgradeIntent}
          paywallKey="secret-scanning.secret-scanning-data-sources"
          isOpen={upgrading}
          onOpenChange={setUpgrading}
        />
        <EditDataSourceSheet
          dataSource={editing}
          onClose={() => setEditing(undefined)}
          onSaved={(title) => toast({ tone: "ok", title })}
        />
        <DeleteDataSourceDialog dataSource={deleting} onClose={() => setDeleting(undefined)} />
      </Stack>
    </TooltipProvider>
  );
};

const SecretScanningDataSourcesPageContent = () => {
  const { orgId } = useParams({ from: route });
  const { data: projectId } = useV4Adapter("secretScanning").useProjectId(orgId);
  if (!projectId) return <Loader size="page" label="正在加载数据源" />;
  return <DataSources orgId={orgId} projectId={projectId} />;
};

export const SecretScanningDataSourcesPage = () => (
  <>
    <PageTitle title="密钥扫描数据源" />
    <SecretScanningDataSourcesPageContent />
  </>
);

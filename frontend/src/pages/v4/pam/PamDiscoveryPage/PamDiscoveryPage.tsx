import { useMemo, useState } from "react";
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
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import { PageTitle } from "@app/components/PageTitle";
import type { TPamDiscoverySource } from "@app/hooks/api/pam";
import { useDebounce } from "@app/hooks/useDebounce";
import { PamSheetTab, usePamSheetState } from "@app/hooks/usePamSheetState";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { AddSourceSheet } from "./add-source-sheet";
import { SCHEDULE_LABELS } from "./source-form";
import { SourceSheet } from "./source-sheet";
import { DiscoveryStatus } from "./status";

const DeleteSourceDialog = ({
  source,
  onClose
}: {
  source?: TPamDiscoverySource;
  onClose: () => void;
}) => {
  const deleteSource = useV4Adapter("pam").useDeleteDiscoverySource();
  const [deleting, setDeleting] = useState(false);
  return (
    <AlertDialog open={Boolean(source)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent size="sm" tone="danger" confirmText="删除" pending={deleting}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除“${source?.name}”`}</AlertDialogTitle>
          <AlertDialogDescription>
            此操作将删除该源及其扫描历史记录。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={deleting}
            onClick={async () => {
              if (!source) return;
              setDeleting(true);
              try {
                await deleteSource.mutateAsync({
                  discoveryType: source.discoveryType,
                  sourceId: source.id
                });
                saved(`Discovery source "${source.name}" deleted`);
                onClose();
              } catch (error) {
                failed("Could not delete the discovery source", error);
              } finally {
                setDeleting(false);
              }
            }}
          >
            删除源
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const typeMedia = (typeMap: Map<string, { icon: string }>) => (row: TPamDiscoverySource) => {
  const meta = typeMap.get(row.discoveryType);
  return meta ? <ProviderIcon icon={meta.icon} alt="" size="sm" /> : null;
};

export const PamDiscoveryPage = () => {
  const pam = useV4Adapter("pam");
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<TPamDiscoverySource>();
  const sheet = usePamSheetState("discoverySourceId");
  const triggerScan = pam.useTriggerDiscoveryScan();

  const { data: sources = [], isPending } = pam.useDiscoverySources({
    search: debouncedSearch.trim() || undefined
  });
  const { data: types = [] } = pam.useDiscoveryTypes();
  const typeMap = useMemo(() => new Map(types.map((entry) => [entry.type, entry])), [types]);
  const query = search.trim().toLowerCase();
  const rows = query
    ? sources.filter((source) => source.name.toLowerCase().includes(query))
    : sources;

  const scan = async (source: TPamDiscoverySource) => {
    try {
      await triggerScan.mutateAsync({ discoveryType: source.discoveryType, sourceId: source.id });
      saved(`Scan of "${source.name}" started`);
    } catch (error) {
      failed("Could not start the scan", error);
    }
  };

  const columns: DataTableColumn<TPamDiscoverySource>[] = [
    {
      id: "name",
      header: "来源",
      primary: true,
      grow: true,
      text: (row) => row.name,
      media: typeMedia(typeMap),
      render: (row) => (
        <RowButton title={row.name} onClick={() => sheet.openSheet(row.id)}>
          {row.name}
        </RowButton>
      ),
      secondary: (row) => typeMap.get(row.discoveryType)?.name ?? row.discoveryType
    },
    {
      id: "status",
      header: "状态",
      width: 152,
      render: (row) => <DiscoveryStatus status={row.lastRunStatus} error={row.lastRunError} />
    },
    {
      id: "schedule",
      header: "定时计划",
      width: 120,
      text: (row) => SCHEDULE_LABELS[row.schedule],
      render: (row) => SCHEDULE_LABELS[row.schedule]
    },
    {
      id: "lastRun",
      header: "上次运行",
      width: 192,
      render: (row) => (
        <Meta mono={false}>
          {row.lastRunAt ? format(new Date(row.lastRunAt), "MMM d, yyyy h:mm a") : "从不"}
        </Meta>
      )
    }
  ];

  return (
    <TooltipProvider>
      <PageTitle title="发现" />
      <Stack gap={24}>
        <PageHeader
          title="发现"
          badges={
            <DocumentationLink
              href="https://infisical.com/docs/documentation/platform/pam/discovery/overview"
              subject="discovery"
            />
          }
          actions={
            <Button variant="accent" icon="plus" onClick={() => setAdding(true)}>
              添加源
            </Button>
          }
        />
        <FilterBar
          label="发现源筛选器"
          search={
            <Input
              icon="search"
              aria-label="搜索发现源"
              placeholder="按名称搜索..."
              slashShortcut
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        />
        <DataTable
          label="发现源"
          rows={rows}
          columns={columns}
          loading={isPending}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.name}
          rowActions={{
            menuLabel: "Source options",
            renderMenu: (row) => (
              <>
                <DropdownMenuItem onSelect={() => sheet.openSheet(row.id, PamSheetTab.General)}>
                  <Icon name="folder-open" />
                  暂存账户
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => sheet.openSheet(row.id, PamSheetTab.Stale)}>
                  <Icon name="alert" />
                  陈旧账户
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => sheet.openSheet(row.id, PamSheetTab.Runs)}>
                  <Icon name="history" />
                  运行
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => sheet.openSheet(row.id, PamSheetTab.Configuration)}
                >
                  <Icon name="settings" />
                  配置
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => scan(row)}>
                  <Icon name="radar" />
                  立即扫描
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                  <Icon name="trash" />
                  删除源
                </DropdownMenuItem>
              </>
            )
          }}
          empty={
            query ? (
              <NoResultsState onClear={() => setSearch("")} />
            ) : (
              <EmptyState
                size="sm"
                media="bare"
                icon="radar"
                title="暂无发现源"
                actions={
                  <Button variant="outline" icon="plus" onClick={() => setAdding(true)}>
                    添加源
                  </Button>
                }
              />
            )
          }
        />
      </Stack>
      <AddSourceSheet open={adding} onOpenChange={setAdding} />
      <SourceSheet
        sourceId={sheet.selectedId}
        tab={sheet.tab}
        onTabChange={sheet.setTab}
        onClose={sheet.closeSheet}
      />
      <DeleteSourceDialog source={deleting} onClose={() => setDeleting(undefined)} />
    </TooltipProvider>
  );
};

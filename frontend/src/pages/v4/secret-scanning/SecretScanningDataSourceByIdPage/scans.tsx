import { useEffect, useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format, formatDistanceStrict, formatDistanceToNowStrict } from "date-fns";

import {
  ProjectPermissionSecretScanningDataSourceActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { RESOURCE_DESCRIPTION_HELPER } from "@app/helpers/secretScanningV2";
import {
  SecretScanningScanStatus,
  SecretScanningScanType
} from "@app/hooks/api/secretScanningV2/enums";
import type {
  TSecretScanningDataSource,
  TSecretScanningScanWithDetails
} from "@app/hooks/api/secretScanningV2/types";

import { useProjectPermission } from "../../access/permissions";
import { toast } from "../../access/toast";
import { AccessRestricted, projectPermission } from "../../access/ui";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";

type Sort = { columnId: string; direction: "asc" | "desc" };

const total = (scan: TSecretScanningScanWithDetails) =>
  scan.unresolvedFindings + scan.resolvedFindings;

const compare = (
  a: TSecretScanningScanWithDetails,
  b: TSecretScanningScanWithDetails,
  columnId: string
) => {
  if (columnId === "findings") return total(a) - total(b);
  if (columnId === "resource")
    return a.resourceName.toLowerCase().localeCompare(b.resourceName.toLowerCase());
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
};

const ScanStatus = ({ scan }: { scan: TSecretScanningScanWithDetails }) => {
  if (scan.status === SecretScanningScanStatus.Queued)
    return <StatusText icon="clock">排队中</StatusText>;
  if (scan.status === SecretScanningScanStatus.Scanning)
    return <StatusText icon="sync">运行中</StatusText>;
  if (scan.status === SecretScanningScanStatus.Failed)
    return (
      <StatusText reason={scan.statusMessage ?? "The scan failed."} tone="bad" icon="x">
        失败
      </StatusText>
    );
  return (
    <StatusText tone="ok" icon="check-c">
      已完成
    </StatusText>
  );
};

export const ScanHistoryTab = ({ dataSource }: { dataSource: TSecretScanningDataSource }) => {
  const { permission } = useProjectPermission(dataSource.projectId);
  const canRead = permission.can(
    ProjectPermissionSecretScanningDataSourceActions.ReadScans,
    ProjectPermissionSub.SecretScanningDataSources
  );
  const { data: scans = [], isPending } = useV4Adapter("secretScanning").useScans(
    { dataSourceId: dataSource.id, type: dataSource.type },
    { enabled: canRead, refetchInterval: 30000 }
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ columnId: "started", direction: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize("secretScanningScansTable", 20);
  const resource = RESOURCE_DESCRIPTION_HELPER[dataSource.type];

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return scans
      .filter(({ resourceName }) => resourceName.toLowerCase().includes(search))
      .sort((a, b) =>
        sort.direction === "asc" ? compare(a, b, sort.columnId) : compare(b, a, sort.columnId)
      );
  }, [scans, query, sort]);

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [filtered.length, page, pageSize]);

  if (!canRead)
    return (
      <AccessRestricted
        missing={[
          projectPermission(
            ProjectPermissionSecretScanningDataSourceActions.ReadScans,
            ProjectPermissionSub.SecretScanningDataSources
          )
        ]}
      />
    );

  const columns: DataTableColumn<TSecretScanningScanWithDetails>[] = [
    {
      id: "resource",
      header: resource.singularTitle,
      primary: true,
      sortable: true,
      grow: true,
      text: (row) => row.resourceName,
      render: (row) => <code>{row.resourceName}</code>
    },
    {
      id: "type",
      header: "类型",
      width: 136,
      render: (row) =>
        row.type === SecretScanningScanType.Historical ? (
          <StatusText reason="The full history was scanned" icon="history">
            历史
          </StatusText>
        ) : (
          <StatusText reason="New commits were scanned" icon="git">
            实时
          </StatusText>
        )
    },
    {
      id: "started",
      header: "已开始",
      sortable: true,
      width: 160,
      render: (row) => (
        <Tooltip content={format(new Date(row.createdAt), "MMM d, yyyy h:mm a")}>
          <Meta mono={false} tabIndex={0}>
            {formatDistanceToNowStrict(new Date(row.createdAt), { addSuffix: true })}
          </Meta>
        </Tooltip>
      )
    },
    {
      id: "duration",
      header: "时长",
      width: 120,
      render: (row) =>
        row.startedAt && row.completedAt ? (
          <Meta mono={false}>
            {formatDistanceStrict(new Date(row.completedAt), new Date(row.startedAt))}
          </Meta>
        ) : null
    },
    {
      id: "findings",
      header: "新发现",
      sortable: true,
      width: 136,
      render: (row) => {
        if (row.status !== SecretScanningScanStatus.Completed) return null;
        if (!row.unresolvedFindings) return String(total(row));
        return (
          <StatusText tone="bad" icon="alert">
            {total(row)}
          </StatusText>
        );
      }
    },
    {
      id: "status",
      header: "状态",
      width: 136,
      render: (row) => <ScanStatus scan={row} />
    }
  ];

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="扫描筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label={`按 ${resource.singularNoun} 搜索扫描记录`}
            placeholder={`按 ${resource.singularNoun} 搜索...`}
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
        label="扫描历史"
        rows={filtered.slice((page - 1) * pageSize, page * pageSize)}
        columns={columns}
        loading={isPending}
        loadingRows={3}
        getRowId={(row) => row.id}
        rowLabel={(row) => `Scan of ${row.resourceName}`}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        rowActions={{
          inline: [
            {
              label: "复制扫描 ID",
              icon: "copy",
              onSelect: async (row) => {
                if (await copyText(row.id))
                  toast({ tone: "ok", title: "扫描 ID 已复制到剪贴板" });
              }
            }
          ]
        }}
        empty={
          scans.length ? (
            <NoResultsState
              onClear={() => {
                setQuery("");
                setPage(1);
              }}
            />
          ) : (
            <EmptyState
              size="sm"
              media="bare"
              icon="history"
              title="暂无扫描记录"
              description={`当扫描 ${resource.singularNoun} 后，扫描结果将显示在此处。`}
            />
          )
        }
        pagination={
          filtered.length > 0 ? (
            <Pagination
              label="扫描页面"
              variant="compact"
              page={page}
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
    </Stack>
  );
};

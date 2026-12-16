import { useMemo, useState } from "react";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import { AuditLogStreamsUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionAuditLogsActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { getProviderUrl } from "@app/helpers/auditLogStreams";
import { AlertResourceType } from "@app/hooks/api/alerts/types";
import type { LogProvider } from "@app/hooks/api/auditLogStreams/enums";
import type { TAuditLogStream } from "@app/hooks/api/auditLogStreams/types";

import { useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { AccessRestricted, orgPermission, RESTRICTED, type Sort } from "../../../access/ui";
import { providerMedia } from "../../../components/provider-label";
import { ResourceAlertAction } from "../../../components/resource-alerts";
import { usePageSize } from "../../../components/use-page-size";
import { useV4Adapter } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import { UpgradeGate } from "../../../license";
import { PRODUCT_LABELS, sortProducts } from "./stream-model";
import { ProviderMedia, providerName, StreamSheet, type StreamSheetState } from "./stream-sheet";

const MAX_PRODUCTS = 2;

const compare = (a: TAuditLogStream, b: TAuditLogStream, columnId: string) =>
  columnId === "url"
    ? getProviderUrl(a).toLowerCase().localeCompare(getProviderUrl(b).toLowerCase())
    : providerName(a.provider).toLowerCase().localeCompare(providerName(b.provider).toLowerCase());

const Products = ({ stream }: { stream: TAuditLogStream }) => {
  const products = sortProducts(stream.filters?.products ?? []);
  const pamSessionActivity = stream.filters?.pamSessionActivity;
  const overflow = products.slice(MAX_PRODUCTS);
  return (
    <Inline gap={4} align="center" wrap={false}>
      {!products.length && <Meta mono={false}>所有产品</Meta>}
      {products.slice(0, MAX_PRODUCTS).map((product) => (
        <Badge key={product} tone="outline">
          {PRODUCT_LABELS[product]}
        </Badge>
      ))}
      {overflow.length > 0 && (
        <Tooltip content={overflow.map((product) => PRODUCT_LABELS[product]).join(", ")}>
          <Badge tone="soft" tabIndex={0}>
            +{overflow.length}
          </Badge>
        </Tooltip>
      )}
      {pamSessionActivity && (
        <Badge
          reason={
            pamSessionActivity.includeOutput
              ? "Commands, queries and requests from PAM sessions, including their output."
              : "Commands, queries and requests from PAM sessions, without their output."
          }
          tone="outline"
        >
          PAM 会话
        </Badge>
      )}
    </Inline>
  );
};

const Failing = ({ stream }: { stream: TAuditLogStream }) => {
  if (!stream.failingSince) return null;
  return (
    <Tooltip
      content={
        <Stack gap={4}>
          <span>开始失败时间 {format(new Date(stream.failingSince), "PPpp")}</span>
          {stream.lastDeliveryError && <span>{stream.lastDeliveryError}</span>}
        </Stack>
      }
    >
      <StatusText tone="bad" icon="alert" tabIndex={0}>
        持续失败
      </StatusText>
    </Tooltip>
  );
};

export const AuditLogStreamsTab = () => {
  const { organization } = useV4Session();
  const adapter = useV4Adapter("auditLogs");
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: plan } = adapter.usePlan(organization.id);
  const { data: streams = [], isPending } = adapter.useStreams();
  const deleteStream = adapter.useDeleteStream();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [sort, setSort] = useState<Sort>({ columnId: "provider", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize("logStreamsTable", 20);
  const [sheet, setSheet] = useState<StreamSheetState>();
  const [deleting, setDeleting] = useState<TAuditLogStream>();
  const [deletePending, setDeletePending] = useState(false);
  const [upgrade, setUpgrade] = useState<string>();

  const providerFilter = (filters.find((filter) => filter.field === "provider")?.values ??
    []) as LogProvider[];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return streams
      .filter(
        (stream) =>
          (!providerFilter.length || providerFilter.includes(stream.provider)) &&
          (providerName(stream.provider).toLowerCase().includes(needle) ||
            getProviderUrl(stream).toLowerCase().includes(needle))
      )
      .sort((a, b) => compare(a, b, sort.columnId) * (sort.direction === "asc" ? 1 : -1));
  }, [streams, query, providerFilter, sort]);

  const canRead = permission.can(
    OrgPermissionAuditLogsActions.Read,
    OrgPermissionSubjects.AuditLogStreams
  );
  if (!permissionPending && !canRead)
    return (
      <AccessRestricted
        missing={[
          orgPermission(OrgPermissionAuditLogsActions.Read, OrgPermissionSubjects.AuditLogStreams)
        ]}
      />
    );

  const canEdit = permission.can(
    OrgPermissionAuditLogsActions.Edit,
    OrgPermissionSubjects.AuditLogStreams
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pageCount);
  const isFiltered = Boolean(query.trim()) || providerFilter.length > 0;
  const edit = (stream: TAuditLogStream) => setSheet({ mode: "edit", stream });

  const columns: DataTableColumn<TAuditLogStream>[] = [
    {
      id: "provider",
      header: "提供商",
      primary: true,
      sortable: true,
      width: 240,
      text: (stream) => providerName(stream.provider),
      render: (stream) => (
        <Inline gap={8} align="center" wrap={false}>
          <ProviderMedia provider={stream.provider} size="sm" />
          {canEdit ? (
            <RowButton onClick={() => edit(stream)}>{providerName(stream.provider)}</RowButton>
          ) : (
            providerName(stream.provider)
          )}
          <Failing stream={stream} />
        </Inline>
      )
    },
    {
      id: "url",
      header: "端点 URL",
      sortable: true,
      grow: true,
      text: (stream) => getProviderUrl(stream),
      render: (stream) => <MiddleTruncate text={getProviderUrl(stream)} />
    },
    {
      id: "products",
      header: "产品",
      width: 320,
      render: (stream) => <Products stream={stream} />
    }
  ];

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="日志流筛选器"
        editor="batched"
        fields={[
          {
            key: "provider",
            label: "提供商",
            type: "multi-select",
            options: [...new Set(streams.map((stream) => stream.provider))].map((provider) => ({
              value: provider,
              label: providerName(provider),
              media: providerMedia("audit-log-stream", provider)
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
            aria-label="搜索日志流"
            placeholder="搜索日志流..."
            slashShortcut
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        }
        actions={
          <Inline gap={8} wrap={false}>
            <ResourceAlertAction
              resourceType={AlertResourceType.AuditLogStream}
              canEdit={canEdit}
            />
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canEdit ? undefined : RESTRICTED}
              onClick={() => {
                if (plan && !plan.auditLogStreams) {
                  setUpgrade("organization.audit-log-stream");
                  return;
                }
                setSheet({ mode: "create" });
              }}
            >
              添加日志流
            </Button>
          </Inline>
        }
      />
      <DataTable
        label="审计日志流"
        rows={filtered.slice((current - 1) * pageSize, current * pageSize)}
        columns={columns}
        loading={isPending}
        loadingRows={3}
        getRowId={(stream) => stream.id}
        rowLabel={(stream) => `${providerName(stream.provider)} log stream`}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        rowActions={{
          inline: [
            {
              label: "编辑日志流",
              icon: "pencil",
              disabledReason: () => (canEdit ? undefined : RESTRICTED),
              onSelect: edit
            }
          ],
          menuLabel: "Log stream options",
          renderMenu: (stream) => (
            <DropdownMenuItem
              variant="destructive"
              disabledReason={canEdit ? undefined : RESTRICTED}
              onSelect={() => setDeleting(stream)}
            >
              <Icon name="trash" />
              删除日志流
            </DropdownMenuItem>
          )
        }}
        empty={
          isFiltered && streams.length ? (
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
              icon="upload"
              title="暂无日志流"
              description="添加日志流以将审计日志发送至外部目标。"
            />
          )
        }
        pagination={
          filtered.length > 0 ? (
            <Pagination
              label="日志流页面"
              variant="compact"
              page={current}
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
      <StreamSheet
        state={sheet}
        onClose={() => setSheet(undefined)}
        onPlanned={() => setUpgrade("organization.log-stream-provider-select")}
      />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" pending={deletePending}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`删除 ${deleting ? providerName(deleting.provider) : ""} 日志流？`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              审计日志将停止发送到此目标。您无法撤销此操作。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async (event) => {
                event.preventDefault();
                if (!deleting) return;
                const name = providerName(deleting.provider);
                setDeletePending(true);
                try {
                  await deleteStream.mutateAsync({
                    auditLogStreamId: deleting.id,
                    provider: deleting.provider
                  });
                } catch (error) {
                  failed(`Failed to delete the ${name} log stream`, error);
                  return;
                } finally {
                  setDeletePending(false);
                }
                saved(`${name} log stream deleted`);
                setDeleting(undefined);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <UpgradeGate
        intent={AuditLogStreamsUpgradeIntent}
        paywallKey={upgrade ?? "organization.audit-log-stream"}
        isOpen={Boolean(upgrade)}
        onOpenChange={(open) => !open && setUpgrade(undefined)}
      />
    </Stack>
  );
};

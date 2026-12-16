import { useMemo, useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList, type DataListItem } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams, useSearch } from "@tanstack/react-router";
import { StethoscopeIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import { Timezone } from "@app/helpers/datetime";
import { getPkiSyncFailureMessage } from "@app/helpers/pkiSyncs";
import { eventToNameMap, userAgentTypeToNameMap } from "@app/hooks/api/auditLogs/constants";
import { ActorType, EventType } from "@app/hooks/api/auditLogs/enums";
import type { Actor, AuditLog } from "@app/hooks/api/auditLogs/types";
import { PkiSyncStatus } from "@app/hooks/api/pkiSyncs/enums";
import type { TPkiSync } from "@app/hooks/api/pkiSyncs/types";

import { Dash } from "../../access/org/detail-parts";
import { formatDateTime } from "../../access/roles";
import { toast } from "../../access/toast";
import { EditDetailsButton, RESTRICTED } from "../../access/ui";
import { providerMedia } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { orgHref, useGo, v4Path } from "../../links";
import { TruncatedValue } from "../../networking/truncated-value";
import { LogDetails } from "../../organization/AuditLogsPage/AuditLogsPage";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { EditPkiSyncSheet, type PkiSyncEditSection } from "../components/pki-syncs/edit-sync-sheet";
import { notifyUnhandledHostCommandError } from "../components/pki-syncs/options/host-command-errors";
import {
  copySyncId,
  PkiSyncScopeProvider,
  usePkiSyncOption,
  usePkiSyncPermissions
} from "../components/pki-syncs/shared";
import { hasFieldMappings } from "../components/pki-syncs/steps";
import {
  AutoSyncOff,
  PkiSyncDialog,
  type PkiSyncDialogKind,
  PkiSyncMenuItems,
  SyncJobs,
  SyncStatus,
  usePkiSyncActions
} from "../components/pki-syncs/sync-parts";
import { PkiSyncCertificatesCard } from "./certificates-card";
import { usePkiSyncDestinationItems } from "./destination-items";
import { PkiSyncIisBindingsCard } from "./iis-bindings-card";
import { PkiSyncCommandsCard, pkiSyncFieldMappingItems, pkiSyncOptionItems } from "./options-items";

const route = v4Path("/organizations/$orgId/cert-manager/integrations/$syncId");

const LOG_PAGE_SIZE = 50;
const MAX_LOG_DAYS = 60;
const SYNC_EVENTS = [
  EventType.PKI_SYNC_SYNC_CERTIFICATES,
  EventType.PKI_SYNC_IMPORT_CERTIFICATES,
  EventType.PKI_SYNC_REMOVE_CERTIFICATES,
  EventType.PKI_SYNC_HEALTH_CHECK
];

const actorName = (actor: Actor) => {
  if (actor.type === ActorType.USER) return actor.metadata.email;
  if (actor.type === ActorType.IDENTITY || actor.type === ActorType.SERVICE)
    return actor.metadata.name;
  return actor.type === ActorType.PLATFORM ? "Platform" : actor.type;
};

const logColumns = (onOpen: (log: AuditLog) => void): DataTableColumn<AuditLog>[] => [
  {
    id: "time",
    header: "时间",
    width: 200,
    render: (log) => <Meta>{formatDateTime(log.createdAt)}</Meta>
  },
  {
    id: "event",
    header: "事件",
    primary: true,
    grow: true,
    text: (log) => eventToNameMap[log.event.type] ?? log.event.type,
    render: (log) => (
      <RowButton onClick={() => onOpen(log)}>
        {eventToNameMap[log.event.type] ?? log.event.type}
      </RowButton>
    )
  },
  {
    id: "actor",
    header: "参与者",
    width: 220,
    text: (log) => actorName(log.actor),
    render: (log) => <MiddleTruncate text={actorName(log.actor)} />
  },
  {
    id: "source",
    header: "来源",
    width: 160,
    dropFirst: true,
    render: (log) => userAgentTypeToNameMap[log.userAgentType] ?? log.userAgentType
  }
];

const LogsCard = ({ sync }: { sync: TPkiSync }) => {
  const { organization } = useV4Session();
  const { data: plan } = useV4Adapter("auditLogs").usePlan(organization.id);
  const days = Math.min(plan?.auditLogsRetentionDays ?? (plan ? Infinity : 30), MAX_LOG_DAYS);
  const [opened, setOpened] = useState<AuditLog | null>(null);
  const columns = useMemo(() => logColumns(setOpened), []);
  const [range] = useState(() => {
    const endDate = new Date();
    return { endDate, startDate: new Date(endDate.getTime() - days * 24 * 3600 * 1000) };
  });
  const logs = useV4Adapter("org").useAuditLogs(
    {
      ...range,
      limit: LOG_PAGE_SIZE,
      eventType: SYNC_EVENTS,
      eventMetadata: { syncId: sync.id },
      projectId: sync.projectId
    },
    sync.projectId
  );
  if (plan && !plan.auditLogs)
    return (
      <Card variant="framed" title="同步日志">
        <EmptyState
          size="sm"
          icon="lock"
          title="升级您的方案以查看同步日志"
          actions={
            <Button variant="outline" asChild>
              <a href={orgHref(organization.id, "/billing")}>查看方案</a>
            </Button>
          }
        />
      </Card>
    );
  const rows = logs.error ? [] : (logs.data?.pages ?? []).flat();
  const canLoadMore = logs.hasNextPage && logs.data?.pages.at(-1)?.length === LOG_PAGE_SIZE;
  return (
    <Card variant="framed" title="同步日志" footerPlacement="frame">
      <DataTable
        label="同步日志"
        persistentStatus={
          rows.length > 0
            ? `${rows.length.toLocaleString("en-US")}${canLoadMore ? "+" : ""} events in the last ${days} days`
            : `Last ${days} days`
        }
        loadMore={
          canLoadMore
            ? { loading: logs.isFetchingNextPage, onClick: () => logs.fetchNextPage() }
            : undefined
        }
        rows={rows}
        columns={columns}
        loading={logs.isPending && !logs.error}
        loadingRows={3}
        getRowId={(log) => log.id}
        rowLabel={(log) => `${log.event.type} at ${formatDateTime(log.createdAt)}`}
        empty={
          logs.error ? (
            <EmptyState
              size="sm"
              media="bare"
              icon="alert-c"
              title="无法加载同步日志"
              actions={
                <Button variant="outline" onClick={() => logs.refetch()}>
                  重试
                </Button>
              }
            />
          ) : (
            <EmptyState size="sm" media="bare" icon="history" title="暂无同步事件" />
          )
        }
      />
      <LogDetails log={opened} timezone={Timezone.Local} onClose={() => setOpened(null)} />
    </Card>
  );
};

const SyncDetails = ({
  sync,
  backHref,
  backLabel
}: {
  sync: TPkiSync;
  backHref: string;
  backLabel: string;
}) => {
  const go = useGo();
  const actions = usePkiSyncActions();
  const permissions = usePkiSyncPermissions(sync);
  const { syncOption } = usePkiSyncOption(sync.destination);
  const runHealthCheck = useV4Adapter("pkiSyncs").useRunHealthCheck();
  const [dialog, setDialog] = useState<PkiSyncDialogKind>();
  const [editing, setEditing] = useState<PkiSyncEditSection>();
  const destinationItems = usePkiSyncDestinationItems(sync);
  const mappingItems = pkiSyncFieldMappingItems(sync);
  const failure = getPkiSyncFailureMessage(sync.syncStatus, sync.lastSyncMessage);
  const hasHealthCheck = Boolean(
    syncOption?.canRunHealthCheckCommand &&
    (sync.syncOptions as { healthCheckCommand?: string }).healthCheckCommand
  );

  const editButton = (section: PkiSyncEditSection, label: string) => (
    <EditDetailsButton
      label={label}
      allowed={permissions.canEdit}
      onClick={() => setEditing(section)}
    />
  );

  const runCheck = async () => {
    let result;
    try {
      result = await runHealthCheck.mutateAsync({
        syncId: sync.id,
        destination: sync.destination,
        projectId: sync.projectId
      });
    } catch (error) {
      notifyUnhandledHostCommandError(error, "Couldn't run the health check");
      return;
    }
    const passed = result.status === PkiSyncStatus.Succeeded;
    toast({
      tone: passed ? "ok" : "bad",
      title: passed ? "健康检查通过" : "健康检查失败",
      description:
        result.output || result.failureDetail || result.message || "主机未返回输出。"
    });
  };

  const details: DataListItem[] = [
    ["Name", sync.name],
    ["Description", sync.description || <Dash key="description" />],
    ["ID", <TruncatedValue key="id" value={sync.id} copyLabel="Copy sync ID" />],
    ["Status", <SyncStatus key="status" sync={sync} badge="sm" />],
    ["Auto-sync", sync.isAutoSyncEnabled ? "Enabled" : "Disabled"],
    [
      "Last synced",
      sync.lastSyncedAt ? formatDateTime(String(sync.lastSyncedAt)) : <Dash key="last" />
    ],
    ...(failure ? [["Last sync error", failure] as DataListItem] : []),
    ["Created", formatDateTime(String(sync.createdAt))]
  ];

  return (
    <TooltipProvider>
      <PageTitle title={sync.name} />
      <Stack gap={24}>
        <PageHeader
          breadcrumb={[{ label: backLabel, href: backHref }]}
          title={sync.name}
          media={providerMedia("pki-sync", sync.destination, "xl")}
          badges={
            <Inline gap={8} align="center" wrap={false}>
              <SyncStatus sync={sync} badge="control-sm" />
              {!sync.isAutoSyncEnabled && <AutoSyncOff badge="control-sm" />}
              <SyncJobs
                sync={sync}
                canImport={Boolean(syncOption?.canImportCertificates)}
                badge="control-sm"
              />
            </Inline>
          }
          actions={
            <Inline gap={8} wrap={false}>
              <Button
                variant="outline"
                icon="sync"
                disabledReason={permissions.canTriggerSync ? undefined : RESTRICTED}
                onClick={() => actions.triggerSync(sync)}
              >
                触发同步
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button layout="trigger" variant="outline" icon="more">
                    更多
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {hasHealthCheck && (
                    <DropdownMenuItem
                      disabledReason={
                        (!permissions.canTriggerSync && RESTRICTED) ||
                        (runHealthCheck.isPending ? "A health check is running" : undefined)
                      }
                      onSelect={runCheck}
                    >
                      <Icon icon={StethoscopeIcon} />
                      运行健康检查
                    </DropdownMenuItem>
                  )}
                  <PkiSyncMenuItems
                    sync={sync}
                    permissions={permissions}
                    onOpen={setDialog}
                    onToggleAutoSync={() => actions.toggleAutoSync(sync)}
                    onCopyId={() => copySyncId(sync)}
                  />
                </DropdownMenuContent>
              </DropdownMenu>
            </Inline>
          }
        />
        <DetailLayout
          asideLabel="Sync details"
          aside={
            <Card
              variant="framed"
              title="详情"
              action={editButton("details", "Edit sync details")}
            >
              <DataList variant="props" density="compact" items={details} />
            </Card>
          }
          secondary={
            <>
              <Card
                variant="framed"
                title="目标"
                action={editButton("destination", "Edit destination")}
              >
                <DataList variant="props" density="compact" items={destinationItems} />
              </Card>
              {hasFieldMappings(sync.destination) && mappingItems.length > 0 && (
                <Card
                  variant="framed"
                  title="字段映射"
                  action={editButton("mappings", "Edit field mappings")}
                >
                  <DataList variant="props" density="compact" items={mappingItems} />
                </Card>
              )}
              <Card
                variant="framed"
                title="同步选项"
                action={editButton("options", "Edit sync options")}
              >
                <DataList variant="props" density="compact" items={pkiSyncOptionItems(sync)} />
              </Card>
              <PkiSyncCommandsCard
                pkiSync={sync}
                action={editButton("hostCommands", "Edit host commands")}
              />
            </>
          }
        >
          <PkiSyncIisBindingsCard
            pkiSync={sync}
            action={editButton("iisBindings", "Edit IIS bindings")}
          />
          <PkiSyncCertificatesCard
            pkiSync={sync}
            onEditCertificates={() => setEditing("certificates")}
          />
          <LogsCard sync={sync} />
        </DetailLayout>
      </Stack>
      <PkiSyncDialog
        dialog={dialog ? { kind: dialog, sync } : undefined}
        onClose={() => setDialog(undefined)}
        onDeleted={() => go(backHref)}
      />
      {editing && (
        <EditPkiSyncSheet sync={sync} section={editing} onClose={() => setEditing(undefined)} />
      )}
    </TooltipProvider>
  );
};

const SyncLoader = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const { syncId } = useParams({ from: route });
  const { fromApplication } = useSearch({ from: route });
  const go = useGo();
  const { data: sync, isPending, error } = useV4Adapter("pkiSyncs").useSync({ syncId, projectId });
  const backHref = fromApplication
    ? orgHref(
        orgId,
        `/cert-manager/applications/${encodeURIComponent(fromApplication)}?selectedTab=syncs`
      )
    : orgHref(orgId, "/cert-manager/integrations");
  const backLabel = fromApplication ?? "Certificate syncs";

  if (isPending && !error)
    return (
      <>
        <PageTitle title="证书同步" />
        <Loader size="page" label="正在加载证书同步" />
      </>
    );
  if (!sync)
    return (
      <>
        <PageTitle title="证书同步" />
        <EmptyState
          icon="alert-c"
          title="无法加载此证书同步"
          description="它可能已被删除，或你没有访问权限。"
          actions={
            <Button variant="outline" onClick={() => go(backHref)}>
              返回 {fromApplication ?? "证书同步"}
            </Button>
          }
        />
      </>
    );

  return (
    <PkiSyncScopeProvider
      value={{
        orgId,
        projectId,
        applicationId: sync.applicationId ?? undefined,
        returnTo: orgHref(orgId, `/cert-manager/integrations/${sync.id}`)
      }}
    >
      <SyncDetails sync={sync} backHref={backHref} backLabel={backLabel} />
    </PkiSyncScopeProvider>
  );
};

export const PkiSyncDetailsByIDPage = () => {
  const { orgId } = useParams({ from: route });
  const { projectId, isPending } = useCertManagerProjectId(orgId);
  if (isPending)
    return (
      <>
        <PageTitle title="证书同步" />
        <Loader size="page" label="正在加载证书同步" />
      </>
    );
  if (!projectId)
    return (
      <>
        <PageTitle title="证书同步" />
        <CertManagerNotSetUp orgId={orgId} />
      </>
    );
  return <SyncLoader orgId={orgId} projectId={projectId} />;
};

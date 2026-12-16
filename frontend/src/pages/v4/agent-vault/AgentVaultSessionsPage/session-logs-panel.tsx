import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DateRangePicker, type DateRangePreset } from "@infisical/cipher/ui/date-range-picker";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Select } from "@infisical/cipher/ui/select";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { Link } from "@tanstack/react-router";
import { endOfMinute, format, startOfDay, subHours, subMinutes } from "date-fns";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { hostPatternCovers } from "@app/helpers/agentVaultHostPattern";
import { mcpAppLabel } from "@app/helpers/agentVaultMcpApps";
import { canManageAgentVaultServices } from "@app/helpers/agentVaultPermissions";
import {
  isInfisicalLogHost,
  isInfisicalSessionEndpointRequest
} from "@app/helpers/agentVaultSessionLogs";
import { isInfisicalCloud } from "@app/helpers/platform";
import {
  AgentVaultServiceType,
  AgentVaultSessionLogDecision,
  AgentVaultSessionLogStorageType,
  AgentVaultSessionStatus
} from "@app/hooks/api/agentVault/enums";
import {
  AGENT_VAULT_SESSION_LOG_LIVE_POLL_MS,
  getSessionLogStorageError
} from "@app/hooks/api/agentVault/queries";
import { sessionLogChunkKey } from "@app/hooks/api/agentVault/sessionLogDecrypt";
import type {
  TAgentVaultSession,
  TAgentVaultSessionLogRecord
} from "@app/hooks/api/agentVault/types";
import {
  sessionLogRecordKey,
  useAgentVaultSessionLogTimeline
} from "@app/hooks/api/agentVault/useAgentVaultSessionLogTimeline";

import { useProjectPermission } from "../../access/permissions";
import { useFillHeight } from "../../components/use-fill-height";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { UpgradeDialog } from "../AgentVaultSettingsPage/session-logs/upgrade-dialog";
import { ServiceSheet } from "../resources/service-sheet";
import { ServiceIcon } from "../resources/shared";
import { SessionLogLlmRequest } from "./session-llm-usage";
import { SessionLogDetailsDialog } from "./session-log-details-dialog";
import {
  chunkIdTime,
  countSessionLogArrivals,
  decisionPresentation,
  GAP_EXPLANATION,
  groupSessionLogGaps,
  hostPatternFor,
  isNativeSessionLogRecord,
  isProxyAnswered,
  isSessionEndpoint,
  matchesSessionLogSearch,
  nativeSessionLogSearchTerm,
  SESSION_LOG_OUTCOMES,
  sessionEndTailDeadline,
  sessionLogMethodLabel,
  sessionLogOutcome,
  sessionLogRequestSummary,
  sessionLogSearchTerm,
  type TLogRange
} from "./session-logs";

import css from "./session-logs-panel.module.css";

const FILTER_SEARCH_STEP = 5000;
const EMPTY_PAGE_STEP = 5;
const UPLOAD_RECHECK_MS = 15_000;
// Cipher's default row height. The table is told it so the scroll math here and its virtual rows share one number.
const ROW_HEIGHT = 40;
const MIN_TABLE_HEIGHT = 320;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
const WALK_AHEAD_ROWS = 30;

type TLiveState = "live" | "reconnecting" | "paused" | "ended";

const LIVE_STATE: Record<TLiveState, { label: string; tone: "ok" | "warn" | "outline" }> = {
  live: { label: "实时", tone: "ok" },
  reconnecting: { label: "正在重新连接", tone: "warn" },
  paused: { label: "已暂停", tone: "outline" },
  ended: { label: "会话已结束", tone: "outline" }
};

const liveStateDescription = (state: TLiveState, recordCount: number) => {
  if (state === "live") return "New requests show up here within about a minute.";
  if (state === "reconnecting")
    return `Couldn't check for new requests. Trying again every ${AGENT_VAULT_SESSION_LOG_LIVE_POLL_MS / 1000} seconds.`;
  if (state === "paused")
    return `Showing the most recent ${recordCount.toLocaleString()} requests. Pick a time range to see further back.`;
  return "Its last requests can take up to a minute to show up.";
};

const useLiveTail = (session: TAgentVaultSession) => {
  const [range, setRange] = useState<TLogRange | null>(null);
  const [isRangeOpen, setIsRangeOpen] = useState(true);
  const applyRange = (next: TLogRange | null) => {
    setRange(next);
    setIsRangeOpen(!next || next.to.getTime() > Date.now());
  };
  useEffect(() => {
    if (!range || !isRangeOpen) return undefined;
    const remaining = range.to.getTime() - Date.now();
    if (remaining > MAX_TIMEOUT_MS) return undefined;
    const timer = setTimeout(() => setIsRangeOpen(false), Math.max(remaining, 0));
    return () => clearTimeout(timer);
  }, [range, isRangeOpen]);

  const isActive = session.status === AgentVaultSessionStatus.Active;
  const tailEndsAt = sessionEndTailDeadline(session);
  const [endTail, setEndTail] = useState(() => ({
    endsAt: tailEndsAt,
    isOpen: tailEndsAt !== null && tailEndsAt > Date.now()
  }));
  if (endTail.endsAt !== tailEndsAt)
    setEndTail({ endsAt: tailEndsAt, isOpen: tailEndsAt !== null && tailEndsAt > Date.now() });
  useEffect(() => {
    const { endsAt, isOpen } = endTail;
    if (endsAt === null || !isOpen) return undefined;
    const timer = setTimeout(
      () => setEndTail({ endsAt, isOpen: false }),
      Math.max(endsAt - Date.now(), 0)
    );
    return () => clearTimeout(timer);
  }, [endTail]);
  const isTailingEnd = endTail.endsAt === tailEndsAt && endTail.isOpen;

  const liveScope = [session.id, range?.from.getTime(), range?.to.getTime()].join("|");
  const [budgetLatch, setBudgetLatch] = useState({ scope: liveScope, isOver: false });
  if (budgetLatch.scope !== liveScope) setBudgetLatch({ scope: liveScope, isOver: false });
  const isPausedForBudget = budgetLatch.scope === liveScope && budgetLatch.isOver;
  const canTail = (isActive || isTailingEnd) && isRangeOpen;

  return {
    range,
    applyRange,
    isActive,
    canTail,
    isLive: canTail && !isPausedForBudget,
    isPausedForBudget,
    pauseForBudget: () => setBudgetLatch({ scope: liveScope, isOver: true })
  };
};

const useNewRequests = ({
  scroller,
  visible,
  arrivals,
  resetKey
}: {
  scroller: HTMLDivElement | null;
  visible: TAgentVaultSessionLogRecord[];
  arrivals: Map<string, number>;
  resetKey: string;
}) => {
  const [counted, setCounted] = useState({ key: resetKey, count: 0 });
  if (counted.key !== resetKey) setCounted({ key: resetKey, count: 0 });
  const shownBefore = useRef(visible);
  const countedAt = useRef<number | null>(null);

  useLayoutEffect(() => {
    const before = shownBefore.current;
    if (before === visible) {
      countedAt.current ??= Date.now();
      return;
    }
    shownBefore.current = visible;
    const since = countedAt.current ?? Date.now();
    countedAt.current = Date.now();
    if (!scroller || scroller.scrollTop === 0) return;
    const topIndex = Math.floor(scroller.scrollTop / ROW_HEIGHT);
    const anchor = before[topIndex];
    if (!anchor) return;
    const anchorKey = sessionLogRecordKey(anchor);
    const index = visible.findIndex((record) => sessionLogRecordKey(record) === anchorKey);
    if (index < 0) return;
    if (index !== topIndex) scroller.scrollBy({ top: (index - topIndex) * ROW_HEIGHT });
    const landedAbove = countSessionLogArrivals(visible.slice(0, index), arrivals, since);
    if (landedAbove) setCounted((prev) => ({ ...prev, count: prev.count + landedAbove }));
  }, [visible, arrivals, scroller]);

  const hasNew = counted.count > 0;
  useEffect(() => {
    if (!scroller || !hasNew) return undefined;
    const clearAtTop = () => {
      if (scroller.scrollTop < 1) setCounted((prev) => ({ ...prev, count: 0 }));
    };
    scroller.addEventListener("scroll", clearAtTop, { passive: true });
    return () => scroller.removeEventListener("scroll", clearAtTop);
  }, [hasNew, scroller]);

  return {
    newRequestCount: counted.count,
    showNewRequests: () => {
      setCounted((prev) => ({ ...prev, count: 0 }));
      scroller?.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
};

const useLastVisibleRow = (scroller: HTMLDivElement | null) => {
  const [lastRow, setLastRow] = useState(0);
  useEffect(() => {
    if (!scroller) return undefined;
    const measure = () =>
      setLastRow(Math.ceil((scroller.scrollTop + scroller.clientHeight) / ROW_HEIGHT));
    measure();
    scroller.addEventListener("scroll", measure, { passive: true });
    return () => scroller.removeEventListener("scroll", measure);
  }, [scroller]);
  return lastRow;
};

const OutcomeBadge = ({ record }: { record: TAgentVaultSessionLogRecord }) => {
  const { label, tone, icon } = decisionPresentation(record.decision);
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
};

const upstreamOf = (record: TAgentVaultSessionLogRecord) =>
  !isNativeSessionLogRecord(record) && !isProxyAnswered(record.decision) && record.status
    ? record.status
    : null;

const hostLabelOf = (record: TAgentVaultSessionLogRecord) =>
  isNativeSessionLogRecord(record) && record.service ? record.service : record.host;

// How the request arrived, when not through the forward proxy. A value this frontend doesn't know yet is shown as
// written.
const VIA_LABELS: Record<string, string> = {
  "mcp-gateway": "MCP gateway"
};

// A request an app made through an MCP gateway says so, and which app, on hover: every row of such a session
// is the same, so it isn't repeated in the row itself.
const requestOriginOf = ({ via, client }: TAgentVaultSessionLogRecord) =>
  [
    via ? `Through the ${VIA_LABELS[via] ?? via}` : null,
    client ? `From ${mcpAppLabel(client)}` : null
  ].filter((line): line is string => Boolean(line));

const logColumns = (
  setOpened: (record: TAgentVaultSessionLogRecord) => void
): DataTableColumn<TAgentVaultSessionLogRecord>[] => [
  {
    id: "time",
    header: "时间",
    width: 216,
    mono: true,
    render: (record) => format(new Date(record.ts), "MMM dd, yyyy HH:mm:ss")
  },
  {
    id: "method",
    header: "方式",
    width: 96,
    mono: true,
    dropFirst: true,
    text: (record) => sessionLogMethodLabel(record)
  },
  {
    id: "host",
    header: "主机",
    primary: true,
    width: 200,
    text: (record) => hostLabelOf(record),
    render: (record) => {
      const icon = (
        <ServiceIcon
          hostPattern={
            isSessionEndpoint(record.decision) || isInfisicalLogHost(record)
              ? "infisical.com"
              : record.host
          }
          serviceType={record.serviceType}
        />
      );
      const origin = requestOriginOf(record);
      return (
        <Inline gap={8} align="center" wrap={false} style={{ minWidth: 0 }}>
          {origin.length ? (
            <Tooltip content={origin.join(". ")}>
              <span role="img" aria-label={origin.join(". ")}>
                {icon}
              </span>
            </Tooltip>
          ) : (
            icon
          )}
          <RowButton onClick={() => setOpened(record)}>{hostLabelOf(record)}</RowButton>
        </Inline>
      );
    }
  },
  {
    id: "request",
    header: "请求",
    grow: true,
    mono: true,
    text: (record) => sessionLogRequestSummary(record) ?? "",
    render: (record) =>
      record.llm && record.serviceType !== AgentVaultServiceType.Mcp ? (
        <SessionLogLlmRequest path={record.path} llm={record.llm} />
      ) : (
        sessionLogRequestSummary(record)
      )
  },
  {
    id: "upstream",
    header: "上游",
    width: 96,
    mono: true,
    dropFirst: true,
    render: (record) => {
      const status = upstreamOf(record);
      if (!status || status < 400) return status;
      return <StatusText tone={status >= 500 ? "bad" : "warn"}>{status}</StatusText>;
    }
  },
  {
    id: "outcome",
    header: "结果",
    width: 140,
    render: (record) => <OutcomeBadge record={record} />
  }
];

const ALL_OUTCOMES = "all";
const OUTCOME_OPTIONS = [
  { value: ALL_OUTCOMES, label: "所有结果" },
  ...SESSION_LOG_OUTCOMES.map(({ decision, label }) => ({ value: decision, label }))
];

const livePresets = (): DateRangePreset[] => {
  const now = new Date();
  return [
    { label: "最近 15 分钟", range: { from: subMinutes(now, 15), to: now } },
    { label: "最近 1 小时", range: { from: subHours(now, 1), to: now } },
    { label: "最近 24 小时", range: { from: subHours(now, 24), to: now } }
  ];
};

const SettingsLink = ({
  orgId,
  projectId,
  variant = "outline"
}: {
  orgId: string;
  projectId: string;
  variant?: "outline" | "accent";
}) => (
  <Button variant={variant} size={variant === "outline" ? "sm" : undefined} asChild>
    <Link
      to={v4Path("/organizations/$orgId/projects/agent-vault/$projectId/settings")}
      params={{ orgId, projectId }}
      search={{ selectedTab: "tab-session-logs" }}
    >
      前往设置
    </Link>
  </Button>
);

const StorageErrorSettingsLink = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const { data } = useV4Adapter("agentVaultSettings").useSessionLogSettings(orgId, projectId);
  if (data?.settings?.storage.type === AgentVaultSessionLogStorageType.Default) return null;
  return <SettingsLink orgId={orgId} projectId={projectId} />;
};

export const SessionLogsPanel = ({
  orgId,
  projectId,
  session
}: {
  orgId: string;
  projectId: string;
  session: TAgentVaultSession;
}) => {
  const { permission } = useProjectPermission(projectId);
  const canEditSessionLogSettings = permission.can(
    ProjectPermissionActions.Edit,
    ProjectPermissionSub.Settings
  );
  const canAddService = canManageAgentVaultServices(permission);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [opened, setOpened] = useState<TAgentVaultSessionLogRecord | null>(null);
  const [serviceRequest, setServiceRequest] = useState<{ host: string; path: string } | null>(null);
  const bundle = session.accessBundle;
  const { data: bundleDetail } = useV4Adapter("agentVaultResources").useAccessBundle(
    projectId,
    canAddService ? (bundle?.id ?? "") : ""
  );
  const columns = useMemo(() => {
    const base = logColumns(setOpened);
    if (!canAddService || !bundle?.id || !bundleDetail) return base;
    const covered = bundleDetail.services.flatMap((service) =>
      "hostPattern" in service ? service.hostPattern.split(",").map((host) => host.trim()) : []
    );
    const isCovered = (record: TAgentVaultSessionLogRecord) =>
      covered.some((pattern) => hostPatternCovers(pattern, record.host, record.port));
    const isAddable = (record: TAgentVaultSessionLogRecord) =>
      !record.service &&
      !isNativeSessionLogRecord(record) &&
      (record.decision === AgentVaultSessionLogDecision.Blocked ||
        record.decision === AgentVaultSessionLogDecision.Passthrough) &&
      !isInfisicalSessionEndpointRequest(record) &&
      !isCovered(record);
    const addColumn: DataTableColumn<TAgentVaultSessionLogRecord> = {
      id: "add-service",
      header: "添加服务",
      hideHeader: true,
      actions: true,
      render: (record) =>
        isAddable(record) ? (
          <Tooltip content={`将 ${record.host} 添加到 ${bundle.name}`}>
            <Button
              variant="ghost"
              size="icon-row"
              icon="plus"
              iconOnly
              onClick={() => setServiceRequest({ host: hostPatternFor(record), path: record.path })}
            >
              添加服务
            </Button>
          </Tooltip>
        ) : null
    };
    return [...base, addColumn];
  }, [canAddService, bundle, bundleDetail]);
  const [search, setSearch] = useState("");
  const [tableRef, tableHeight] = useFillHeight<HTMLDivElement>();
  const [decisionFilter, setDecisionFilter] = useState<string>();
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const attachScroller = useCallback((node: HTMLDivElement | null) => {
    if (node) setScroller(node);
  }, []);

  const { range, applyRange, isActive, canTail, isLive, isPausedForBudget, pauseForBudget } =
    useLiveTail(session);
  const { history, live, arrived, isLiveGapUnfilled } = useV4Adapter("agentVault").useSessionLogs(
    orgId,
    projectId,
    session.id,
    {
      isLive,
      from: range?.from,
      to: range?.to
    }
  );
  const retryLive = () => live.refetch().catch(() => {});
  const {
    data,
    isPending,
    isPlaceholderData,
    isError,
    isFetching,
    isRefetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError
  } = history;

  const pages = useMemo(() => {
    if (!data) return undefined;
    return arrived ? [arrived, ...data.pages] : data.pages;
  }, [data, arrived]);
  const [now, setNow] = useState(() => Date.now());
  const {
    records,
    hasOpenedRecords,
    gaps,
    arrivals,
    isTruncated,
    isOverByteBudget,
    hasUploadingChunks
  } = useAgentVaultSessionLogTimeline(pages, now, range?.from.getTime(), range?.to.getTime());

  useEffect(() => {
    if (!hasUploadingChunks) return undefined;
    const timer = setTimeout(() => {
      setNow(Date.now());
      if (!isLive || document.visibilityState === "hidden")
        refetch({ cancelRefetch: false }).catch(() => {});
    }, UPLOAD_RECHECK_MS);
    return () => clearTimeout(timer);
  }, [hasUploadingChunks, isLive, now, refetch]);
  useEffect(() => {
    if (isOverByteBudget && !isPlaceholderData && !isPausedForBudget) pauseForBudget();
  }, [isOverByteBudget, isPlaceholderData, isPausedForBudget, pauseForBudget]);
  const isLoadError = isError && !data;

  const isEnabled = pages?.[0]?.sessionLogs.enabled ?? false;
  const disabledReason = pages?.[0]?.sessionLogs.disabledReason ?? null;
  const isDefaultStorage =
    pages?.[0]?.sessionLogs.storageType === AgentVaultSessionLogStorageType.Default;
  const isRecordable = pages?.[0]?.sessionLogs.isRecordable ?? true;
  const isWatching = isLive && isEnabled && isRecordable;
  let liveState: TLiveState | null = null;
  if (canTail && isPausedForBudget) liveState = "paused";
  else if (isWatching && live.isError) liveState = "reconnecting";
  else if (isWatching && !isActive) liveState = "ended";
  else if (isWatching) liveState = "live";
  const hasChunks = (pages ?? []).some((page) => page.chunks.length > 0);
  const storageError = data ? null : getSessionLogStorageError(history.error);

  const visible = useMemo(
    () =>
      records.filter(
        (record) =>
          (!decisionFilter || sessionLogOutcome(record.decision) === decisionFilter) &&
          matchesSessionLogSearch(record, search)
      ),
    [records, search, decisionFilter]
  );

  const hasBrowserFilter =
    Boolean(sessionLogSearchTerm(search) || nativeSessionLogSearchTerm(search)) ||
    Boolean(decisionFilter);
  const isFiltered = hasBrowserFilter || Boolean(range);

  const { searched, emptyRun, oldestChunkAt } = useMemo(
    () =>
      (data?.pages ?? []).reduce(
        (totals, page) => {
          const openedCount = page.chunks.reduce(
            (sum, chunk) => sum + (page.decrypted[sessionLogChunkKey(chunk)]?.records.length ?? 0),
            0
          );
          const lastRequestTimes = page.chunks.map((chunk) => chunkIdTime(chunk.chunkId).getTime());
          return {
            searched: totals.searched + openedCount,
            emptyRun: openedCount ? 0 : totals.emptyRun + 1,
            oldestChunkAt: lastRequestTimes.length
              ? Math.min(totals.oldestChunkAt ?? Infinity, ...lastRequestTimes)
              : totals.oldestChunkAt
          };
        },
        { searched: 0, emptyRun: 0, oldestChunkAt: null as number | null }
      ),
    [data]
  );
  const loadedPages = data?.pages.length ?? 0;
  const filterKey = [
    sessionLogSearchTerm(search),
    nativeSessionLogSearchTerm(search),
    decisionFilter,
    range?.from.getTime(),
    range?.to.getTime()
  ].join("|");
  const nextAllowance = () => ({
    filterKey,
    until: searched + FILTER_SEARCH_STEP,
    pagesAt: loadedPages
  });
  const [allowance, setAllowance] = useState(nextAllowance);
  if (!isPlaceholderData && allowance.filterKey !== filterKey) setAllowance(nextAllowance());
  const searchOlder = () => setAllowance(nextAllowance());
  const isSearchPaused =
    hasNextPage &&
    !isTruncated &&
    ((hasBrowserFilter && searched >= allowance.until) ||
      Math.min(emptyRun, loadedPages - allowance.pagesAt) >= EMPTY_PAGE_STEP);
  const isFirstPageLoaded = Boolean(data?.pages.length) && !isPlaceholderData;
  const lastPage = data?.pages[data.pages.length - 1];
  const searchedBackTo =
    lastPage?.nextCursor && oldestChunkAt !== null ? new Date(oldestChunkAt) : null;

  const lastVisibleRow = useLastVisibleRow(scroller);
  useEffect(() => {
    if (
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError ||
      isPlaceholderData ||
      isTruncated ||
      isSearchPaused
    )
      return;
    if (isFirstPageLoaded && lastVisibleRow >= visible.length - WALK_AHEAD_ROWS)
      fetchNextPage({ cancelRefetch: false }).catch(() => {});
  }, [
    lastVisibleRow,
    visible.length,
    isFirstPageLoaded,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isPlaceholderData,
    isTruncated,
    isSearchPaused,
    fetchNextPage
  ]);
  const { newRequestCount, showNewRequests } = useNewRequests({
    scroller,
    visible,
    arrivals,
    resetKey: `${session.id}|${filterKey}`
  });

  const isOpening = (isPending || isPlaceholderData) && visible.length === 0;
  const isSearchFailed = isFiltered && isFetchNextPageError;
  const isWalkingBack =
    isFirstPageLoaded && hasNextPage && !isSearchPaused && !isTruncated && !isFetchNextPageError;
  const isStillSearching = isFiltered && isWalkingBack;
  const isStillLoading = !isFiltered && records.length === 0 && isWalkingBack;
  const isUnreachable =
    gaps.length > 0 && !hasOpenedRecords && gaps.every((gap) => gap.reason === "fetch");
  // Hidden until the first page says there are logs to search, since logs that are off, off-plan or unreadable
  // replace the whole panel. An active filter keeps it so the filter can always be cleared.
  const canSearch =
    !isPending && (isFiltered || (!isLoadError && (hasChunks || Boolean(hasNextPage))));

  const retryButton = (
    <Button
      variant="outline"
      size="sm"
      loading={isRefetching}
      onClick={() => refetch().catch(() => {})}
    >
      重新加载
    </Button>
  );

  if (storageError)
    return (
      <EmptyState
        size="sm"
        icon="alert"
        title="无法读取会话日志"
        description={storageError}
        actions={
          <Inline gap={8}>
            {retryButton}
            {canEditSessionLogSettings && (
              <StorageErrorSettingsLink orgId={orgId} projectId={projectId} />
            )}
          </Inline>
        }
      />
    );

  if (!isPending && !isPlaceholderData && !isLoadError && disabledReason === "not-on-plan")
    return (
      <>
        <EmptyState
          size="sm"
          icon="lock"
          title="您当前的方案不包含会话日志"
          description={
            canEditSessionLogSettings
              ? "升级以查看已记录的日志并记录代理的访问内容。"
              : "请联系项目管理员了解升级事宜。"
          }
          actions={
            canEditSessionLogSettings ? (
              <Button variant="accent" onClick={() => setIsUpgradeOpen(true)}>
                升级
              </Button>
            ) : undefined
          }
        />
        <UpgradeDialog
          storageType={
            isUpgradeOpen
              ? (pages?.[0]?.sessionLogs.storageType ?? AgentVaultSessionLogStorageType.External)
              : null
          }
          onClose={() => setIsUpgradeOpen(false)}
        />
      </>
    );

  if (!isPending && !isPlaceholderData && !isLoadError && disabledReason)
    return (
      <EmptyState
        size="sm"
        icon="history"
        title="会话日志已关闭"
        description={
          canEditSessionLogSettings
            ? "请在“设置”中开启以记录您的 Agent 操作。"
            : "请联系项目管理员将其开启。"
        }
        actions={
          canEditSessionLogSettings && isActive ? (
            <SettingsLink orgId={orgId} projectId={projectId} variant="accent" />
          ) : undefined
        }
      />
    );

  if (
    !isPending &&
    !isPlaceholderData &&
    !isLoadError &&
    isActive &&
    isEnabled &&
    !isRecordable &&
    !hasChunks
  )
    return (
      <EmptyState
        size="sm"
        icon="history"
        title="此会话的会话日志不可用"
        description="如需记录请求，请创建新会话并通过最新 Infisical CLI 上的代理运行。"
      />
    );

  let emptyTitle: string;
  let emptyDescription: string | undefined;
  let emptyAction: React.ReactNode;
  if (isOpening || isStillLoading) emptyTitle = "Loading requests";
  else if (isLoadError) {
    emptyTitle = "Failed to load session logs";
    emptyDescription = "Something went wrong while loading this session's requests.";
    emptyAction = (
      <Button variant="outline" loading={isFetching} onClick={() => refetch().catch(() => {})}>
        重新加载
      </Button>
    );
  } else if (isFetchNextPageError) {
    emptyTitle = isSearchFailed
      ? "Failed to search older requests"
      : "Couldn't load older requests";
    emptyDescription = isSearchFailed
      ? "Something went wrong while loading older requests."
      : undefined;
    emptyAction = (
      <Button
        variant="outline"
        loading={isFetchingNextPage}
        onClick={() => fetchNextPage().catch(() => {})}
      >
        {isSearchFailed ? "重新搜索" : "重试"}
      </Button>
    );
  } else if (isStillSearching) emptyTitle = "Searching older requests";
  else if (gaps.length > 0 && !hasOpenedRecords && !hasNextPage) {
    emptyTitle = "Session logs unavailable";
    emptyDescription = "None of this session's logs could be loaded.";
  } else if (isSearchPaused) {
    emptyTitle = `No ${hasBrowserFilter ? "matching" : "readable"} requests ${
      searchedBackTo ? `since ${format(searchedBackTo, "MMM d, h:mm a")}` : "found yet"
    }`;
    emptyDescription = "Older requests have not been searched yet.";
    emptyAction = (
      <Button variant="outline" onClick={searchOlder}>
        搜索较早的请求
      </Button>
    );
  } else if (range && (!hasChunks || !hasBrowserFilter)) {
    emptyTitle = "No requests in this range";
    emptyDescription = `This session recorded nothing between ${format(range.from, "MMM d, yyyy HH:mm")} and ${format(range.to, "MMM d, yyyy HH:mm")}.`;
  } else if (isFiltered) {
    emptyTitle = "No requests match these filters";
    emptyDescription = "Try a different search term, outcome or time range.";
  } else if (liveState === "live") {
    emptyTitle = "Waiting for requests";
    emptyDescription = "Requests made through a proxy show up here within about a minute.";
  } else if (liveState === "reconnecting") {
    emptyTitle = "Couldn't check for new requests";
    emptyDescription = `Trying again every ${AGENT_VAULT_SESSION_LOG_LIVE_POLL_MS / 1000} seconds.`;
    emptyAction = (
      <Button variant="outline" loading={live.isFetching} onClick={retryLive}>
        立即检查
      </Button>
    );
  } else if (liveState === "ended") {
    emptyTitle = "Nothing recorded yet";
    emptyDescription = "Its last requests can take up to a minute to show up.";
  } else {
    emptyTitle = isActive ? "Nothing recorded yet" : "No requests recorded";
    emptyDescription = isActive
      ? "Requests this session makes through a proxy will appear here shortly after."
      : undefined;
  }

  let end: React.ReactNode;
  if (isFetchingNextPage) end = "Loading more";
  else if (isFetchNextPageError)
    end = (
      <Inline gap={4} align="center" justify="center">
        无法加载更早的请求。
        <Button variant="link" onClick={() => fetchNextPage().catch(() => {})}>
          重试
        </Button>
      </Inline>
    );
  else if (isSearchPaused)
    end = (
      <Inline gap={4} align="center" justify="center">
        {searchedBackTo ? `已回溯搜索至 ${format(searchedBackTo, "MMM d, h:mm a")}。` : null}
        <Button variant="link" onClick={searchOlder}>
          搜索较早的请求
        </Button>
      </Inline>
    );
  else if (!hasNextPage && visible.length * ROW_HEIGHT > (tableHeight ?? MIN_TABLE_HEIGHT))
    end = "No more requests";

  const settingsLink = canEditSessionLogSettings && !isDefaultStorage && (
    <SettingsLink orgId={orgId} projectId={projectId} />
  );

  return (
    <Stack gap={12} style={{ flex: 1 }}>
      {canSearch && (
        <FilterBar
          label="会话日志筛选器"
          width="fill"
          searchLabel="Search requests"
          searchPlaceholder="搜索主机、路径、方法、工具、服务、语句或输出"
          searchValue={search}
          onSearchChange={setSearch}
          actions={
            <>
              <Select
                label="结果"
                width="sm"
                value={decisionFilter ?? ALL_OUTCOMES}
                options={OUTCOME_OPTIONS}
                onChange={(next) => setDecisionFilter(next === ALL_OUTCOMES ? undefined : next)}
              />
              <DateRangePicker
                aria-label="时间范围"
                placeholder="整个会话"
                align="end"
                withTime
                value={range ?? undefined}
                presets={isActive ? livePresets() : undefined}
                disabled={[
                  { before: startOfDay(new Date(session.createdAt)) },
                  { after: new Date() }
                ]}
                onValueChange={(next) =>
                  applyRange(
                    next?.from && next.to ? { from: next.from, to: endOfMinute(next.to) } : null
                  )
                }
              />
            </>
          }
        />
      )}

      {isUnreachable && (
        <Alert
          tone="warn"
          actions={
            <Inline gap={8}>
              {retryButton}
              {settingsLink}
            </Inline>
          }
        >
          {isDefaultStorage
            ? `您的浏览器无法下载此会话的日志，可能是您的网络将其拦截。请重试，如果问题持续存在，请联系 ${isInfisicalCloud() ? "Infisical support" : "your server administrator"}。`
            : `无法从存储桶下载此会话的任何日志。存储桶的 CORS 规则可能不允许此来源，或者当前网络可能阻止访问该存储桶。${canEditSessionLogSettings ? "" : " Ask a project admin to check the bucket's CORS rule."}`}
        </Alert>
      )}

      {isLiveGapUnfilled && (
        <Alert tone="warn" actions={retryButton}>
          部分近期请求可能缺失。
        </Alert>
      )}

      {!isUnreachable && gaps.length > 0 && (
        <Alert
          tone="warn"
          actions={
            !isFetchNextPageError &&
            gaps.some((gap) => gap.reason === "fetch" || gap.reason === "refused")
              ? retryButton
              : undefined
          }
        >
          {groupSessionLogGaps(gaps)
            .map(
              ({ reason, chunkCount }) =>
                `${chunkCount.toLocaleString()} ${chunkCount === 1 ? "batch" : "batches"} of requests ${
                  GAP_EXPLANATION[reason][chunkCount === 1 ? "one" : "many"]
                }.`
            )
            .join(" ")}
        </Alert>
      )}

      {liveState && (
        <Inline gap={8} align="center" wrap={false} role="status" style={{ minWidth: 0 }}>
          <Badge
            tone={LIVE_STATE[liveState].tone}
            dot
            className={liveState === "live" ? css.liveBadge : undefined}
          >
            {LIVE_STATE[liveState].label}
          </Badge>
          <Meta
            mono={false}
            style={{
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap"
            }}
          >
            {liveStateDescription(liveState, records.length)}
          </Meta>
          {liveState === "reconnecting" && (
            <Button variant="link" loading={live.isFetching} onClick={retryLive}>
              立即检查
            </Button>
          )}
          {newRequestCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon="arrow-up"
              onClick={showNewRequests}
              style={{ marginInlineStart: "auto" }}
            >
              {`${newRequestCount.toLocaleString()} 个新 ${newRequestCount === 1 ? "request" : "requests"}`}
            </Button>
          )}
        </Inline>
      )}

      <div ref={tableRef} style={{ position: "relative", flex: 1 }}>
        {tableHeight !== undefined && (
          <div style={{ position: "absolute", inset: 0 }}>
            <DataTable<TAgentVaultSessionLogRecord>
              ghost={false}
              label="会话请求"
              rows={visible}
              columns={columns}
              getRowId={sessionLogRecordKey}
              rowLabel={(record) => `${sessionLogMethodLabel(record)} ${hostLabelOf(record)}`}
              loading={isOpening}
              refreshing={isStillSearching || isStillLoading}
              virtual
              rowHeight={ROW_HEIGHT}
              height={Math.max(tableHeight, MIN_TABLE_HEIGHT)}
              containerRef={attachScroller}
              end={visible.length ? end : undefined}
              persistentStatus={
                isTruncated && liveState !== "paused"
                  ? `Showing the most recent ${records.length.toLocaleString()} requests. Pick a time range to see further back.`
                  : undefined
              }
              empty={
                <EmptyState
                  size="sm"
                  media="bare"
                  icon="history"
                  title={emptyTitle}
                  description={emptyDescription}
                  actions={emptyAction}
                />
              }
            />
          </div>
        )}
      </div>

      <SessionLogDetailsDialog record={opened} onClose={() => setOpened(null)} />
      {serviceRequest && bundle?.id && (
        <ServiceSheet
          projectId={projectId}
          accessBundleId={bundle.id}
          request={serviceRequest}
          onOpenChange={(open) => !open && setServiceRequest(null)}
        />
      )}
    </Stack>
  );
};

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { format } from "date-fns";
import { SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { AgentVaultSessionLogUpgradeModal } from "@app/components/agent-vault/AgentVaultSessionLogUpgradeModal";
import { ServiceSheet } from "@app/components/agent-vault/service-sheet";
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  DateRangeFilter,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionSub,
  useOrganization,
  useProjectPermission,
  useProject
} from "@app/context";
import { isInfisicalSessionEndpointRequest } from "@app/helpers/agentVaultSessionLogs";
import { isInfisicalCloud } from "@app/helpers/platform";
import {
  AGENT_VAULT_SESSION_LOG_LIVE_POLL_MS,
  AgentVaultSessionLogDecision,
  AgentVaultSessionLogStorageType,
  getSessionLogStorageError,
  sessionLogRecordKey,
  useAgentVaultSessionLogTimeline,
  useGetAgentVaultSessionLogs,
  useGetAgentVaultSessionLogSettings
} from "@app/hooks/api/agentVault";
import { sessionLogChunkKey } from "@app/hooks/api/agentVault/sessionLogDecrypt";
import {
  TAgentVaultSession,
  TAgentVaultSessionLogGapReason
} from "@app/hooks/api/agentVault/types";

import { LiveState, LiveStateBadge, LiveStatusRow } from "./LiveStatusRow";
import {
  hostPatternFor,
  SESSION_LOG_COLUMN_COUNT,
  SESSION_LOG_OUTCOMES,
  SessionLogRow,
  sessionLogOutcome
} from "./SessionLogRow";
import {
  chunkIdTime,
  groupSessionLogGaps,
  isNativeSessionLogRecord,
  matchesSessionLogSearch,
  nativeSessionLogSearchTerm,
  sessionLogSearchTerm
} from "./SessionLogsPanel.utils";
import { useNewRequestsCounter } from "./useNewRequestsCounter";
import { useSessionLogsLiveTail } from "./useSessionLogsLiveTail";

const FILTER_SEARCH_STEP = 5000;

// A walk back that finds nothing readable this many pages in a row pauses, so a bucket that refuses older
// chunks can't pull the whole session.
const EMPTY_PAGE_STEP = 5;

const UPLOAD_RECHECK_MS = 15_000;

const SESSION_LOG_ROW_HEIGHT = 41;

type DecisionFilter = "all" | AgentVaultSessionLogDecision;

const GAP_EXPLANATION: Record<TAgentVaultSessionLogGapReason, { one: string; many: string }> = {
  fetch: { one: "could not be read from the bucket", many: "could not be read from the bucket" },
  missing: { one: "isn't in the bucket", many: "aren't in the bucket" },
  refused: { one: "was refused by the bucket", many: "were refused by the bucket" },
  size: {
    one: "doesn't match what the proxy uploaded",
    many: "don't match what the proxy uploaded"
  },
  gcm: { one: "could not be decrypted", many: "could not be decrypted" },
  json: {
    one: "was decrypted but could not be read",
    many: "were decrypted but could not be read"
  },
  mismatch: {
    one: "holds requests from a different proxy",
    many: "hold requests from a different proxy"
  }
};

const COLUMN_COUNT = SESSION_LOG_COLUMN_COUNT;
const NO_EXPANDED_ROWS: ReadonlySet<string> = new Set();

type Props = {
  session: TAgentVaultSession;
};

export const SessionLogsPanel = ({ session }: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const canReadSessionLogSettings = permission.can(
    ProjectPermissionActions.Read,
    ProjectPermissionSub.Settings
  );
  const canEditSessionLogSettings = permission.can(
    ProjectPermissionActions.Edit,
    ProjectPermissionSub.Settings
  );
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  // The storage type in the settings picks the right upgrade, for those who can read them.
  const { data: sessionLogState } = useGetAgentVaultSessionLogSettings(
    projectId,
    canReadSessionLogSettings
  );
  const { accessBundle } = session;
  const canAddService =
    permission.can(
      ProjectPermissionAgentVaultAccessBundleActions.Edit,
      ProjectPermissionSub.AgentVaultAccessBundles
    ) && Boolean(accessBundle?.id);
  // Not cleared on close: a prefilled host drops the sheet's template step, so clearing the host
  // while the sheet animates out would change the step on screen.
  const [serviceHost, setServiceHost] = useState<string | null>(null);
  const [servicePath, setServicePath] = useState<string | undefined>();
  const [isServiceSheetOpen, setIsServiceSheetOpen] = useState(false);
  const [addedHosts, setAddedHosts] = useState<Set<string>>(() => new Set());
  // Kept here, not in each row, because the virtualizer unmounts rows scrolled out of view and must keep sizing
  // an expanded one while it is gone. Tied to the session so another session's rows open collapsed.
  const [expanded, setExpanded] = useState<{ sessionId: string; keys: ReadonlySet<string> }>(
    () => ({ sessionId: session.id, keys: new Set() })
  );
  const expandedKeys = expanded.sessionId === session.id ? expanded.keys : NO_EXPANDED_ROWS;
  const toggleExpanded = (key: string) =>
    setExpanded((prev) => {
      const keys = new Set(prev.sessionId === session.id ? prev.keys : NO_EXPANDED_ROWS);
      if (keys.has(key)) keys.delete(key);
      else keys.add(key);
      return { sessionId: session.id, keys };
    });

  const [search, setSearch] = useState("");
  const [decisionFilter, setDecisionFilter] = useState<DecisionFilter>("all");
  const { range, applyRange, isActive, canTail, isLive, isPausedForBudget, pauseForBudget } =
    useSessionLogsLiveTail(session);
  const { history, live, arrived, isLiveGapUnfilled } = useGetAgentVaultSessionLogs(
    projectId,
    session.id,
    {
      isLive,
      from: range?.startDate,
      to: range?.endDate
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
  } = useAgentVaultSessionLogTimeline(
    pages,
    now,
    range?.startDate.getTime(),
    range?.endDate.getTime()
  );
  // While a chunk from the live tail may still be uploading, the clock keeps moving so it turns into a missing
  // gap once its grace runs out. A live poll retries the chunk itself, but polling stops in a hidden tab and after
  // the session ends; then history reloads instead, since the bucket listing has the chunk once it lands.
  useEffect(() => {
    if (!hasUploadingChunks) return undefined;
    const timer = setTimeout(() => {
      setNow(Date.now());
      if (!isLive || document.visibilityState === "hidden")
        refetch({ cancelRefetch: false }).catch(() => {});
    }, UPLOAD_RECHECK_MS);
    return () => clearTimeout(timer);
  }, [hasUploadingChunks, isLive, now, refetch]);
  if (isOverByteBudget && !isPlaceholderData && !isPausedForBudget) pauseForBudget();
  const isLoadError = isError && !data;

  const isEnabled = pages?.[0]?.sessionLogs.enabled ?? false;
  const disabledReason = pages?.[0]?.sessionLogs.disabledReason ?? null;
  // Default storage belongs to whoever runs Infisical, so nothing in Settings or the bucket's CORS rule is the reader's to
  // fix. A failed read returns no page, so admins fall back to the settings they already load.
  const isDefaultStorage =
    (pages?.[0]?.sessionLogs.storageType ?? sessionLogState?.settings?.storage.type) ===
    AgentVaultSessionLogStorageType.Default;
  const isRecordable = pages?.[0]?.sessionLogs.isRecordable ?? true;
  // Nothing new can arrive while session logs are off or for a session that can't be recorded, so the panel
  // doesn't go live, and an ended session doesn't promise logs that won't come.
  const isWatching = isLive && isEnabled && isRecordable;
  let liveState: LiveState | null = null;
  if (canTail && isPausedForBudget) liveState = "paused";
  else if (isWatching && live.isError) liveState = "reconnecting";
  else if (isWatching && !isActive) liveState = "ended";
  else if (isWatching) liveState = "live";
  const hasChunks = (pages ?? []).some((page) => page.chunks.length > 0);
  // Only without data: a failed reload or older page keeps the rows already on screen.
  const storageError = data ? null : getSessionLogStorageError(history.error);

  const visible = useMemo(
    () =>
      records.filter((record) => {
        if (decisionFilter !== "all" && sessionLogOutcome(record.decision) !== decisionFilter)
          return false;
        return matchesSessionLogSearch(record, search);
      }),
    [records, search, decisionFilter]
  );

  const hasBrowserFilter =
    Boolean(sessionLogSearchTerm(search) || nativeSessionLogSearchTerm(search)) ||
    decisionFilter !== "all";
  const isFiltered = hasBrowserFilter || Boolean(range);

  // Counted once opened: a chunk's request count isn't known until it is decrypted.
  const { searched, emptyRun, oldestChunkAt } = useMemo(
    () =>
      (data?.pages ?? []).reduce(
        (totals, page) => {
          const opened = page.chunks.reduce(
            (sum, chunk) => sum + (page.decrypted[sessionLogChunkKey(chunk)]?.records.length ?? 0),
            0
          );
          const lastRequestTimes = page.chunks.map((chunk) => chunkIdTime(chunk.chunkId).getTime());
          return {
            searched: totals.searched + opened,
            emptyRun: opened ? 0 : totals.emptyRun + 1,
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
    range?.startDate.getTime(),
    range?.endDate.getTime()
  ].join("|");
  const nextAllowance = () => ({
    filterKey,
    until: searched + FILTER_SEARCH_STEP,
    pagesAt: loadedPages
  });
  const [allowance, setAllowance] = useState(nextAllowance);
  // Not while a new range's placeholder still shows the old range's pages, or the counts start from those.
  if (!isPlaceholderData && allowance.filterKey !== filterKey) setAllowance(nextAllowance());
  const searchOlder = () => setAllowance(nextAllowance());
  // Empty pages only count since the last allowance, so Search Older Requests always walks further.
  const isSearchPaused =
    Boolean(hasNextPage) &&
    !isTruncated &&
    ((hasBrowserFilter && searched >= allowance.until) ||
      Math.min(emptyRun, loadedPages - allowance.pagesAt) >= EMPTY_PAGE_STEP);
  const isFirstPageLoaded = Boolean(data?.pages.length) && !isPlaceholderData;

  const lastPage = data?.pages[data.pages.length - 1];
  const searchedBackTo =
    lastPage?.nextCursor && oldestChunkAt !== null ? new Date(oldestChunkAt) : null;

  const scrollRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => SESSION_LOG_ROW_HEIGHT,
    // Keyed by record, so an expanded row keeps its height when newer rows land above it.
    getItemKey: (index) => sessionLogRecordKey(visible[index]),
    overscan: 16
  });
  const virtualRows = rowVirtualizer.getVirtualItems();

  const lastVisibleIndex = virtualRows.length ? virtualRows[virtualRows.length - 1].index : 0;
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
    // Not cancelRefetch, so this walk can't cancel a Reload in flight.
    if (isFirstPageLoaded && lastVisibleIndex >= visible.length - 30)
      fetchNextPage({ cancelRefetch: false }).catch(() => {});
  }, [
    lastVisibleIndex,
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
  const overflows = rowVirtualizer.getTotalSize() > (rowVirtualizer.scrollRect?.height ?? Infinity);
  const { newRequestCount, showNewRequests } = useNewRequestsCounter({
    scrollRef,
    visible,
    measuredRows: rowVirtualizer.measurementsCache,
    arrivals,
    resetKey: `${session.id}|${filterKey}`
  });

  const padTop = virtualRows.length ? virtualRows[0].start : 0;
  const padBottom = virtualRows.length
    ? rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
    : 0;

  const isOpening = (isPending || isPlaceholderData) && visible.length === 0;
  const isSearchFailed = isFiltered && isFetchNextPageError;
  const isWalkingBack =
    isFirstPageLoaded &&
    Boolean(hasNextPage) &&
    !isSearchPaused &&
    !isTruncated &&
    !isFetchNextPageError;
  const isStillSearching = isFiltered && isWalkingBack;
  const isStillLoading = !isFiltered && records.length === 0 && isWalkingBack;

  let noRecordsTitle: string;
  let noRecordsDescription: string;
  let noRecordsLiveState: LiveState | null = null;
  if (isOpening) {
    noRecordsTitle = "Loading requests";
    noRecordsDescription = "";
  } else if (isLoadError) {
    noRecordsTitle = "Failed to load session logs";
    noRecordsDescription = "Something went wrong while loading this session's requests.";
  } else if (isSearchFailed) {
    noRecordsTitle = "Failed to search older requests";
    noRecordsDescription = "Something went wrong while loading older requests.";
  } else if (isFetchNextPageError) {
    noRecordsTitle = "Couldn't load older requests";
    noRecordsDescription = "";
  } else if (isStillSearching) {
    noRecordsTitle = "Searching older requests";
    noRecordsDescription = "";
  } else if (isStillLoading) {
    noRecordsTitle = "Loading requests";
    noRecordsDescription = "";
  } else if (gaps.length > 0 && !hasOpenedRecords && !hasNextPage) {
    noRecordsTitle = "Session logs unavailable";
    noRecordsDescription = "None of this session's logs could be loaded.";
  } else if (isSearchPaused && searchedBackTo) {
    noRecordsTitle = `No ${hasBrowserFilter ? "matching" : "readable"} requests since ${format(
      searchedBackTo,
      "MMM d, h:mm a"
    )}`;
    noRecordsDescription = "Older requests have not been searched yet.";
  } else if (isSearchPaused) {
    noRecordsTitle = `No ${hasBrowserFilter ? "matching" : "readable"} requests found yet`;
    noRecordsDescription = "Older requests have not been searched yet.";
  } else if (range && (!hasChunks || !hasBrowserFilter)) {
    noRecordsTitle = "No requests in this range";
    noRecordsDescription = `This session recorded nothing between ${format(
      range.startDate,
      "MMM d, yyyy HH:mm"
    )} and ${format(range.endDate, "MMM d, yyyy HH:mm")}.`;
  } else if (isFiltered) {
    noRecordsTitle = "No requests match these filters";
    noRecordsDescription = "Try a different search term, outcome or time range.";
  } else if (liveState === "live") {
    noRecordsLiveState = liveState;
    noRecordsTitle = "Waiting for requests";
    noRecordsDescription = "Requests made through a proxy show up here within about a minute.";
  } else if (liveState === "reconnecting") {
    noRecordsLiveState = liveState;
    noRecordsTitle = "Couldn't check for new requests";
    noRecordsDescription = `Trying again every ${AGENT_VAULT_SESSION_LOG_LIVE_POLL_MS / 1000} seconds.`;
  } else if (liveState === "ended") {
    noRecordsLiveState = liveState;
    noRecordsTitle = "Nothing recorded yet";
    noRecordsDescription = "Its last requests can take up to a minute to show up.";
  } else {
    noRecordsTitle = isActive ? "Nothing recorded yet" : "No requests recorded";
    noRecordsDescription = isActive
      ? "Requests this session makes through a proxy will appear here shortly after."
      : "";
  }

  const isUnreachable =
    gaps.length > 0 && !hasOpenedRecords && gaps.every((gap) => gap.reason === "fetch");
  // Hidden until the first page says there are logs to search, since logs that are off, off-plan or unreadable
  // replace the whole panel. An active filter keeps it so the filter can always be cleared.
  const canSearch = !isPending && !isLoadError && (hasChunks || Boolean(hasNextPage) || isFiltered);

  const retryButton = (
    <Button
      variant="outline"
      size="sm"
      isPending={isRefetching}
      onClick={() => refetch().catch(() => {})}
    >
      重新加载
    </Button>
  );

  if (storageError) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>无法读取会话日志</EmptyTitle>
          <EmptyDescription>{storageError}</EmptyDescription>
        </EmptyHeader>
        <div className="flex gap-2">
          {retryButton}
          {canEditSessionLogSettings && !isDefaultStorage && (
            <Button variant="av" asChild>
              <Link
                to="/organizations/$orgId/projects/agent-vault/$projectId/settings"
                params={{ orgId: currentOrg.id, projectId }}
                search={{ selectedTab: "tab-session-logs" }}
              >
                前往设置
              </Link>
            </Button>
          )}
        </div>
      </Empty>
    );
  }

  // Off and off-plan hide recorded logs, for ended sessions too. Upgrading shows them again, so everyone who can change
  // the session log settings is offered it; only a running session is offered Settings, since turning logs on can't
  // record one that ended.
  if (!isPending && !isPlaceholderData && !isLoadError && disabledReason) {
    if (disabledReason === "not-on-plan") {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>您当前的方案不包含会话日志</EmptyTitle>
            <EmptyDescription>
              {canEditSessionLogSettings
                ? "升级以查看已记录的日志并记录代理的访问内容。"
                : "请联系项目管理员了解升级事宜。"}
            </EmptyDescription>
          </EmptyHeader>
          {canEditSessionLogSettings && (
            <Button variant="av" onClick={() => setIsUpgradeOpen(true)}>
              升级
            </Button>
          )}
          <AgentVaultSessionLogUpgradeModal
            isOpen={isUpgradeOpen}
            onOpenChange={setIsUpgradeOpen}
            storageType={sessionLogState?.settings?.storage.type}
          />
        </Empty>
      );
    }

    const offDescription = canEditSessionLogSettings
      ? "Turn them on in Settings to record what your agents do and count their LLM usage."
      : "Ask a project admin to turn them on. LLM usage is counted only while they're on.";

    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>会话日志已关闭</EmptyTitle>
          <EmptyDescription>{offDescription}</EmptyDescription>
        </EmptyHeader>
        {canEditSessionLogSettings && isActive && (
          <Button variant="av" asChild>
            <Link
              to="/organizations/$orgId/projects/agent-vault/$projectId/settings"
              params={{ orgId: currentOrg.id, projectId }}
              search={{ selectedTab: "tab-session-logs" }}
            >
              前往设置
            </Link>
          </Button>
        )}
      </Empty>
    );
  }

  if (
    !isPending &&
    !isPlaceholderData &&
    !isLoadError &&
    isActive &&
    isEnabled &&
    !isRecordable &&
    !hasChunks
  ) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>此会话的会话日志不可用</EmptyTitle>
          <EmptyDescription>
            如需记录请求，请创建新会话并通过最新 Infisical CLI 上的代理运行。
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {canSearch && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-56 flex-1">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索主机、路径、方法、工具、服务、语句、命令或输出..."
              />
              {search && (
                <InputGroupAddon align="inline-end">
                  <IconButton
                    variant="ghost"
                    size="xs"
                    aria-label="清除搜索"
                    onClick={() => setSearch("")}
                  >
                    <XIcon />
                  </IconButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>
          <Select
            value={decisionFilter}
            onValueChange={(value) => setDecisionFilter(value as DecisionFilter)}
          >
            <SelectTrigger aria-label="按结果筛选">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all">所有结果</SelectItem>
              {SESSION_LOG_OUTCOMES.map(({ decision, label, icon: Icon, iconClassName }) => (
                <SelectItem key={decision} value={decision}>
                  <span className="flex items-center gap-2">
                    <Icon className={iconClassName} />
                    {label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DateRangeFilter
            accent="av"
            size="md"
            isActive={Boolean(range)}
            inactiveLabel="Entire Session"
            showTimezoneToggle={false}
            earliestDate={new Date(session.createdAt)}
            showRelativeRanges={isActive}
            onChange={(result) => applyRange(result)}
            onClear={() => applyRange(null)}
          />
        </div>
      )}

      {isUnreachable && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertDescription>
            {isDefaultStorage ? (
              <p>
                您的浏览器无法下载此会话的日志。您的网络可能已将其拦截。请重试，或联系{" "}
                {isInfisicalCloud() ? "Infisical 支持" : "您的服务器管理员"} 如果问题持续发生。
              </p>
            ) : (
              <div className="flex flex-col gap-1">
                <p>
                  无法从存储桶下载此会话的任何日志。存储桶的 CORS 规则可能未允许此来源，或当前网络屏蔽了该存储桶。
                </p>
                {!canEditSessionLogSettings && (
                  <p>请联系项目管理员检查存储桶的 CORS 规则。</p>
                )}
              </div>
            )}
            <AlertAction className="flex gap-2">
              {retryButton}
              {canEditSessionLogSettings && !isDefaultStorage && (
                <Button variant="outline" size="sm" asChild>
                  <Link
                    to="/organizations/$orgId/projects/agent-vault/$projectId/settings"
                    params={{ orgId: currentOrg.id, projectId }}
                    search={{ selectedTab: "tab-session-logs" }}
                  >
                    前往设置
                  </Link>
                </Button>
              )}
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}

      {isLiveGapUnfilled && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertDescription>
            <p>部分近期请求可能缺失。</p>
            <AlertAction>{retryButton}</AlertAction>
          </AlertDescription>
        </Alert>
      )}

      {!isUnreachable && gaps.length > 0 && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertDescription>
            <div className="flex flex-col gap-1">
              {groupSessionLogGaps(gaps).map(({ reason, chunkCount }) => (
                <span key={reason}>
                  {chunkCount.toLocaleString()} {chunkCount === 1 ? "批次" : "批次"} 的请求{" "}
                  {GAP_EXPLANATION[reason][chunkCount === 1 ? "one" : "many"]}.
                </span>
              ))}
            </div>
            {!isFetchNextPageError &&
              gaps.some((gap) => gap.reason === "fetch" || gap.reason === "refused") && (
                <AlertAction>{retryButton}</AlertAction>
              )}
          </AlertDescription>
        </Alert>
      )}

      {visible.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            {(isOpening || isStillSearching || isStillLoading) && (
              <Spinner size="sm" variant="av" />
            )}
            {noRecordsLiveState && <LiveStateBadge state={noRecordsLiveState} />}
            <EmptyTitle>{noRecordsTitle}</EmptyTitle>
            {noRecordsDescription && <EmptyDescription>{noRecordsDescription}</EmptyDescription>}
          </EmptyHeader>
          {noRecordsLiveState === "reconnecting" && (
            <Button variant="outline" size="sm" isPending={live.isFetching} onClick={retryLive}>
              立即检查
            </Button>
          )}
          {isSearchPaused && !isFetchNextPageError && (
            <Button variant="outline" size="sm" onClick={searchOlder}>
              搜索较早的请求
            </Button>
          )}
          {isFetchNextPageError && (
            <Button
              variant="outline"
              size="sm"
              isPending={isFetchingNextPage}
              onClick={() => fetchNextPage().catch(() => {})}
            >
              {isSearchFailed ? "重新搜索" : "重试"}
            </Button>
          )}
          {isLoadError && (
            <Button
              variant="outline"
              size="sm"
              isPending={isFetching}
              onClick={() => refetch().catch(() => {})}
            >
              重新加载
            </Button>
          )}
        </Empty>
      ) : (
        <Table
          ref={scrollRef}
          // Auto layout sizes columns from only the rows the virtualizer has mounted, so they
          // would shift as rows scroll in and out
          className="w-full min-w-240 table-fixed"
          containerClassName="min-h-0 thin-scrollbar overflow-auto [overflow-anchor:none]"
        >
          <TableHeader sticky>
            <TableRow>
              <TableHead className="w-48">时间</TableHead>
              <TableHead className="w-24">方式</TableHead>
              <TableHead>主机</TableHead>
              <TableHead>请求</TableHead>
              <TableHead className="w-24">上游</TableHead>
              <TableHead className="w-36">结果</TableHead>
              <TableHead variant="action" className={canAddService ? "w-36" : "w-12"} />
            </TableRow>
            {liveState && (
              <LiveStatusRow
                state={liveState}
                columnCount={COLUMN_COUNT}
                recordCount={records.length}
                isRetrying={live.isFetching}
                onRetry={retryLive}
                newRequestCount={newRequestCount}
                onShowNewRequests={showNewRequests}
              />
            )}
          </TableHeader>
          <TableBody>
            {padTop > 0 && <tr style={{ height: padTop }} />}
            {virtualRows.map((virtualRow) => {
              const record = visible[virtualRow.index];
              const isAddable =
                canAddService &&
                !record.service &&
                !isNativeSessionLogRecord(record) &&
                (record.decision === AgentVaultSessionLogDecision.Blocked ||
                  record.decision === AgentVaultSessionLogDecision.Passthrough) &&
                !isInfisicalSessionEndpointRequest(record) &&
                !addedHosts.has(hostPatternFor(record));
              const recordKey = sessionLogRecordKey(record);
              return (
                <SessionLogRow
                  key={recordKey}
                  record={record}
                  isExpanded={expandedKeys.has(recordKey)}
                  onToggleExpanded={() => toggleExpanded(recordKey)}
                  onMeasure={(height) => rowVirtualizer.resizeItem(virtualRow.index, height)}
                  arrivedAt={arrivals.get(sessionLogRecordKey(record))}
                  accessBundleName={accessBundle?.name}
                  onAddService={
                    isAddable
                      ? () => {
                          setServiceHost(hostPatternFor(record));
                          setServicePath(record.path);
                          setIsServiceSheetOpen(true);
                        }
                      : undefined
                  }
                />
              );
            })}
            {padBottom > 0 && <tr style={{ height: padBottom }} />}
            {(isFetchingNextPage ||
              isFetchNextPageError ||
              isSearchPaused ||
              (!hasNextPage && overflows)) && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={COLUMN_COUNT} className="text-center text-xs text-muted">
                  {isFetchingNextPage && (
                    <span className="flex items-center justify-center gap-2">
                      <Spinner size="xs" variant="av" />
                      正在加载更多
                    </span>
                  )}
                  {!isFetchingNextPage && isFetchNextPageError && (
                    <span className="flex items-center justify-center gap-1">
                      无法加载更早的请求 ·
                      <Button
                        variant="link"
                        size="xs"
                        onClick={() => fetchNextPage().catch(() => {})}
                      >
                        重试
                      </Button>
                    </span>
                  )}
                  {!isFetchingNextPage &&
                    !isFetchNextPageError &&
                    isSearchPaused &&
                    searchedBackTo && (
                      <span className="flex items-center justify-center gap-1">
                        已回溯搜索至 {format(searchedBackTo, "MMM d, h:mm a")} ·
                        <Button variant="link" size="xs" onClick={searchOlder}>
                          搜索较早的请求
                        </Button>
                      </span>
                    )}
                  {!isFetchingNextPage &&
                    !isFetchNextPageError &&
                    !isSearchPaused &&
                    "没有更多请求"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}

      {isTruncated && !(liveState === "paused" && visible.length > 0) && (
        <p className="text-xs text-muted">
          显示最近 {records.length.toLocaleString()} 条请求。请选择时间范围以查看更多历史记录。
          {liveState === "paused" && "实时更新已暂停。"}
        </p>
      )}

      {canAddService && accessBundle?.id && (
        <ServiceSheet
          isOpen={isServiceSheetOpen}
          onOpenChange={setIsServiceSheetOpen}
          accessBundleId={accessBundle.id}
          prefillHost={serviceHost ?? undefined}
          prefillPath={servicePath}
          onSaved={() => {
            if (serviceHost) setAddedHosts((prev) => new Set(prev).add(serviceHost));
          }}
        />
      )}
    </div>
  );
};

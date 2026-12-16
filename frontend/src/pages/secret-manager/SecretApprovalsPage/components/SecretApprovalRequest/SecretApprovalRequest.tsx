import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { format, formatDistance } from "date-fns";
import {
  BanIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  EllipsisIcon,
  EyeIcon,
  GitMergeIcon,
  GitPullRequestIcon,
  HourglassIcon,
  ListChecksIcon,
  LucideIcon,
  PlusIcon,
  SearchIcon,
  TriangleAlertIcon,
  ZapIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Combobox,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  RowLink,
  SelectedActionBar,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableSortDirection,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { ROUTE_PATHS } from "@app/const/routes";
import {
  ProjectPermissionActions,
  ProjectPermissionMemberActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useUser
} from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, useResetPageHelper } from "@app/hooks";
import {
  useBulkActOnSecretApprovalRequests,
  useGetSecretApprovalPolicies,
  useGetSecretApprovalRequestCount,
  useGetSecretApprovalRequests,
  useGetWorkspaceUsers
} from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import {
  fetchSecretApprovalRequestList,
  secretApprovalRequestKeys
} from "@app/hooks/api/secretApprovalRequest/queries";
import {
  BulkChangeRequestAction,
  SecretApprovalRequestOrderBy,
  TBulkChangeRequestResult,
  TSecretApprovalRequest
} from "@app/hooks/api/secretApprovalRequest/types";
import { formatReservedPaths, parsePathFromReplicatedPath } from "@app/lib/fn/string";

import { BulkReviewChangeRequestsSheet } from "./components/BulkReviewChangeRequestsSheet";
import {
  doesChangeRequestNeedUserReview,
  isChangeRequestMergeable
} from "./components/changeRequestReviewState";
import {
  generateCommitText,
  SecretApprovalRequestChanges
} from "./components/SecretApprovalRequestChanges";

enum ChangeRequestOrderBy {
  Environment = SecretApprovalRequestOrderBy.Environment,
  Author = SecretApprovalRequestOrderBy.Author,
  OpenedAt = SecretApprovalRequestOrderBy.CreatedAt
}

const MAX_BULK_SELECTION = 50;

type Props = {
  onConfigurePolicies: () => void;
};

export const SecretApprovalRequest = ({ onConfigurePolicies }: Props) => {
  const { currentProject, projectId } = useProject();
  const queryClient = useQueryClient();

  const navigate = useNavigate({
    from: ROUTE_PATHS.SecretManager.ApprovalPage.path
  });

  // filters
  const [statusFilter, setStatusFilter] = useState<"open" | "close">("open");
  const [envFilter, setEnvFilter] = useState<string>();
  const [committerFilter, setCommitterFilter] = useState<string>();
  const [sort, setSort] = useState<{
    column: ChangeRequestOrderBy;
    direction: Exclude<TableSortDirection, "none">;
  } | null>(null);
  const [selectedRequests, setSelectedRequests] = useState<Record<string, TSecretApprovalRequest>>(
    {}
  );
  const [failedRequestErrors, setFailedRequestErrors] = useState<Record<string, string>>({});
  const [isBulkReviewOpen, setIsBulkReviewOpen] = useState(false);
  const [isSelectingAllMatching, setIsSelectingAllMatching] = useState(false);
  const [isMergingSelection, setIsMergingSelection] = useState(false);
  const [matchingSelection, setMatchingSelection] = useState<{
    filtersKey: string;
    totalCount: number;
    ids: string[];
  } | null>(null);
  const selectionVersion = useRef(0);

  const {
    debouncedSearch: debouncedSearchFilter,
    search: searchFilter,
    setSearch: setSearchFilter,
    setPage,
    page,
    perPage,
    setPerPage,
    offset,
    limit
  } = usePagination("", {
    initPerPage: getUserTablePreference("changeRequestsTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("changeRequestsTable", PreferenceKey.PerPage, newPerPage);
  };

  const listFilters = {
    projectId,
    status: statusFilter,
    environment: envFilter,
    committer: committerFilter,
    search: debouncedSearchFilter,
    orderBy: sort?.column as SecretApprovalRequestOrderBy | undefined,
    orderDirection: sort?.direction === "ascending" ? OrderByDirection.ASC : OrderByDirection.DESC
  };

  const {
    data,
    isPending: isApprovalRequestLoading,
    refetch
  } = useGetSecretApprovalRequests({ ...listFilters, limit, offset });

  const totalApprovalCount = data?.totalCount ?? 0;
  const secretApprovalRequests = data?.approvals ?? [];

  useResetPageHelper({
    totalCount: totalApprovalCount,
    offset,
    setPage
  });

  const { data: secretApprovalRequestCount } = useGetSecretApprovalRequestCount({ projectId });
  const { mutateAsync: bulkAct } = useBulkActOnSecretApprovalRequests();
  const { user: userSession } = useUser();
  const search = useSearch({
    from: ROUTE_PATHS.SecretManager.ApprovalPage.id
  });

  const { permission } = useProjectPermission();
  const { data: members, isPending: areMembersPending } = useGetWorkspaceUsers(projectId, true);

  // Change requests are only ever created by change policies. When the project
  // has none, point users at the Policies tab so the empty state is actionable.
  // Listing policies requires Read, so a role with Create but not Read cannot
  // check whether any exist; it can still create one, so always show the CTA.
  const canReadPolicies = permission.can(
    ProjectPermissionActions.Read,
    ProjectPermissionSub.SecretApproval
  );
  const canCreatePolicies = permission.can(
    ProjectPermissionActions.Create,
    ProjectPermissionSub.SecretApproval
  );
  const { data: secretPolicies, isSuccess: arePoliciesLoaded } = useGetSecretApprovalPolicies({
    projectId,
    options: { enabled: canCreatePolicies && canReadPolicies }
  });
  const showConfigurePoliciesCta =
    canCreatePolicies && (!canReadPolicies || (arePoliciesLoaded && secretPolicies?.length === 0));

  const { requestId, focus } = search;
  const handleCloseRequestDetail = () => {
    navigate({ search: (prev) => ({ ...prev, requestId: "", focus: undefined }) });
    refetch();
  };

  const isOpenTab = statusFilter === "open";
  const selectedRequestList = Object.values(selectedRequests).map(
    (request) => secretApprovalRequests.find(({ id }) => id === request.id) ?? request
  );
  const selectedCount = selectedRequestList.length;
  const isPageSelected =
    secretApprovalRequests.length > 0 &&
    secretApprovalRequests.every(({ id }) => selectedRequests[id]);
  const isPageIndeterminate =
    !isPageSelected && secretApprovalRequests.some(({ id }) => selectedRequests[id]);

  const markSelectionEdited = () => {
    selectionVersion.current += 1;
  };

  const clearSelection = () => {
    markSelectionEdited();
    setSelectedRequests({});
    setFailedRequestErrors({});
  };

  const toggleRequestSelection = (request: TSecretApprovalRequest) => {
    markSelectionEdited();
    if (selectedRequests[request.id]) {
      setSelectedRequests(({ [request.id]: _, ...rest }) => rest);
      setFailedRequestErrors(({ [request.id]: _, ...rest }) => rest);
      return;
    }
    if (selectedCount >= MAX_BULK_SELECTION) {
      createNotification({
        type: "error",
        text: `一次最多可选择 ${MAX_BULK_SELECTION} 个变更请求`
      });
      return;
    }
    setSelectedRequests((prev) => ({ ...prev, [request.id]: request }));
  };

  const togglePageSelection = () => {
    markSelectionEdited();
    if (isPageSelected || isPageIndeterminate) {
      const pageIds = new Set(secretApprovalRequests.map(({ id }) => id));
      setSelectedRequests((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([id]) => !pageIds.has(id)))
      );
      return;
    }
    const unselected = secretApprovalRequests.filter(({ id }) => !selectedRequests[id]);
    const available = MAX_BULK_SELECTION - selectedCount;
    if (unselected.length > available) {
      createNotification({
        type: "error",
        text: `一次最多可选择 ${MAX_BULK_SELECTION} 个变更请求`
      });
    }
    setSelectedRequests((prev) => ({
      ...prev,
      ...Object.fromEntries(unselected.slice(0, available).map((request) => [request.id, request]))
    }));
  };

  const listFiltersKey = JSON.stringify(listFilters);
  const isEveryKnownMatchSelected =
    matchingSelection?.filtersKey === listFiltersKey &&
    matchingSelection.totalCount === totalApprovalCount &&
    matchingSelection.ids.every((id) => selectedRequests[id]);
  const canSelectAllMatching =
    isOpenTab &&
    isPageSelected &&
    totalApprovalCount > secretApprovalRequests.length &&
    selectedCount < MAX_BULK_SELECTION &&
    !isEveryKnownMatchSelected;

  const selectAllMatching = async () => {
    const version = selectionVersion.current;
    setIsSelectingAllMatching(true);
    try {
      const { approvals, totalCount } = await fetchSecretApprovalRequestList({
        ...listFilters,
        limit: MAX_BULK_SELECTION,
        offset: 0
      });
      if (version !== selectionVersion.current) return;
      const unselected = approvals.filter(({ id }) => !selectedRequests[id]);
      const added = unselected.slice(0, Math.max(0, MAX_BULK_SELECTION - selectedCount));
      setMatchingSelection({
        filtersKey: listFiltersKey,
        totalCount,
        ids: approvals.map(({ id }) => id)
      });
      setSelectedRequests((prev) => ({
        ...prev,
        ...Object.fromEntries(added.map((request) => [request.id, request]))
      }));
      if (unselected.length > added.length || totalCount > approvals.length) {
        createNotification({
          type: "info",
          text: `已额外选择 ${added.length} 项。一次最多可选择 ${MAX_BULK_SELECTION} 个变更请求，因此部分匹配的请求未包含在内。`
        });
      }
    } catch {
      createNotification({
        type: "error",
        text: "无法加载匹配的变更请求。请重试。"
      });
    } finally {
      setIsSelectingAllMatching(false);
    }
  };

  const handleBulkComplete = (results: TBulkChangeRequestResult[]) => {
    const succeededIds = new Set(results.filter(({ isSuccess }) => isSuccess).map(({ id }) => id));
    setSelectedRequests((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => !succeededIds.has(id)))
    );
    setFailedRequestErrors(
      Object.fromEntries(
        results
          .filter(({ isSuccess }) => !isSuccess)
          .map(({ id, errorMessage }) => [id, errorMessage ?? "This request could not be updated"])
      )
    );
  };

  const canMergeSelection =
    selectedCount > 0 &&
    selectedRequestList.every(
      (request) => request.status === "open" && isChangeRequestMergeable(request)
    );

  const mergeSelection = async () => {
    setIsMergingSelection(true);
    try {
      const results = await bulkAct({
        projectId,
        action: BulkChangeRequestAction.Merge,
        requestIds: [...selectedRequestList]
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
          .map(({ id }) => id)
      });
      handleBulkComplete(results);
      const failedCount = results.filter(({ isSuccess }) => !isSuccess).length;
      createNotification({
        type: failedCount ? "warning" : "success",
        text: failedCount
          ? `已合并 ${results.length - failedCount}/${results.length} 个变更请求，其余请求保持选中状态。`
          : `已合并 ${results.length} 个变更请求${results.length === 1 ? "" : "s"}`
      });
    } catch {
      clearSelection();
    } finally {
      setIsMergingSelection(false);
    }
  };

  const isRequestListEmpty = !isApprovalRequestLoading && secretApprovalRequests?.length === 0;
  const isFiltered = Boolean(searchFilter || envFilter || committerFilter);

  const environmentNamesBySlug = useMemo(
    () =>
      (currentProject?.environments ?? []).reduce<Record<string, string>>(
        (prev, curr) => ({ ...prev, [curr.slug]: curr.name }),
        {}
      ),
    [currentProject?.environments]
  );
  const environmentOptions = (currentProject?.environments ?? []).map((environment) => ({
    value: environment.slug,
    label: environment.name
  }));
  const authorOptions = (members ?? []).map(({ user }) => ({
    value: user.id,
    label: user.username
  }));

  const getSortDirection = (column: ChangeRequestOrderBy): TableSortDirection =>
    sort?.column === column ? sort.direction : "none";

  const handleSort = (column: ChangeRequestOrderBy, direction: TableSortDirection) => {
    setSort(direction === "none" ? null : { column, direction });
    setPage(1);
  };

  const getSortIconClassName = (column: ChangeRequestOrderBy) => {
    const direction = getSortDirection(column);

    return cn(
      "transition-transform",
      direction === "descending" && "rotate-180",
      direction === "none" && "opacity-30"
    );
  };

  useEffect(() => {
    if (
      envFilter &&
      currentProject?.environments &&
      !currentProject.environments.some(({ slug }) => slug === envFilter)
    ) {
      setEnvFilter(undefined);
    }
  }, [currentProject?.environments, envFilter]);

  useEffect(() => {
    if (
      committerFilter &&
      !areMembersPending &&
      members &&
      !members.some(({ user }) => user.id === committerFilter)
    ) {
      setCommitterFilter(undefined);
    }
  }, [areMembersPending, committerFilter, members]);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            变更请求
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/pr-workflows" />
          </CardTitle>
          <CardDescription>审核待处理和已关闭的变更请求</CardDescription>
        </CardHeader>
        <CardContent className="@container flex flex-col">
          <div className="mb-4 flex flex-wrap items-center gap-2 @4xl:flex-nowrap">
            <InputGroup className="min-w-48 flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="按作者、环境、路径或密钥搜索..."
              />
            </InputGroup>
            <Tabs
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as "open" | "close");
                clearSelection();
                // Refetch both the lists and the open/closed counts on toggle so
                // the table rows and the tab-label counts reflect changes made
                // elsewhere. The target list is inactive here and the count query
                // only polls every 30s, so type: "all" forces both immediately.
                queryClient.refetchQueries({
                  queryKey: secretApprovalRequestKeys.listAllForProject({ projectId }),
                  type: "all"
                });
                queryClient.refetchQueries({
                  queryKey: secretApprovalRequestKeys.count({ projectId }),
                  type: "all"
                });
              }}
            >
              <TabsList variant="filled">
                <TabsTrigger value="open">
                  <GitPullRequestIcon className="size-3.5" />
                  开启 {secretApprovalRequestCount?.open ?? 0}
                </TabsTrigger>
                <TabsTrigger value="close">
                  <CheckIcon className="size-3.5" />
                  已关闭 {secretApprovalRequestCount?.closed ?? 0}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="w-42 shrink-0">
              <Combobox
                aria-label="筛选环境"
                className="w-full"
                options={environmentOptions}
                value={environmentOptions.find((option) => option.value === envFilter) ?? null}
                onValueChange={(option) => setEnvFilter(option.value)}
                onClear={() => setEnvFilter(undefined)}
                getOptionValue={(option) => option.value}
                getOptionLabel={(option) => option.label}
                clearAriaLabel="Clear environment filter"
                searchPlaceholder="筛选环境"
                searchAriaLabel="Filter environments"
                placeholder="所有环境"
              />
            </div>
            {permission.can(ProjectPermissionMemberActions.Read, ProjectPermissionSub.Member) && (
              <div className="w-42 shrink-0">
                <Combobox
                  aria-label="筛选作者"
                  className="w-full"
                  options={authorOptions}
                  value={authorOptions.find((option) => option.value === committerFilter) ?? null}
                  onValueChange={(option) => setCommitterFilter(option.value)}
                  onClear={() => setCommitterFilter(undefined)}
                  getOptionValue={(option) => option.value}
                  getOptionLabel={(option) => option.label}
                  clearAriaLabel="Clear author filter"
                  searchPlaceholder="筛选作者"
                  searchAriaLabel="Filter authors"
                  placeholder="所有作者"
                />
              </div>
            )}
          </div>
          {isRequestListEmpty && !isFiltered && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  否 {statusFilter === "open" ? "开启" : "已关闭"} 变更请求
                </EmptyTitle>
                <EmptyDescription>
                  {statusFilter === "open"
                    ? "等待审核的变更请求将显示在此处。"
                    : "已合并和已拒绝的变更请求将显示在此处。"}
                </EmptyDescription>
              </EmptyHeader>
              {showConfigurePoliciesCta && (
                <EmptyContent>
                  <Button variant="project" size="sm" onClick={onConfigurePolicies}>
                    <PlusIcon />
                    配置策略
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}
          {Boolean(!secretApprovalRequests.length && isFiltered && !isApprovalRequestLoading) && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>没有请求匹配筛选条件</EmptyTitle>
                <EmptyDescription>
                  没有匹配当前搜索或筛选条件的变更请求。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {(isApprovalRequestLoading || !!secretApprovalRequests.length) && (
            <Table>
              <TableHeader>
                <TableRow>
                  {isOpenTab && (
                    <TableHead className="w-5">
                      <Checkbox
                        id="change-requests-page-select"
                        aria-label="全选此页上的变更请求"
                        isChecked={isPageSelected || isPageIndeterminate}
                        isIndeterminate={isPageIndeterminate}
                        isDisabled={!secretApprovalRequests.length}
                        variant="project"
                        onCheckedChange={togglePageSelection}
                      />
                    </TableHead>
                  )}
                  <TableHead>更改</TableHead>
                  <TableHead
                    sortDirection={getSortDirection(ChangeRequestOrderBy.Environment)}
                    onSortChange={(direction) =>
                      handleSort(ChangeRequestOrderBy.Environment, direction)
                    }
                  >
                    环境
                    <ChevronDownIcon
                      className={getSortIconClassName(ChangeRequestOrderBy.Environment)}
                    />
                  </TableHead>
                  <TableHead>密钥路径</TableHead>
                  <TableHead
                    sortDirection={getSortDirection(ChangeRequestOrderBy.Author)}
                    onSortChange={(direction) => handleSort(ChangeRequestOrderBy.Author, direction)}
                  >
                    作者
                    <ChevronDownIcon
                      className={getSortIconClassName(ChangeRequestOrderBy.Author)}
                    />
                  </TableHead>
                  <TableHead
                    sortDirection={getSortDirection(ChangeRequestOrderBy.OpenedAt)}
                    onSortChange={(direction) =>
                      handleSort(ChangeRequestOrderBy.OpenedAt, direction)
                    }
                  >
                    已打开
                    <ChevronDownIcon
                      className={getSortIconClassName(ChangeRequestOrderBy.OpenedAt)}
                    />
                  </TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isApprovalRequestLoading &&
                  Array.from({ length: 3 }).map((_, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`change-request-skeleton-${idx}`}>
                      {isOpenTab && (
                        <TableCell>
                          <Skeleton className="size-4" />
                        </TableCell>
                      )}
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                      <TableCell variant="action">
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {secretApprovalRequests.map((secretApproval) => {
                  const {
                    id: reqId,
                    commits,
                    createdAt,
                    status,
                    committerUser,
                    committerUserId,
                    committerIdentity,
                    hasMerged,
                    updatedAt,
                    environment,
                    secretPath,
                    isReplicated
                  } = secretApproval;

                  const isMergable = isChangeRequestMergeable(secretApproval);
                  const requiresUserReview = doesChangeRequestNeedUserReview(
                    secretApproval,
                    userSession.id
                  );

                  const environmentDisplayName = environmentNamesBySlug[environment] ?? environment;
                  const secretPathDisplay = isReplicated
                    ? parsePathFromReplicatedPath(secretPath)
                    : formatReservedPaths(secretPath);
                  const committerName = committerUser
                    ? [committerUser.firstName, committerUser.lastName].filter(Boolean).join(" ") ||
                      committerUser.email
                    : (committerIdentity?.name ?? null);

                  let statusDisplay: {
                    label: string;
                    type: "success" | "danger" | "warning" | "info" | "project";
                    icon: LucideIcon;
                    tooltipContent?: string;
                    focusesAutoApproval?: boolean;
                  };

                  if (status === "close") {
                    const closedAt = updatedAt
                      ? format(new Date(updatedAt), "M/d/yyyy h:mm aa")
                      : undefined;
                    statusDisplay = hasMerged
                      ? {
                          label: "已合并",
                          type: "success",
                          icon: GitMergeIcon,
                          tooltipContent: closedAt
                        }
                      : {
                          label: "已拒绝",
                          type: "danger",
                          icon: BanIcon,
                          tooltipContent: closedAt
                        };
                  } else if (secretApproval.canSubmitAutoApproval && !isMergable) {
                    statusDisplay = {
                      label: "可自动批准",
                      type: "project",
                      icon: ZapIcon,
                      tooltipContent:
                        "You opened this request and it can be approved automatically. Select to check it against the policy's auto-approval rules.",
                      focusesAutoApproval: true
                    };
                  } else if (requiresUserReview) {
                    statusDisplay = {
                      label: "需要审核",
                      type: "warning",
                      icon: TriangleAlertIcon
                    };
                  } else if (isMergable) {
                    statusDisplay = { label: "待合并", type: "info", icon: GitMergeIcon };
                  } else {
                    statusDisplay = {
                      label: "审核进行中",
                      type: "warning",
                      icon: HourglassIcon
                    };
                  }

                  const StatusIcon = statusDisplay.icon;
                  const isSelected = Boolean(selectedRequests[reqId]);
                  const failedRequestError = failedRequestErrors[reqId];

                  return (
                    <TableRow key={reqId} linked data-state={isSelected ? "selected" : undefined}>
                      {isOpenTab && (
                        <TableCell data-row-interactive>
                          <Checkbox
                            id={`select-change-request-${reqId}`}
                            aria-label="选择变更请求"
                            isChecked={isSelected}
                            variant="project"
                            onCheckedChange={() => toggleRequestSelection(secretApproval)}
                          />
                        </TableCell>
                      )}
                      <TableCell>
                        <RowLink
                          from={ROUTE_PATHS.SecretManager.ApprovalPage.path}
                          to="."
                          search={(prev) => ({ ...prev, requestId: reqId })}
                        >
                          {generateCommitText(commits, isReplicated, true)}
                        </RowLink>
                      </TableCell>
                      <TableCell title={environmentDisplayName}>{environmentDisplayName}</TableCell>
                      <TableCell title={secretPathDisplay}>
                        <span className="text-muted">{secretPathDisplay}</span>
                      </TableCell>
                      <TableCell>
                        {committerUser || committerIdentity ? (
                          <div className="flex items-center gap-2">
                            <span className="text-foreground">{committerName}</span>
                            {committerUser && committerUserId === userSession.id && (
                              <Badge variant="neutral">您</Badge>
                            )}
                            {committerIdentity && <Badge variant="neutral">机器</Badge>}
                          </div>
                        ) : (
                          <span className="text-muted">已删除用户</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-muted">
                              {formatDistance(new Date(createdAt), new Date())} 前
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {format(new Date(createdAt), "M/d/yyyy h:mm aa")}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {statusDisplay.focusesAutoApproval && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant={statusDisplay.type} asChild>
                                  <Link
                                    from={ROUTE_PATHS.SecretManager.ApprovalPage.path}
                                    to="."
                                    search={(prev) => ({
                                      ...prev,
                                      requestId: reqId,
                                      focus: "auto-approval" as const
                                    })}
                                  >
                                    <StatusIcon />
                                    <span className="whitespace-nowrap">{statusDisplay.label}</span>
                                  </Link>
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                {statusDisplay.tooltipContent}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {!statusDisplay.focusesAutoApproval && statusDisplay.tooltipContent && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant={statusDisplay.type}>
                                  <StatusIcon />
                                  <span className="whitespace-nowrap">{statusDisplay.label}</span>
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>{statusDisplay.tooltipContent}</TooltipContent>
                            </Tooltip>
                          )}
                          {!statusDisplay.focusesAutoApproval && !statusDisplay.tooltipContent && (
                            <Badge variant={statusDisplay.type}>
                              <StatusIcon />
                              <span className="whitespace-nowrap">{statusDisplay.label}</span>
                            </Badge>
                          )}
                          {failedRequestError && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span
                                  role="img"
                                  aria-label="批量操作失败"
                                  className="inline-flex shrink-0 text-danger"
                                >
                                  <CircleAlertIcon className="size-4" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                {failedRequestError}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell variant="action">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton variant="ghost" size="xs" aria-label="请求操作">
                              <EllipsisIcon />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link
                                from={ROUTE_PATHS.SecretManager.ApprovalPage.path}
                                to="."
                                search={(prev) => ({ ...prev, requestId: reqId })}
                              >
                                <EyeIcon />
                                查看请求
                              </Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          {Boolean(totalApprovalCount) && (
            <Pagination
              count={totalApprovalCount}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          )}
        </CardContent>
      </Card>
      <SelectedActionBar selectedCount={selectedCount} onClearSelection={clearSelection}>
        {canSelectAllMatching && (
          <Button
            variant="ghost"
            size="xs"
            isPending={isSelectingAllMatching}
            onClick={selectAllMatching}
          >
            {totalApprovalCount > MAX_BULK_SELECTION
              ? `最多选择 ${MAX_BULK_SELECTION} 项`
              : `全选 ${totalApprovalCount}`}
          </Button>
        )}
        <Button
          variant={canMergeSelection ? "outline" : "project"}
          size="xs"
          isDisabled={isSelectingAllMatching || isMergingSelection}
          onClick={() => setIsBulkReviewOpen(true)}
        >
          <ListChecksIcon />
          审核
        </Button>
        {canMergeSelection && (
          <Button
            variant="project"
            size="xs"
            isDisabled={isSelectingAllMatching}
            isPending={isMergingSelection}
            onClick={mergeSelection}
          >
            <GitMergeIcon />
            合并
          </Button>
        )}
      </SelectedActionBar>
      <BulkReviewChangeRequestsSheet
        isOpen={isBulkReviewOpen}
        onOpenChange={setIsBulkReviewOpen}
        projectId={projectId}
        requests={selectedRequestList}
        environmentNamesBySlug={environmentNamesBySlug}
        onComplete={handleBulkComplete}
        onOutcomeUnknown={() => {
          clearSelection();
          setIsBulkReviewOpen(false);
        }}
      />
      <SecretApprovalRequestChanges
        approvalRequestId={requestId || ""}
        isOpen={Boolean(requestId)}
        focusAutoApproval={focus === "auto-approval"}
        onOpenChange={(open) => {
          if (!open) handleCloseRequestDetail();
        }}
      />
    </>
  );
};

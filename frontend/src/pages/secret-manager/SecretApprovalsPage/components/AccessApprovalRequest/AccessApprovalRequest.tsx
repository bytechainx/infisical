import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { format, formatDistance } from "date-fns";
import {
  BanIcon,
  CheckIcon,
  ChevronDownIcon,
  ClipboardCheckIcon,
  EllipsisIcon,
  EyeIcon,
  FilterIcon,
  HourglassIcon,
  LucideIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldBanIcon,
  TimerIcon,
  TriangleAlertIcon
} from "lucide-react";

import {
  SecretAccessRequestsUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Combobox,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
  useSubscription,
  useUser
} from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, usePopUp, useResetPageHelper } from "@app/hooks";
import { useGetWorkspaceUsers } from "@app/hooks/api";
import {
  accessApprovalKeys,
  useGetAccessApprovalPolicies,
  useGetAccessApprovalRequests,
  useGetAccessRequestsCount
} from "@app/hooks/api/accessApproval/queries";
import {
  isDelegatedDispatchRetrying,
  noteDelegatedDispatchRetryStatuses,
  useDelegatedDispatchRetryVersion
} from "@app/hooks/api/accessApproval/retrying-delegated-dispatch";
import { TAccessApprovalRequest } from "@app/hooks/api/accessApproval/types";
import {
  DelegatedApprovalRequestStatus,
  useDelegatedApprovalOptions
} from "@app/hooks/api/delegatedApprovals";
import { EnforcementLevel } from "@app/hooks/api/policies/enums";
import { queryClient } from "@app/hooks/api/reactQuery";
import { ApprovalStatus, TWorkspaceUser } from "@app/hooks/api/types";

import {
  ENTIRE_SCOPE_PATH,
  formatAccessDuration,
  getAccessRequestState,
  getRequestedSecretPath,
  parseAccessDurationMs
} from "./AccessApprovalRequest.utils";
import { RequestAccessModal } from "./components/RequestAccessModal";
import { ReviewAccessRequestModal } from "./components/ReviewAccessModal";

enum AccessRequestOrderBy {
  Duration = "duration",
  Environment = "environment",
  SecretPath = "secret-path",
  RequestedBy = "requested-by",
  RequestedAt = "requested-at"
}

type ClosedRequestFilter = Exclude<ReturnType<typeof getAccessRequestState>, "pending">;

const CLOSED_REQUEST_FILTERS: { label: string; value: ClosedRequestFilter }[] = [
  { label: "已批准", value: "approved" },
  { label: "已拒绝", value: "rejected" },
  { label: "已撤销", value: "revoked" },
  { label: "已过期", value: "expired" },
  { label: "策略已删除", value: "policy-deleted" }
];

export const AccessApprovalRequest = ({
  projectSlug,
  projectId,
  onConfigurePolicies
}: {
  projectSlug: string;
  projectId: string;
  onConfigurePolicies: () => void;
}) => {
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const { handlePopUpOpen, popUp, handlePopUpClose } = usePopUp([
    "requestAccess",
    "reviewRequest"
  ] as const);
  const { permission } = useProjectPermission();
  const { user } = useUser();
  const { subscription } = useSubscription();
  const { currentProject } = useProject();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const canReadMembers = permission.can(
    ProjectPermissionMemberActions.Read,
    ProjectPermissionSub.Member
  );
  const navigate = useNavigate({
    from: ROUTE_PATHS.SecretManager.ApprovalPage.path
  });
  const searchParams = useSearch({
    from: ROUTE_PATHS.SecretManager.ApprovalPage.id
  });

  const { requestId } = searchParams;

  const { data: members, isPending: areMembersPending } = useGetWorkspaceUsers(projectId, true);
  const membersGroupById = useMemo(
    () =>
      members?.reduce<Record<string, TWorkspaceUser>>(
        (prev, curr) => ({ ...prev, [curr.user.id]: curr }),
        {}
      ),
    [members]
  );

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
  const requesterOptions = (members ?? []).map(({ user: membershipUser }) => ({
    value: membershipUser.id,
    label: membershipUser.username
  }));

  const [statusFilter, setStatusFilter] = useState<"open" | "close">("open");
  const [requestedByFilter, setRequestedByFilter] = useState<string | undefined>(undefined);
  const [envFilter, setEnvFilter] = useState<string | undefined>(undefined);
  const [closedRequestFilters, setClosedRequestFilters] = useState<ClosedRequestFilter[]>(() =>
    CLOSED_REQUEST_FILTERS.map(({ value }) => value)
  );
  const [sort, setSort] = useState<{
    column: AccessRequestOrderBy;
    direction: Exclude<TableSortDirection, "none">;
  } | null>(null);
  const validEnvFilter =
    envFilter &&
    currentProject?.environments &&
    !currentProject.environments.some(({ slug }) => slug === envFilter)
      ? undefined
      : envFilter;
  const validRequestedByFilter =
    requestedByFilter &&
    canReadMembers &&
    (areMembersPending ||
      members?.some(({ user: membershipUser }) => membershipUser.id === requestedByFilter))
      ? requestedByFilter
      : undefined;

  const { data: requestCount } = useGetAccessRequestsCount({
    projectSlug
  });

  const {
    data: policies,
    isPending: policiesLoading,
    isSuccess: arePoliciesLoaded
  } = useGetAccessApprovalPolicies({ projectSlug });
  const canCreatePolicies = permission.can(
    ProjectPermissionActions.Create,
    ProjectPermissionSub.SecretApproval
  );

  const {
    data: requests,
    refetch: refetchRequests,
    isPending: areRequestsPending,
    isFetching: areRequestsFetching
  } = useGetAccessApprovalRequests({
    projectSlug,
    authorUserId: validRequestedByFilter,
    envSlug: validEnvFilter
  });
  useDelegatedDispatchRetryVersion();
  const requestsCameFromFetch = useRef(false);

  useEffect(() => {
    if (areRequestsFetching) {
      requestsCameFromFetch.current = true;
      return;
    }
    if (!requestsCameFromFetch.current || !requests) return;

    requestsCameFromFetch.current = false;
    noteDelegatedDispatchRetryStatuses(
      requests.map((request) => ({
        id: request.id,
        status: request.delegatedApproval?.status
      }))
    );
  }, [areRequestsFetching, requests]);

  const { data: delegatedApprovalOptions } = useDelegatedApprovalOptions({
    enabled: Boolean(requests?.some((request) => request.delegatedApproval))
  });

  const { search, setSearch, setPage, page, perPage, setPerPage, offset } = usePagination("", {
    initPerPage: getUserTablePreference("accessRequestsTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("accessRequestsTable", PreferenceKey.PerPage, newPerPage);
  };

  const isRequestExpired = useCallback((request: TAccessApprovalRequest) => {
    return getAccessRequestState(request) === "expired";
  }, []);

  const filteredRequests = useMemo(() => {
    let accessRequests: typeof requests;

    if (statusFilter === "open")
      accessRequests = requests?.filter((request) => getAccessRequestState(request) === "pending");
    else if (statusFilter === "close")
      accessRequests = requests?.filter((request) => getAccessRequestState(request) !== "pending");

    if (statusFilter === "close") {
      accessRequests = accessRequests?.filter((request) => {
        const requestState = getAccessRequestState(request);
        return requestState !== "pending" && closedRequestFilters.includes(requestState);
      });
    }

    return (
      accessRequests?.filter((request) => {
        const { environmentName, requestedByUser } = request;
        const environmentDisplayName = environmentNamesBySlug[environmentName] ?? environmentName;

        const searchValue = search.trim().toLowerCase();

        return (
          environmentName?.toLowerCase().includes(searchValue) ||
          environmentDisplayName?.toLowerCase().includes(searchValue) ||
          getRequestedSecretPath(request).toLowerCase().includes(searchValue) ||
          `${requestedByUser?.email ?? ""} ${requestedByUser?.firstName ?? ""} ${requestedByUser?.lastName ?? ""}`
            .toLowerCase()
            .includes(searchValue)
        );
      }) ?? []
    );
  }, [requests, statusFilter, search, closedRequestFilters, environmentNamesBySlug]);

  const sortedRequests = useMemo(() => {
    if (!sort) return filteredRequests;

    const getRequesterName = (request: TAccessApprovalRequest) => {
      const requester =
        membersGroupById?.[request.requestedByUserId]?.user || request.requestedByUser;

      return (
        [requester?.firstName, requester?.lastName].filter(Boolean).join(" ") ||
        requester?.email ||
        ""
      );
    };

    return [...filteredRequests].sort((requestOne, requestTwo) => {
      let comparison = 0;

      switch (sort.column) {
        case AccessRequestOrderBy.Duration:
          comparison =
            (requestOne.isTemporary
              ? (parseAccessDurationMs(requestOne.temporaryRange) ?? 0)
              : Number.MAX_SAFE_INTEGER) -
            (requestTwo.isTemporary
              ? (parseAccessDurationMs(requestTwo.temporaryRange) ?? 0)
              : Number.MAX_SAFE_INTEGER);
          break;
        case AccessRequestOrderBy.Environment:
          comparison = (
            environmentNamesBySlug[requestOne.environmentName] ?? requestOne.environmentName
          ).localeCompare(
            environmentNamesBySlug[requestTwo.environmentName] ?? requestTwo.environmentName
          );
          break;
        case AccessRequestOrderBy.SecretPath:
          comparison = getRequestedSecretPath(requestOne).localeCompare(
            getRequestedSecretPath(requestTwo)
          );
          break;
        case AccessRequestOrderBy.RequestedBy:
          comparison = getRequesterName(requestOne).localeCompare(getRequesterName(requestTwo));
          break;
        case AccessRequestOrderBy.RequestedAt:
          comparison =
            new Date(requestOne.createdAt).getTime() - new Date(requestTwo.createdAt).getTime();
          break;
        default:
          break;
      }

      return sort.direction === "ascending" ? comparison : -comparison;
    });
  }, [environmentNamesBySlug, filteredRequests, membersGroupById, sort]);

  const getSortDirection = (column: AccessRequestOrderBy): TableSortDirection =>
    sort?.column === column ? sort.direction : "none";

  const handleSort = (column: AccessRequestOrderBy, direction: TableSortDirection) => {
    setSort(direction === "none" ? null : { column, direction });
  };

  const getSortIconClassName = (column: AccessRequestOrderBy) => {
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
      requestedByFilter &&
      (!canReadMembers ||
        (!areMembersPending &&
          !members?.some(({ user: membershipUser }) => membershipUser.id === requestedByFilter)))
    ) {
      setRequestedByFilter(undefined);
    }
  }, [areMembersPending, canReadMembers, members, requestedByFilter]);

  useResetPageHelper({
    totalCount: filteredRequests.length,
    offset,
    setPage
  });

  const generateRequestDetails = useCallback(
    (request: TAccessApprovalRequest) => {
      const requestState = getAccessRequestState(request);
      const isReviewedByUser =
        request.reviewers.findIndex(({ userId }) => userId === user.id) !== -1;
      const isRejectedByAnyone =
        request.status === ApprovalStatus.REJECTED ||
        request.reviewers.some(({ status }) => status === ApprovalStatus.REJECTED);
      const isApprover =
        request.policy.approvers.findIndex((el) => el.userId === user.id || "") !== -1;
      const isAccepted = requestState === "approved";
      const isSoftEnforcement = request.policy.enforcementLevel === EnforcementLevel.Soft;
      const isRequestedByCurrentUser = request.requestedByUserId === user.id;
      const isSelfApproveAllowed = request.policy.allowedSelfApprovals;
      const userReviewStatus = request.reviewers.find(({ userId }) => userId === user.id)?.status;
      const canBypass = request.policy.bypassers.length
        ? request.policy.bypassers.includes(user.id)
        : request.policy.allowedSelfApprovals;

      let displayData: {
        label: string;
        type: "warning" | "danger" | "success" | "info";
        tooltipContent?: string;
        icon: LucideIcon | null;
        isIconSpinning?: boolean;
      } = {
        label: "",
        type: "warning",
        icon: null
      };

      const isRevoked = requestState === "revoked";
      const isPolicyDeleted = requestState === "policy-deleted";

      const isAccessExpired =
        request.privilege &&
        request.isApproved &&
        new Date() > new Date(request.privilege.temporaryAccessEndTime || ("" as string));

      const hasRequestExpired = requestState === "expired";

      if (hasRequestExpired)
        displayData = {
          label: "已过期",
          type: "danger",
          icon: TimerIcon,
          tooltipContent: `Expired ${format(request.expiresAt!, "M/d/yyyy h:mm aa")}`
        };
      else if (isRevoked)
        displayData = {
          label: "已撤销",
          type: "danger",
          icon: ShieldBanIcon,
          tooltipContent: request.revokedAt
            ? `Revoked ${format(request.revokedAt, "M/d/yyyy h:mm aa")}`
            : undefined
        };
      else if (isAccessExpired)
        displayData = {
          label: "访问已过期",
          type: "danger",
          icon: TimerIcon,
          tooltipContent: request.privilege?.temporaryAccessEndTime
            ? `Expired ${format(request.privilege.temporaryAccessEndTime, "M/d/yyyy h:mm aa")}`
            : undefined
        };
      else if (isAccepted)
        displayData = {
          label: "已授予访问权限",
          type: "success",
          icon: CheckIcon,
          tooltipContent: `Granted ${format(request.updatedAt, "M/d/yyyy h:mm aa")}`
        };
      else if (requestState === "rejected")
        displayData = {
          label: "已拒绝",
          type: "danger",
          icon: BanIcon,
          tooltipContent: `Rejected ${format(request.updatedAt, "M/d/yyyy h:mm aa")}`
        };
      else if (isPolicyDeleted)
        displayData = {
          label: "策略已删除",
          type: "danger",
          icon: ShieldBanIcon
        };
      else if (isDelegatedDispatchRetrying(request.id))
        displayData = {
          label: "正在重试",
          type: "info",
          icon: RefreshCwIcon,
          isIconSpinning: true
        };
      else if (request.delegatedApproval?.status === DelegatedApprovalRequestStatus.FailedDispatch)
        displayData = {
          label: "未提交",
          type: "danger",
          icon: TriangleAlertIcon,
          tooltipContent: request.delegatedApproval.statusReason ?? undefined
        };
      else if (request.delegatedApproval) {
        const delegatedApprovalName = delegatedApprovalOptions?.find(
          (option) => option.type === request.policy.delegatedApproval?.type
        )?.name;
        displayData =
          request.delegatedApproval.status === DelegatedApprovalRequestStatus.PendingDispatch
            ? {
                label: "正在提交",
                type: "info",
                icon: RefreshCwIcon,
                isIconSpinning: true
              }
            : {
                label: delegatedApprovalName
                  ? `${delegatedApprovalName} 中待处理`
                  : "等待外部审核",
                type: "warning",
                icon: HourglassIcon
              };
      } else if (userReviewStatus === ApprovalStatus.APPROVED) {
        displayData = {
          label: "等待额外审核",
          type: "warning",
          icon: ClipboardCheckIcon
        };
      } else if (!isReviewedByUser)
        displayData = {
          label: "需要审核",
          type: "warning",
          icon: ClipboardCheckIcon
        };

      return {
        displayData,
        isReviewedByUser,
        isRejectedByAnyone,
        isApprover,
        userReviewStatus,
        isAccepted,
        isSoftEnforcement,
        canBypass,
        isRequestedByCurrentUser,
        isSelfApproveAllowed
      };
    },
    [user, delegatedApprovalOptions]
  );

  const handleSelectRequest = useCallback(
    (request: TAccessApprovalRequest) => {
      navigate({ search: (prev) => ({ ...prev, requestId: request.id }) });
      setSelectedRequestId(request.id);
      handlePopUpOpen("reviewRequest");
    },
    [navigate, handlePopUpOpen]
  );

  // The polled list is the source of truth, so the open sheet follows a dispatch that fails or
  // completes instead of showing the snapshot it was opened with.
  const selectedRequest = useMemo(() => {
    if (!selectedRequestId) return null;
    const request = requests?.find((r) => r.id === selectedRequestId);
    if (!request) return null;

    const details = generateRequestDetails(request);
    const memberUser = membersGroupById?.[request.requestedByUserId]?.user;

    return {
      ...request,
      user: details.isRequestedByCurrentUser
        ? user
        : memberUser || {
            firstName: request.requestedByUser?.firstName,
            lastName: request.requestedByUser?.lastName,
            email: request.requestedByUser?.email
          },
      isRequestedByCurrentUser: details.isRequestedByCurrentUser,
      isSelfApproveAllowed: details.isSelfApproveAllowed,
      isApprover: details.isApprover
    };
  }, [selectedRequestId, requests, generateRequestDetails, membersGroupById, user]);

  const isFiltered = Boolean(
    search ||
    validEnvFilter ||
    validRequestedByFilter ||
    (statusFilter === "close" && closedRequestFilters.length < CLOSED_REQUEST_FILTERS.length)
  );

  useEffect(() => {
    if (requestId && !selectedRequestId && requests?.length) {
      const foundRequest = requests.find((r) => r.id === requestId);
      if (foundRequest) {
        handleSelectRequest(foundRequest);
      }
    }
  }, [requestId, requests]);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            访问请求
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/access-controls/access-requests" />
          </CardTitle>
          <CardDescription>
            请求并审核对敏感环境和文件夹中密钥的访问权限
          </CardDescription>
          <CardAction>
            {(() => {
              const requestAccessButton = (
                <Button
                  onClick={() => {
                    if (subscription && !subscription?.secretApproval) {
                      openUpgradeGate({
                        intent: SecretAccessRequestsUpgradeIntent,
                        paywallKey: "secret-manager.access-approval-request"
                      });
                      return;
                    }
                    handlePopUpOpen("requestAccess");
                  }}
                  variant="project"
                  isDisabled={policiesLoading || !policies?.length}
                >
                  <PlusIcon />
                  请求访问权限
                </Button>
              );

              if (!policiesLoading && !policies?.length) {
                return (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable wrapper required so the tooltip surfaces on keyboard focus despite the inner button being disabled */}
                      <span tabIndex={0}>{requestAccessButton}</span>
                    </TooltipTrigger>
                    <TooltipContent>
                      要提交访问请求，您的项目需先创建访问请求策略。
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return requestAccessButton;
            })()}
          </CardAction>
        </CardHeader>
        <CardContent className="@container flex flex-col">
          <div className="mb-4 flex flex-wrap items-center gap-2 @4xl:flex-nowrap">
            <InputGroup className="min-w-48 flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="按请求用户、环境或路径搜索..."
              />
            </InputGroup>
            <div className="flex shrink-0 items-center">
              {statusFilter === "close" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton
                      aria-label="按状态筛选已关闭的访问请求"
                      className="mr-2"
                      variant={
                        closedRequestFilters.length < CLOSED_REQUEST_FILTERS.length
                          ? "project"
                          : "outline"
                      }
                    >
                      <FilterIcon />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>按状态筛选</DropdownMenuLabel>
                    {CLOSED_REQUEST_FILTERS.map((filter) => (
                      <DropdownMenuCheckboxItem
                        key={filter.value}
                        checked={closedRequestFilters.includes(filter.value)}
                        onClick={(event) => {
                          event.preventDefault();
                          setClosedRequestFilters((currentFilters) =>
                            currentFilters.includes(filter.value)
                              ? currentFilters.filter((value) => value !== filter.value)
                              : [...currentFilters, filter.value]
                          );
                        }}
                      >
                        {filter.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Tabs
                value={statusFilter}
                onValueChange={(value) => setStatusFilter(value as "open" | "close")}
              >
                <TabsList variant="filled">
                  <TabsTrigger value="open">
                    <HourglassIcon className="size-3.5" />
                    待处理 {requestCount?.pendingCount ?? 0}
                  </TabsTrigger>
                  <TabsTrigger value="close">
                    <CheckIcon className="size-3.5" />
                    已关闭 {requestCount?.finalizedCount ?? 0}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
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
                emptyMessage="未找到结果。"
                placeholder="所有环境"
              />
            </div>
            {canReadMembers && (
              <div className="w-42 shrink-0">
                <Combobox
                  aria-label="筛选用户"
                  className="w-full"
                  options={requesterOptions}
                  value={
                    requesterOptions.find((option) => option.value === requestedByFilter) ?? null
                  }
                  onValueChange={(option) => setRequestedByFilter(option.value)}
                  onClear={() => setRequestedByFilter(undefined)}
                  getOptionValue={(option) => option.value}
                  getOptionLabel={(option) => option.label}
                  clearAriaLabel="Clear user filter"
                  searchPlaceholder="筛选用户"
                  searchAriaLabel="Filter users"
                  emptyMessage="未找到结果。"
                  placeholder="所有用户"
                />
              </div>
            )}
          </div>
          {!areRequestsPending && filteredRequests?.length === 0 && !isFiltered && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  否 {statusFilter === "open" ? "待处理" : "已关闭"} 访问请求
                </EmptyTitle>
                <EmptyDescription>
                  {statusFilter === "open"
                    ? "等待审核的访问请求将显示在此处。"
                    : "已批准、已拒绝、已吊销或已过期的访问请求将显示在此处。"}
                </EmptyDescription>
              </EmptyHeader>
              {canCreatePolicies && arePoliciesLoaded && !policies?.length && (
                <EmptyContent>
                  <Button variant="project" size="sm" onClick={onConfigurePolicies}>
                    <PlusIcon />
                    配置策略
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}
          {Boolean(!filteredRequests?.length && isFiltered && !areRequestsPending) && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>没有请求匹配筛选条件</EmptyTitle>
                <EmptyDescription>
                  没有匹配当前搜索或筛选条件的访问请求。
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {(areRequestsPending || !!filteredRequests?.length) && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    sortDirection={getSortDirection(AccessRequestOrderBy.Duration)}
                    onSortChange={(direction) =>
                      handleSort(AccessRequestOrderBy.Duration, direction)
                    }
                  >
                    时长
                    <ChevronDownIcon
                      className={getSortIconClassName(AccessRequestOrderBy.Duration)}
                    />
                  </TableHead>
                  <TableHead
                    sortDirection={getSortDirection(AccessRequestOrderBy.Environment)}
                    onSortChange={(direction) =>
                      handleSort(AccessRequestOrderBy.Environment, direction)
                    }
                  >
                    环境
                    <ChevronDownIcon
                      className={getSortIconClassName(AccessRequestOrderBy.Environment)}
                    />
                  </TableHead>
                  <TableHead
                    sortDirection={getSortDirection(AccessRequestOrderBy.SecretPath)}
                    onSortChange={(direction) =>
                      handleSort(AccessRequestOrderBy.SecretPath, direction)
                    }
                  >
                    密钥路径
                    <ChevronDownIcon
                      className={getSortIconClassName(AccessRequestOrderBy.SecretPath)}
                    />
                  </TableHead>
                  <TableHead
                    sortDirection={getSortDirection(AccessRequestOrderBy.RequestedBy)}
                    onSortChange={(direction) =>
                      handleSort(AccessRequestOrderBy.RequestedBy, direction)
                    }
                  >
                    请求人
                    <ChevronDownIcon
                      className={getSortIconClassName(AccessRequestOrderBy.RequestedBy)}
                    />
                  </TableHead>
                  <TableHead
                    sortDirection={getSortDirection(AccessRequestOrderBy.RequestedAt)}
                    onSortChange={(direction) =>
                      handleSort(AccessRequestOrderBy.RequestedAt, direction)
                    }
                  >
                    已请求
                    <ChevronDownIcon
                      className={getSortIconClassName(AccessRequestOrderBy.RequestedAt)}
                    />
                  </TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead variant="action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {areRequestsPending &&
                  Array.from({ length: 3 }).map((_, idx) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <TableRow key={`access-request-skeleton-${idx}`}>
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
                {sortedRequests.slice(offset, perPage * page).map((request) => {
                  const details = generateRequestDetails(request);
                  const StatusIcon = details.displayData.icon;
                  const memberUser = membersGroupById?.[request.requestedByUserId]?.user;
                  const requester = memberUser || request.requestedByUser;
                  const requesterName =
                    [requester?.firstName, requester?.lastName].filter(Boolean).join(" ") ||
                    requester?.email;
                  const isExpiringSoon =
                    request.expiresAt &&
                    request.status === ApprovalStatus.PENDING &&
                    !isRequestExpired(request);
                  const environmentDisplayName =
                    environmentNamesBySlug[request.environmentName] ?? request.environmentName;
                  const requestedSecretPath = getRequestedSecretPath(request);

                  return (
                    <TableRow key={request.id} linked>
                      <TableCell>
                        {request.isTemporary ? (
                          <Badge variant="info">
                            <TimerIcon />
                            <span className="whitespace-nowrap">
                              {(() => {
                                const rangeMs = parseAccessDurationMs(request.temporaryRange);
                                return rangeMs ? formatAccessDuration(rangeMs) : "Temporary";
                              })()}
                            </span>
                          </Badge>
                        ) : (
                          <Badge variant="neutral">永久</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <RowLink
                          from={ROUTE_PATHS.SecretManager.ApprovalPage.path}
                          to="."
                          search={(prev) => ({ ...prev, requestId: request.id })}
                        >
                          {environmentDisplayName}
                        </RowLink>
                      </TableCell>
                      <TableCell title={requestedSecretPath}>
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono">{requestedSecretPath}</span>
                          {requestedSecretPath === ENTIRE_SCOPE_PATH && (
                            <Badge variant="warning">
                              <TriangleAlertIcon />
                              整个范围
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {requester ? (
                          <div className="flex items-center gap-2">
                            <span className="text-foreground">{requesterName}</span>
                            {request.requestedByUserId === user.id && (
                              <Badge variant="neutral">您</Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              {formatDistance(new Date(request.createdAt), new Date())} 前
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {format(new Date(request.createdAt), "M/d/yyyy h:mm aa")}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {details.displayData.tooltipContent ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant={details.displayData.type}>
                                  {StatusIcon && (
                                    <StatusIcon
                                      className={
                                        details.displayData.isIconSpinning
                                          ? "animate-spin"
                                          : undefined
                                      }
                                    />
                                  )}
                                  <span className="whitespace-nowrap">
                                    {details.displayData.label}
                                  </span>
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>{details.displayData.tooltipContent}</TooltipContent>
                            </Tooltip>
                          ) : (
                            <Badge variant={details.displayData.type}>
                              {StatusIcon && (
                                <StatusIcon
                                  className={
                                    details.displayData.isIconSpinning ? "animate-spin" : undefined
                                  }
                                />
                              )}
                              <span className="whitespace-nowrap">{details.displayData.label}</span>
                            </Badge>
                          )}
                          {isExpiringSoon && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge
                                  variant={
                                    new Date(request.expiresAt!).getTime() - Date.now() <
                                    24 * 60 * 60 * 1000
                                      ? "danger"
                                      : "warning"
                                  }
                                >
                                  <TimerIcon />
                                  {formatDistance(new Date(request.expiresAt!), new Date())}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                到期 {format(request.expiresAt!, "M/d/yyyy h:mm aa")}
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
                                search={(prev) => ({ ...prev, requestId: request.id })}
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
          {Boolean(filteredRequests.length) && (
            <Pagination
              count={filteredRequests.length}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          )}
        </CardContent>
      </Card>
      {!!policies && (
        <RequestAccessModal
          policies={policies}
          isOpen={popUp.requestAccess.isOpen}
          onOpenChange={() => {
            queryClient.invalidateQueries({
              queryKey: accessApprovalKeys.getAccessApprovalRequests(
                projectSlug,
                validEnvFilter,
                validRequestedByFilter
              )
            });
            handlePopUpClose("requestAccess");
          }}
        />
      )}

      {!!selectedRequest && (
        <ReviewAccessRequestModal
          policies={policies || []}
          projectSlug={projectSlug}
          request={selectedRequest}
          members={members || []}
          isOpen={popUp.reviewRequest.isOpen}
          onOpenChange={(open) => {
            if (!open) {
              navigate({ search: (prev) => ({ ...prev, requestId: "" }) });
            }

            handlePopUpClose("reviewRequest");
            setSelectedRequestId(null);
            refetchRequests();
          }}
          canBypass={generateRequestDetails(selectedRequest).canBypass}
        />
      )}

      {upgradeGate}
    </>
  );
};

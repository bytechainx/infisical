import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { FilterIcon, SearchIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  PageHeader,
  RowLink,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getInstancePinningLink } from "@app/helpers/project";
import { useDebounce } from "@app/hooks";
import {
  APPLICATION_POLICY_TYPES,
  ApprovalPolicyScope,
  ApprovalPolicyType
} from "@app/hooks/api/approvalPolicies";
import {
  approvalRequestQuery,
  ApprovalRequestStatus,
  CodeSigningRequestData,
  TApprovalRequest
} from "@app/hooks/api/approvalRequests";
import { useListPkiApplications } from "@app/hooks/api/pkiApplications";
import { ProjectType } from "@app/hooks/api/projects/types";
import { combineNewestFirst } from "@app/lib/fn/array";

import {
  getApplicationRequestSummary,
  matchesApplicationRequestSearch
} from "./RequestsPage.utils";

type StatusFilter = "pending" | "approved" | "rejected";

const STATUS_FILTERS: {
  key: StatusFilter;
  label: string;
  matches: (s: ApprovalRequestStatus) => boolean;
}[] = [
  { key: "pending", label: "待处理", matches: (s) => s === ApprovalRequestStatus.Pending },
  { key: "approved", label: "已批准", matches: (s) => s === ApprovalRequestStatus.Approved },
  {
    key: "rejected",
    label: "已拒绝",
    matches: (s) =>
      s === ApprovalRequestStatus.Rejected ||
      s === ApprovalRequestStatus.Cancelled ||
      s === ApprovalRequestStatus.Expired
  }
];

const STATUS_BADGE: Record<
  ApprovalRequestStatus,
  { label: string; variant: "warning" | "success" | "danger" | "neutral" | "info" }
> = {
  [ApprovalRequestStatus.Pending]: { label: "待审核", variant: "warning" },
  [ApprovalRequestStatus.Approved]: { label: "已批准", variant: "success" },
  [ApprovalRequestStatus.Rejected]: { label: "已拒绝", variant: "danger" },
  [ApprovalRequestStatus.Cancelled]: { label: "已取消", variant: "neutral" },
  [ApprovalRequestStatus.Expired]: { label: "已过期", variant: "neutral" }
};

const formatRelative = (iso: string): string => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const getCodeSigningData = (data: unknown): CodeSigningRequestData | null => {
  if (!data || typeof data !== "object") return null;
  const wrapped = (data as { requestData?: unknown }).requestData;
  if (wrapped && typeof wrapped === "object" && "signerName" in (wrapped as object)) {
    return wrapped as CodeSigningRequestData;
  }
  return null;
};

export const RequestsPage = () => {
  const { orgId } = useParams({ strict: false }) as { orgId?: string };
  const { currentProject } = useProject();
  const projectId = currentProject.id;
  const search = useSearch({ strict: false }) as { selectedTab?: string };
  const navigate = useNavigate();
  const selectedTab = search.selectedTab ?? "application-requests";

  const [statusFilters, setStatusFilters] = useState<Set<StatusFilter>>(
    () => new Set<StatusFilter>(["pending"])
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch] = useDebounce(searchInput, 300);

  const [signingStatusFilters, setSigningStatusFilters] = useState<Set<StatusFilter>>(
    () => new Set<StatusFilter>(["pending"])
  );
  const [signingSearchInput, setSigningSearchInput] = useState("");
  const [debouncedSigningSearch] = useDebounce(signingSearchInput, 300);

  const toggleStatusFilter = (key: StatusFilter) => {
    setStatusFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const isFiltered = statusFilters.size > 0;

  const toggleSigningStatusFilter = (key: StatusFilter) => {
    setSigningStatusFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const isSigningFiltered = signingStatusFilters.size > 0;

  const { data: requests, isPending: isRequestsLoading } = useQueries({
    queries: APPLICATION_POLICY_TYPES.map((policyType) =>
      approvalRequestQuery.list({
        policyType,
        scope: ApprovalPolicyScope.Project,
        scopeId: projectId
      })
    ),
    combine: combineNewestFirst<TApprovalRequest>
  });

  const { data: signingRequests = [], isPending: isSigningRequestsLoading } = useQuery(
    approvalRequestQuery.list({
      policyType: ApprovalPolicyType.CertCodeSigning,
      scope: ApprovalPolicyScope.Project,
      scopeId: projectId
    })
  );

  const pendingApplicationCount = useMemo(
    () =>
      (requests as TApprovalRequest[]).filter((r) => r.status === ApprovalRequestStatus.Pending)
        .length,
    [requests]
  );
  const pendingSigningCount = useMemo(
    () =>
      (signingRequests as TApprovalRequest[]).filter(
        (r) => r.status === ApprovalRequestStatus.Pending
      ).length,
    [signingRequests]
  );

  // resolve names only for the applications actually referenced by the visible
  // requests, rather than loading the project's entire application list
  const referencedAppIds = useMemo(() => {
    const ids = new Set<string>();
    (requests as TApprovalRequest[]).forEach((r) => {
      if (r.scopeType === ApprovalPolicyScope.PkiApplication && r.scopeId) ids.add(r.scopeId);
    });
    return Array.from(ids);
  }, [requests]);

  const { data: appsResponse } = useListPkiApplications(
    { applicationIds: referencedAppIds, limit: 100 },
    { enabled: referencedAppIds.length > 0 }
  );
  const appById = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    (appsResponse?.applications ?? []).forEach((a) => map.set(a.id, { id: a.id, name: a.name }));
    return map;
  }, [appsResponse]);

  const filtered = useMemo(() => {
    const norm = debouncedSearch.trim().toLowerCase();
    const activeFilters = STATUS_FILTERS.filter((f) => statusFilters.has(f.key));
    const matchesStatus = (s: ApprovalRequestStatus) =>
      activeFilters.length === 0 || activeFilters.some((f) => f.matches(s));

    return (requests as TApprovalRequest[])
      .filter((r) => matchesStatus(r.status as ApprovalRequestStatus))
      .filter((r) => matchesApplicationRequestSearch(r, norm));
  }, [requests, statusFilters, debouncedSearch]);

  const filteredSigning = useMemo(() => {
    const norm = debouncedSigningSearch.trim().toLowerCase();
    const activeFilters = STATUS_FILTERS.filter((f) => signingStatusFilters.has(f.key));
    const matchesStatus = (s: ApprovalRequestStatus) =>
      activeFilters.length === 0 || activeFilters.some((f) => f.matches(s));

    return (signingRequests as TApprovalRequest[])
      .filter((r) => matchesStatus(r.status as ApprovalRequestStatus))
      .filter((r) => {
        if (!norm) return true;
        const signerName = getCodeSigningData(r.requestData)?.signerName ?? "";
        const requester = `${r.requesterName} ${r.requesterEmail}`;
        return signerName.toLowerCase().includes(norm) || requester.toLowerCase().includes(norm);
      });
  }, [signingRequests, signingStatusFilters, debouncedSigningSearch]);

  return (
    <>
      <PageTitle title="请求" />
      <div className="h-full bg-page">
        <div className="mx-auto flex flex-col text-foreground-inverse">
          <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
            <PageHeader
              scope={ProjectType.CertificateManager}
              title="审批请求"
              description="审核您所有应用和签名者中的待审批请求"
            />

            <Tabs
              value={selectedTab}
              onValueChange={(v) =>
                navigate({
                  to: "/organizations/$orgId/cert-manager/requests",
                  params: { orgId: orgId ?? "" },
                  search: { selectedTab: v as "application-requests" | "signing-requests" }
                })
              }
            >
              <TabsList variant="project" aria-label="审批请求区块">
                <TabsTrigger value="application-requests" className="gap-2">
                  应用请求
                  {Boolean(pendingApplicationCount) && (
                    <Badge variant="warning" isSquare>
                      {pendingApplicationCount}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="signing-requests" className="gap-2">
                  签名请求
                  {Boolean(pendingSigningCount) && (
                    <Badge variant="warning" isSquare>
                      {pendingSigningCount}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="application-requests">
                <Card>
                  <CardHeader>
                    <CardTitle>应用请求</CardTitle>
                    <CardDescription>
                      来自您应用的待处理证书签发、续期、吊销和删除请求。
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4 flex gap-2">
                      <InputGroup className="flex-1">
                        <InputGroupAddon>
                          <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                          placeholder="按公用名、类型、配置文件或请求者搜索..."
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                        />
                      </InputGroup>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            aria-label="按状态筛选"
                            variant={isFiltered ? "project" : "outline"}
                          >
                            <FilterIcon className="size-4" />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>按状态筛选</DropdownMenuLabel>
                          {STATUS_FILTERS.map((f) => (
                            <DropdownMenuCheckboxItem
                              key={f.key}
                              checked={statusFilters.has(f.key)}
                              onClick={(e) => {
                                e.preventDefault();
                                toggleStatusFilter(f.key);
                              }}
                            >
                              {f.label}
                            </DropdownMenuCheckboxItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {isRequestsLoading && (
                      <Empty>
                        <EmptyHeader>
                          <EmptyTitle>正在加载…</EmptyTitle>
                        </EmptyHeader>
                      </Empty>
                    )}
                    {!isRequestsLoading && filtered.length === 0 && (
                      <Empty className="border">
                        <EmptyHeader>
                          <EmptyTitle>
                            {statusFilters.size === 1 && statusFilters.has("pending")
                              ? "无待审核的请求"
                              : "暂无请求"}
                          </EmptyTitle>
                          <EmptyDescription>
                            来自任何应用的证书请求、吊销和删除操作都会显示在此处。
                          </EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    )}
                    {!isRequestsLoading && filtered.length > 0 && (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>通用名称</TableHead>
                            <TableHead>类型</TableHead>
                            <TableHead>配置</TableHead>
                            <TableHead>应用</TableHead>
                            <TableHead>请求者</TableHead>
                            <TableHead>状态</TableHead>
                            <TableHead>已请求</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((r) => {
                            const summary = getApplicationRequestSummary(r);
                            const cn = summary.displayName || "—";
                            const profile = summary.profileName || "—";
                            const requestAppId =
                              r.scopeType === ApprovalPolicyScope.PkiApplication ? r.scopeId : null;
                            const app = requestAppId ? appById.get(requestAppId) : null;
                            const badge = STATUS_BADGE[r.status as ApprovalRequestStatus] ?? {
                              label: r.status,
                              variant: "neutral" as const
                            };

                            return (
                              <TableRow key={r.id} className="[&>td]:py-3" linked>
                                <TableCell isTruncatable className="font-mono">
                                  <RowLink
                                    {...getInstancePinningLink(
                                      currentProject.orgId,
                                      currentProject,
                                      `approvals/${r.id}`
                                    )!}
                                    search={
                                      {
                                        policyType: r.type,
                                        from: "root-requests"
                                      } as never
                                    }
                                  >
                                    {cn}
                                  </RowLink>
                                </TableCell>
                                <TableCell>{summary.typeLabel}</TableCell>
                                <TableCell className="font-mono text-xs">{profile}</TableCell>
                                <TableCell className="font-mono text-xs">
                                  {app ? (
                                    <Link
                                      {...getInstancePinningLink(
                                        currentProject.orgId,
                                        currentProject,
                                        `applications/${app.name}`
                                      )!}
                                      className="text-foreground hover:text-project"
                                    >
                                      {app.name}
                                    </Link>
                                  ) : (
                                    <span className="text-accent">—</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <div>{r.requesterName || "—"}</div>
                                  {r.requesterEmail ? (
                                    <div className="text-xs text-accent">{r.requesterEmail}</div>
                                  ) : null}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={badge.variant}>{badge.label}</Badge>
                                </TableCell>
                                <TableCell className="text-accent">
                                  {formatRelative(r.createdAt)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="signing-requests">
                <Card>
                  <CardHeader>
                    <CardTitle>签名请求</CardTitle>
                    <CardDescription>
                      来自您签名者的待处理代码签名请求。
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4 flex gap-2">
                      <InputGroup className="flex-1">
                        <InputGroupAddon>
                          <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                          placeholder="按签名者或请求者搜索..."
                          value={signingSearchInput}
                          onChange={(e) => setSigningSearchInput(e.target.value)}
                        />
                      </InputGroup>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            aria-label="按状态筛选"
                            variant={isSigningFiltered ? "project" : "outline"}
                          >
                            <FilterIcon className="size-4" />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>按状态筛选</DropdownMenuLabel>
                          {STATUS_FILTERS.map((f) => (
                            <DropdownMenuCheckboxItem
                              key={f.key}
                              checked={signingStatusFilters.has(f.key)}
                              onClick={(e) => {
                                e.preventDefault();
                                toggleSigningStatusFilter(f.key);
                              }}
                            >
                              {f.label}
                            </DropdownMenuCheckboxItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {isSigningRequestsLoading && (
                      <Empty>
                        <EmptyHeader>
                          <EmptyTitle>正在加载…</EmptyTitle>
                        </EmptyHeader>
                      </Empty>
                    )}
                    {!isSigningRequestsLoading && filteredSigning.length === 0 && (
                      <Empty className="border">
                        <EmptyHeader>
                          <EmptyTitle>
                            {signingStatusFilters.size === 1 && signingStatusFilters.has("pending")
                              ? "无待审核的请求"
                              : "暂无请求"}
                          </EmptyTitle>
                          <EmptyDescription>
                            来自任意签名者的代码签名请求将显示在此处。
                          </EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    )}
                    {!isSigningRequestsLoading && filteredSigning.length > 0 && (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>签名者</TableHead>
                            <TableHead>请求者</TableHead>
                            <TableHead>状态</TableHead>
                            <TableHead>已请求</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredSigning.map((r) => {
                            const signingData = getCodeSigningData(r.requestData);
                            const signerName = signingData?.signerName ?? "—";
                            const badge = STATUS_BADGE[r.status as ApprovalRequestStatus] ?? {
                              label: r.status,
                              variant: "neutral" as const
                            };

                            return (
                              <TableRow key={r.id} className="[&>td]:py-3" linked>
                                <TableCell isTruncatable className="font-mono">
                                  <RowLink
                                    {...getInstancePinningLink(
                                      currentProject.orgId,
                                      currentProject,
                                      `approvals/${r.id}`
                                    )!}
                                    search={
                                      {
                                        policyType: ApprovalPolicyType.CertCodeSigning,
                                        from: "root-requests"
                                      } as never
                                    }
                                  >
                                    {signerName}
                                  </RowLink>
                                </TableCell>
                                <TableCell>{r.requesterName || r.requesterEmail || "—"}</TableCell>
                                <TableCell>
                                  <Badge variant={badge.variant}>{badge.label}</Badge>
                                </TableCell>
                                <TableCell className="text-accent">
                                  {formatRelative(r.createdAt)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </>
  );
};

import { useState } from "react";
import {
  FilterBar,
  type FilterBarField,
  type FilterBarFilter
} from "@infisical/cipher/patterns/filter-bar";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { ApprovalPolicyScope, ApprovalPolicyType } from "@app/hooks/api/approvalPolicies/types";
import {
  ApprovalRequestStatus,
  type TApprovalRequest
} from "@app/hooks/api/approvalRequests/types";

import { useV4Adapter } from "../../data/adapters";
import { orgHref, v4Path } from "../../links";
import {
  applicationRequestSummaryOf,
  RequestStatus,
  requestedAgo,
  signingDataOf
} from "../components/approval";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";

const routeId = v4Path("/organizations/$orgId/cert-manager/requests");
const detailPath = v4Path("/organizations/$orgId/cert-manager/approvals/$approvalRequestId");

type Tab = "application-requests" | "signing-requests";

const statusMatches: Record<string, (status: ApprovalRequestStatus) => boolean> = {
  pending: (status) => status === ApprovalRequestStatus.Pending,
  approved: (status) => status === ApprovalRequestStatus.Approved,
  rejected: (status) =>
    status === ApprovalRequestStatus.Rejected ||
    status === ApprovalRequestStatus.Cancelled ||
    status === ApprovalRequestStatus.Expired
};

const statusField: FilterBarField = {
  key: "status",
  label: "状态",
  type: "multi-select",
  options: [
    { value: "pending", label: "待处理" },
    { value: "approved", label: "已批准" },
    { value: "rejected", label: "已拒绝" }
  ]
};

const pendingOnly: FilterBarFilter[] = [{ field: "status", values: ["pending"] }];

const RequestsTable = ({
  orgId,
  policyType,
  requests,
  loading
}: {
  orgId: string;
  policyType: ApprovalPolicyType;
  requests: TApprovalRequest[];
  loading: boolean;
}) => {
  const isSigning = policyType === ApprovalPolicyType.CertCodeSigning;
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>(pendingOnly);
  const appIds = [
    ...new Set(
      requests.flatMap((request) =>
        request.scopeType === ApprovalPolicyScope.PkiApplication && request.scopeId
          ? [request.scopeId]
          : []
      )
    )
  ];
  const { data: applications = [] } = useV4Adapter("approvalRequests").useApplications(
    isSigning ? [] : appIds
  );
  const statuses = filters.find((filter) => filter.field === "status")?.values ?? [];
  const term = query.trim().toLowerCase();
  const rows = requests
    .filter(
      (request) => !statuses.length || statuses.some((key) => statusMatches[key]?.(request.status))
    )
    .filter((request) => {
      if (!term) return true;
      const requester = `${request.requesterName} ${request.requesterEmail}`;
      const summary = applicationRequestSummaryOf(request);
      const haystack = isSigning
        ? [signingDataOf(request)?.signerName, requester]
        : [summary.commonName, summary.typeLabel, summary.profileName, requester];
      return haystack.some((value) => value?.toLowerCase().includes(term));
    });
  const applicationOf = (request: TApprovalRequest) =>
    request.scopeType === ApprovalPolicyScope.PkiApplication
      ? applications.find((application) => application.id === request.scopeId)
      : undefined;
  const link = (request: TApprovalRequest, text: string) => (
    <RowLink
      link={{
        to: detailPath,
        params: { orgId, approvalRequestId: request.id },
        search: { policyType: request.type, from: "root-requests" }
      }}
    >
      {text}
    </RowLink>
  );
  const requester: DataTableColumn<TApprovalRequest> = {
    id: "requester",
    header: "请求者",
    width: 240,
    text: (request) => request.requesterName || request.requesterEmail,
    render: (request) => request.requesterName || request.requesterEmail || "Unknown"
  };
  const tail: DataTableColumn<TApprovalRequest>[] = [
    {
      id: "status",
      header: "状态",
      width: 152,
      render: (request) => <RequestStatus status={request.status} />
    },
    {
      id: "requested",
      header: "已请求",
      width: 144,
      render: (request) => requestedAgo(request.createdAt)
    }
  ];
  const columns: DataTableColumn<TApprovalRequest>[] = isSigning
    ? [
        {
          id: "signer",
          header: "签名者",
          primary: true,
          grow: true,
          text: (request) => signingDataOf(request)?.signerName ?? "",
          render: (request) => link(request, signingDataOf(request)?.signerName ?? "Unknown signer")
        },
        requester,
        ...tail
      ]
    : [
        {
          id: "commonName",
          header: "通用名称",
          primary: true,
          grow: true,
          text: (request) => applicationRequestSummaryOf(request).commonName,
          render: (request) =>
            link(request, applicationRequestSummaryOf(request).displayName || "No common name")
        },
        {
          id: "type",
          header: "类型",
          width: 120,
          render: (request) => applicationRequestSummaryOf(request).typeLabel
        },
        {
          id: "profile",
          header: "配置",
          width: 152,
          render: (request) => applicationRequestSummaryOf(request).profileName || "None"
        },
        {
          id: "application",
          header: "应用",
          width: 160,
          render: (request) => {
            const application = applicationOf(request);
            if (!application) return "None";
            return (
              <Button variant="link" asChild>
                <a href={orgHref(orgId, `/cert-manager/applications/${application.name}`)}>
                  {application.name}
                </a>
              </Button>
            );
          }
        },
        requester,
        ...tail
      ];
  const filtered = Boolean(term) || statuses.length !== 1 || statuses[0] !== "pending";
  const onlyPending = statuses.length === 1 && statuses[0] === "pending";
  return (
    <Stack gap="toolbar">
      <FilterBar
        label={isSigning ? "签名请求筛选器" : "应用请求筛选器"}
        editor="batched"
        fields={[statusField]}
        value={filters}
        onChange={setFilters}
        search={
          <Input
            icon="search"
            aria-label={isSigning ? "搜索签名请求" : "搜索应用请求"}
            placeholder={
              isSigning
                ? "按签名者或请求者搜索"
                : "按公用名、类型、配置文件或请求者搜索"
            }
            slashShortcut
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        }
      />
      <DataTable
        label={isSigning ? "签名请求" : "应用请求"}
        rows={rows}
        loading={loading}
        columns={columns}
        getRowId={(request) => request.id}
        rowLabel={(request) =>
          (isSigning
            ? signingDataOf(request)?.signerName
            : applicationRequestSummaryOf(request).displayName) || request.id
        }
        empty={
          filtered && requests.length ? (
            <NoResultsState
              filters={statuses.length > 0}
              onClear={() => {
                setQuery("");
                if (statuses.length > 0) setFilters(pendingOnly);
              }}
            />
          ) : (
            <EmptyState
              size="sm"
              icon="inbox"
              title={onlyPending ? "无待审核的请求" : "暂无请求"}
              description={
                isSigning
                  ? "来自任意签名者的代码签名请求都会显示在此处。"
                  : "来自任何应用的证书签发、续期和吊销请求都会显示在此处。"
              }
            />
          )
        }
        persistentStatus={
          requests.length ? `${rows.length} of ${requests.length} requests` : undefined
        }
      />
    </Stack>
  );
};

const RequestsContent = () => {
  const { orgId } = useParams({ from: routeId });
  const { selectedTab } = useSearch({ from: routeId });
  const navigate = useNavigate({ from: routeId });
  const { projectId, isPending: isResolving } = useCertManagerProjectId(orgId);
  const approvals = useV4Adapter("approvalRequests");
  const scope = { scope: ApprovalPolicyScope.Project, scopeId: projectId ?? "" };
  const certRequests = approvals.useRequests({
    policyType: ApprovalPolicyType.CertRequest,
    ...scope
  });
  const revocationRequests = approvals.useRequests({
    policyType: ApprovalPolicyType.CertRevocation,
    ...scope
  });
  const applicationRequests = [
    ...(certRequests.data ?? []),
    ...(revocationRequests.data ?? [])
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const signingRequests = approvals.useRequests({
    policyType: ApprovalPolicyType.CertCodeSigning,
    ...scope
  });
  if (isResolving) return <Loader size="page" label="正在加载审批请求" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  const tab: Tab = selectedTab ?? "application-requests";
  const pendingCount = (requests?: TApprovalRequest[]) =>
    requests?.filter((request) => request.status === ApprovalRequestStatus.Pending).length ||
    undefined;
  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          title="请求"
          tabs={
            <Tabs
              label="审批请求区块"
              value={tab}
              onValueChange={(next) =>
                navigate({
                  search: next === "application-requests" ? {} : { selectedTab: next as Tab }
                })
              }
              tabs={[
                {
                  value: "application-requests",
                  label: "应用请求",
                  count: pendingCount(applicationRequests)
                },
                {
                  value: "signing-requests",
                  label: "签名请求",
                  count: pendingCount(signingRequests.data)
                }
              ]}
            />
          }
        />
        {tab === "application-requests" && (
          <RequestsTable
            key="application-requests"
            orgId={orgId}
            policyType={ApprovalPolicyType.CertRequest}
            requests={applicationRequests}
            loading={certRequests.isPending || revocationRequests.isPending}
          />
        )}
        {tab === "signing-requests" && (
          <RequestsTable
            key="signing-requests"
            orgId={orgId}
            policyType={ApprovalPolicyType.CertCodeSigning}
            requests={signingRequests.data ?? []}
            loading={signingRequests.isPending}
          />
        )}
      </Stack>
    </TooltipProvider>
  );
};

export const RequestsPage = () => (
  <>
    <PageTitle title="请求" />
    <RequestsContent />
  </>
);

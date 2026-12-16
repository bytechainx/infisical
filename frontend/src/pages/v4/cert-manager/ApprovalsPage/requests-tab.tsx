import { useState } from "react";
import {
  FilterBar,
  type FilterBarField,
  type FilterBarFilter
} from "@infisical/cipher/patterns/filter-bar";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { StatusText } from "@infisical/cipher/ui/text";

import { ApprovalPolicyScope, ApprovalPolicyType } from "@app/hooks/api/approvalPolicies/types";
import {
  ApprovalRequestStatus,
  type TApprovalRequest
} from "@app/hooks/api/approvalRequests/types";

import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { v4Path } from "../../links";
import { certDataOf, needsApprovalFrom, RequestStatus, requestedAgo } from "../components/approval";

const detailPath = v4Path("/organizations/$orgId/cert-manager/approvals/$approvalRequestId");

const statusField: FilterBarField = {
  key: "status",
  label: "状态",
  type: "select",
  options: [
    { value: ApprovalRequestStatus.Pending, label: "开启" },
    { value: ApprovalRequestStatus.Approved, label: "已批准" },
    { value: ApprovalRequestStatus.Cancelled, label: "已取消" },
    { value: ApprovalRequestStatus.Rejected, label: "已拒绝" },
    { value: ApprovalRequestStatus.Expired, label: "已过期" }
  ]
};

const openOnly: FilterBarFilter[] = [{ field: "status", values: [ApprovalRequestStatus.Pending] }];

export const RequestsTab = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const approvals = useV4Adapter("approvalRequests");
  const { user } = useV4Session();
  const { data: viewer } = approvals.useViewer(projectId);
  const { data: requests = [], isPending } = approvals.useRequests({
    policyType: ApprovalPolicyType.CertRequest,
    scope: ApprovalPolicyScope.Project,
    scopeId: projectId
  });
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>(openOnly);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize("CertApprovalRequestTable", 10);
  const me = { userId: user.id, groupIds: viewer?.groupIds ?? [] };
  const status = filters.find((filter) => filter.field === "status")?.values[0];
  const term = query.trim().toLowerCase();
  const rows = requests
    .filter((request) => !status || request.status === status)
    .filter((request) => {
      if (!term) return true;
      const data = certDataOf(request);
      return [
        request.requesterName,
        request.requesterEmail,
        request.justification,
        data?.profileName,
        data?.certificateRequest?.commonName
      ].some((value) => value?.toLowerCase().includes(term));
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const columns: DataTableColumn<TApprovalRequest>[] = [
    {
      id: "requester",
      header: "请求者",
      primary: true,
      grow: true,
      text: (request) => request.requesterName || request.requesterEmail,
      render: (request) => (
        <RowLink
          link={{
            to: detailPath,
            params: { orgId, approvalRequestId: request.id },
            search: { policyType: ApprovalPolicyType.CertRequest }
          }}
        >
          {request.requesterName || "未知"}
        </RowLink>
      )
    },
    {
      id: "email",
      header: "邮箱",
      width: 208,
      render: (request) => request.requesterEmail || "None"
    },
    {
      id: "profile",
      header: "配置",
      width: 152,
      render: (request) => certDataOf(request)?.profileName ?? "None"
    },
    {
      id: "commonName",
      header: "通用名称",
      width: 224,
      render: (request) => certDataOf(request)?.certificateRequest?.commonName || "None"
    },
    {
      id: "status",
      header: "状态",
      width: 168,
      render: (request) =>
        needsApprovalFrom(request, me) ? (
          <StatusText tone="warn" icon="alert-c">
            需要审批
          </StatusText>
        ) : (
          <RequestStatus status={request.status} />
        )
    },
    {
      id: "requested",
      header: "已请求",
      width: 144,
      render: (request) => requestedAgo(request.createdAt)
    }
  ];
  const filtered = Boolean(term) || status !== ApprovalRequestStatus.Pending;
  return (
    <Stack gap="toolbar">
      <FilterBar
        label="证书请求筛选器"
        editor="batched"
        fields={[statusField]}
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        search={
          <Input
            icon="search"
            aria-label="搜索证书申请"
            placeholder="搜索证书申请"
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
        label="证书审批请求"
        rows={rows.slice((page - 1) * pageSize, page * pageSize)}
        loading={isPending}
        columns={columns}
        getRowId={(request) => request.id}
        rowLabel={(request) => request.requesterName || request.id}
        empty={
          filtered && requests.length ? (
            <NoResultsState
              filters={status !== ApprovalRequestStatus.Pending}
              onClear={() => {
                setQuery("");
                setFilters(openOnly);
                setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="inbox" title="未找到证书审批请求" />
          )
        }
        pagination={
          showPagination(rows.length) ? (
            <Pagination
              label="证书审批请求页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={rows.length}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50]}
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

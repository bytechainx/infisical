import { useState } from "react";
import {
  FilterBar,
  type FilterBarField,
  type FilterBarFilter
} from "@infisical/cipher/patterns/filter-bar";
import { Badge, type BadgeTone } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { CertificateRequestStatus } from "@app/hooks/api/certificates/enums";
import type { TCertificateRequestListItem } from "@app/hooks/api/certificates/types";
import {
  PkiApplicationResourceActions,
  PkiApplicationResourceSub,
  type TPkiApplication
} from "@app/hooks/api/pkiApplications/types";

import { formatDate, formatDateTime } from "../../access/roles";
import { failed, toast } from "../../access/toast";
import { RESTRICTED } from "../../access/ui";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import type { PkiApplicationPermission } from "../../data/pki-applications/contract";
import { certificateHref, orgHref, useGo } from "../../links";
import { RequestCertificateSheet } from "../components/certificate-requests/request-sheet";
import { filterValueToMetadata, metadataField } from "../InventoryPage/inventory-filters";
import { appCan, plural } from "./shared";

type StatusFilter = "pending" | "issued" | "failed";

const statusField: FilterBarField = {
  key: "status",
  label: "状态",
  type: "select",
  options: [
    { value: "pending", label: "待处理" },
    { value: "issued", label: "已签发" },
    { value: "failed", label: "失败" }
  ]
};

const statusMeta: Record<string, { label: string; tone: BadgeTone; fallback?: string }> = {
  [CertificateRequestStatus.ISSUED]: { label: "已签发", tone: "ok" },
  [CertificateRequestStatus.FAILED]: {
    label: "失败",
    tone: "bad",
    fallback: "Certificate request failed"
  },
  [CertificateRequestStatus.REJECTED]: {
    label: "失败",
    tone: "bad",
    fallback: "Certificate request failed"
  },
  [CertificateRequestStatus.PENDING]: {
    label: "等待签发",
    tone: "info",
    fallback: "Awaiting issuance"
  },
  [CertificateRequestStatus.PENDING_VALIDATION]: {
    label: "等待校验",
    tone: "warn",
    fallback: "Awaiting CA validation"
  },
  [CertificateRequestStatus.PENDING_APPROVAL]: { label: "待审批", tone: "warn" }
};

const requestName = (request: TCertificateRequestListItem) =>
  request.commonName || request.altNames?.split(",")[0]?.trim() || "Unnamed request";

const shortSerial = (serial?: string) =>
  serial && serial.length > 12 ? `${serial.slice(0, 5)}…${serial.slice(-5)}` : serial;

const RequestStatus = ({
  request,
  orgId,
  applicationName
}: {
  request: TCertificateRequestListItem;
  orgId: string;
  applicationName?: string;
}) => {
  const go = useGo();
  const meta = statusMeta[request.status] ?? { label: request.status, tone: "outline" };
  if (request.status === CertificateRequestStatus.PENDING_APPROVAL && request.approvalRequestId)
    return (
      <Badge
        tone="warn"
        dot
        link={go.link(
          orgHref(
            orgId,
            `/cert-manager/approvals/${request.approvalRequestId}${applicationName ? `?applicationName=${encodeURIComponent(applicationName)}` : ""}`
          )
        )}
      >
        待审批
      </Badge>
    );
  const badge = (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
  const detail = request.errorMessage || request.pendingMessage || meta.fallback;
  return detail && request.status !== CertificateRequestStatus.ISSUED ? (
    <Tooltip content={detail}>
      <span>{badge}</span>
    </Tooltip>
  ) : (
    badge
  );
};

export const RequestsTab = ({
  orgId,
  application,
  access
}: {
  orgId: string;
  application: TPkiApplication;
  access: PkiApplicationPermission;
}) => {
  const [requesting, setRequesting] = useState(false);
  const canRequest = appCan(
    access,
    PkiApplicationResourceActions.Create,
    PkiApplicationResourceSub.Certificates
  );
  const go = useGo();
  const adapter = useV4Adapter("pkiApplications");
  const cancel = adapter.useCancelCertificateRequest();
  const trigger = adapter.useTriggerRequestValidation();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize("pkiApplicationRequestsTable", 20);
  const [busyId, setBusyId] = useState<string>();
  const { data: profiles = [] } = adapter.useApplicationProfiles(application.id);
  const valuesOf = (field: string) =>
    filters.find((filter) => filter.field === field)?.values ?? [];
  const status = valuesOf("status")[0] as StatusFilter | undefined;
  const profileIds = valuesOf("profileId");
  const metadata = valuesOf("metadata")[0];
  const metadataFilter = metadata ? filterValueToMetadata(metadata) : [];
  const {
    data,
    isPending,
    error: loadError
  } = adapter.useCertificateRequests({
    applicationId: application.id,
    offset: (page - 1) * pageSize,
    limit: pageSize,
    sortBy: "createdAt",
    sortOrder: "desc",
    search: query.trim() || undefined,
    status,
    profileIds: profileIds.length ? profileIds : undefined,
    metadataFilter: metadataFilter.length ? metadataFilter : undefined
  });
  const rows = data?.certificateRequests ?? [];
  const totalCount = data?.totalCount ?? 0;
  const filtered = Boolean(query.trim()) || filters.some((filter) => filter.values.length > 0);

  const runValidation = async (request: TCertificateRequestListItem) => {
    setBusyId(request.id);
    try {
      const result = await trigger.mutateAsync({ requestId: request.id });
      const suffix = result.orderStatus ? ` (${result.orderStatus})` : "";
      if (result.status === CertificateRequestStatus.ISSUED)
        toast({ tone: "ok", title: "证书已签发" });
      else if (result.status === CertificateRequestStatus.FAILED)
        toast({ tone: "bad", title: `验证失败${suffix}` });
      else toast({ tone: "neutral", title: `仍在等待验证${suffix}` });
    } catch (error) {
      failed("Failed to trigger validation", error);
    } finally {
      setBusyId(undefined);
    }
  };

  const cancelRequest = async (request: TCertificateRequestListItem) => {
    setBusyId(request.id);
    try {
      const result = await cancel.mutateAsync({ requestId: request.id });
      toast(
        result.cancelled
          ? { tone: "ok", title: "证书请求已取消" }
          : {
              tone: "neutral",
              title: "请求已完成，因此无法取消"
            }
      );
    } catch (error) {
      failed("Failed to cancel certificate request", error);
    } finally {
      setBusyId(undefined);
    }
  };

  const columns: DataTableColumn<TCertificateRequestListItem>[] = [
    {
      id: "name",
      header: "SAN / CN",
      primary: true,
      grow: true,
      text: requestName,
      render: requestName
    },
    {
      id: "serial",
      header: "序列号",
      width: 144,
      mono: true,
      text: (request) => request.certificate?.serialNumber ?? "",
      render: (request) => shortSerial(request.certificate?.serialNumber) ?? "None"
    },
    {
      id: "status",
      header: "状态",
      width: 176,
      render: (request) => (
        <RequestStatus request={request} orgId={orgId} applicationName={application.name} />
      )
    },
    {
      id: "profile",
      header: "配置",
      width: 144,
      mono: true,
      text: (request) => request.profileName ?? "",
      render: (request) => request.profileName ?? "None"
    },
    {
      id: "created",
      header: "已请求",
      width: 128,
      render: (request) => (
        <Tooltip content={formatDateTime(request.createdAt)}>
          <time dateTime={request.createdAt}>{formatDate(request.createdAt)}</time>
        </Tooltip>
      )
    }
  ];

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="请求筛选条件"
        editor="batched"
        fields={[
          statusField,
          {
            key: "profileId",
            label: "配置",
            type: "multi-select",
            options: profiles.map((profile) => ({
              value: profile.profileId,
              label: profile.profileSlug
            }))
          },
          metadataField
        ]}
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        search={
          <Input
            icon="search"
            aria-label="搜索证书申请"
            placeholder="按 SAN 或 CN 搜索"
            slashShortcut
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        }
        actions={
          <Button
            variant="primary"
            icon="plus"
            disabledReason={canRequest ? undefined : RESTRICTED}
            onClick={() => setRequesting(true)}
          >
            申请证书
          </Button>
        }
      />
      {requesting && (
        <RequestCertificateSheet
          applicationId={application.id}
          applicationName={application.name}
          onClose={() => setRequesting(false)}
        />
      )}
      <DataTable
        label={`${application.name} 中的证书请求`}
        rows={rows}
        loading={isPending}
        columns={columns}
        getRowId={(request) => request.id}
        rowLabel={requestName}
        rowActions={{
          menuDisabledReason: (request) =>
            (request.status === CertificateRequestStatus.ISSUED && request.certificateId) ||
            request.status === CertificateRequestStatus.PENDING ||
            request.status === CertificateRequestStatus.PENDING_VALIDATION
              ? undefined
              : "No actions for this request",
          renderMenu: (request) => {
            const cancellable =
              request.status === CertificateRequestStatus.PENDING ||
              request.status === CertificateRequestStatus.PENDING_VALIDATION;
            const busy = busyId === request.id;
            return (
              <>
                {request.status === CertificateRequestStatus.ISSUED && request.certificateId && (
                  <DropdownMenuItem
                    onSelect={() =>
                      go(
                        certificateHref(orgId, request.certificateId ?? "", {
                          applicationName: application.name
                        })
                      )
                    }
                  >
                    <Icon name="eye" />
                    查看证书
                  </DropdownMenuItem>
                )}
                {request.status === CertificateRequestStatus.PENDING_VALIDATION && (
                  <DropdownMenuItem
                    disabledReason={busy ? "Wait for the current action to finish" : undefined}
                    onSelect={() => runValidation(request)}
                  >
                    <Icon name="sync" />
                    触发验证
                  </DropdownMenuItem>
                )}
                {cancellable && (
                  <DropdownMenuItem
                    variant="destructive"
                    disabledReason={busy ? "Wait for the current action to finish" : undefined}
                    onSelect={() => cancelRequest(request)}
                  >
                    <Icon name="x" />
                    取消请求
                  </DropdownMenuItem>
                )}
              </>
            );
          }
        }}
        empty={
          (Boolean(loadError) && (
            <EmptyState
              ghost={false}
              size="sm"
              icon="alert"
              title="无法加载证书请求"
            />
          )) ||
          (filtered ? (
            <NoResultsState
              filters={filters.some((filter) => filter.values.length > 0)}
              onClear={() => {
                setQuery("");
                setFilters([]);
                setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="inbox" title="暂无证书请求" />
          ))
        }
        persistentStatus={totalCount ? plural(totalCount, "request", "requests") : undefined}
        pagination={
          showPagination(totalCount) ? (
            <Pagination
              label="证书请求页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={totalCount}
              pageSize={pageSize}
              pageSizeOptions={[20, 50, 100]}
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

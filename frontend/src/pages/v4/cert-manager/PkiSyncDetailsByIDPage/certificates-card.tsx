import { useMemo, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Inline } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Meta, StatusText } from "@infisical/cipher/ui/text";
import { TooltipText } from "@infisical/cipher/ui/tooltip";

import { getPkiSyncCertificateCap } from "@app/components/pki-syncs/forms/pki-sync-filter-fns";
import { getCertificateDisplayName } from "@app/helpers/pkiSyncs";
import { CertificateSyncStatus, PkiSync } from "@app/hooks/api/pkiSyncs/enums";
import type { TPkiSync, TPkiSyncCertificate } from "@app/hooks/api/pkiSyncs/types";

import { CopyButton, Dash } from "../../access/org/detail-parts";
import { formatDate } from "../../access/roles";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import {
  buildPkiSyncFilterSummary,
  filterSummaryItems
} from "../components/pki-syncs/certificates/filter-badges";
import { usePkiSyncOption, usePkiSyncPermissions } from "../components/pki-syncs/shared";

const PAGE_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

type SyncStatusView = {
  tone: "ok" | "bad" | "neutral";
  icon: "check-c" | "alert" | "sync" | "clock" | "info";
  label: string;
};

const syncStatusView = (status?: CertificateSyncStatus | null): SyncStatusView => {
  if (status === CertificateSyncStatus.Succeeded)
    return { tone: "ok", icon: "check-c", label: "已同步" };
  if (status === CertificateSyncStatus.Failed)
    return { tone: "bad", icon: "alert", label: "失败" };
  if (status === CertificateSyncStatus.Running)
    return { tone: "neutral", icon: "sync", label: "同步中" };
  if (status === CertificateSyncStatus.Pending)
    return { tone: "neutral", icon: "clock", label: "未同步" };
  return { tone: "neutral", icon: "info", label: "未知" };
};

const isExpired = (cert: TPkiSyncCertificate) =>
  cert.certificateNotAfter ? new Date(cert.certificateNotAfter) < new Date() : false;

const isRevoked = (cert: TPkiSyncCertificate) => cert.certificateStatus === "revoked";

const daysUntilRenewal = (cert: TPkiSyncCertificate) => {
  if (
    !cert.certificateRenewBeforeDays ||
    cert.certificateRenewBeforeDays <= 0 ||
    cert.certificateRenewalError ||
    !cert.certificateNotAfter
  )
    return null;
  const renewalAt =
    new Date(cert.certificateNotAfter).getTime() - cert.certificateRenewBeforeDays * DAY_MS;
  return Math.max(0, Math.ceil((renewalAt - Date.now()) / DAY_MS));
};

const displayNameOf = (cert: TPkiSyncCertificate) => {
  const { originalDisplayName } = getCertificateDisplayName({
    altNames: cert.certificateAltNames,
    commonName: cert.certificateCommonName
  });
  return originalDisplayName === "-" ? "Unknown" : originalDisplayName;
};

const isDefault = (cert: TPkiSyncCertificate) => cert.syncMetadata?.isDefault === true;

const columns = (supportsDefault: boolean): DataTableColumn<TPkiSyncCertificate>[] => [
  {
    id: "name",
    header: "SAN / CN",
    primary: true,
    grow: true,
    minWidth: 200,
    text: displayNameOf,
    secondary: (cert) =>
      cert.certificateSerialNumber ? (
        <MiddleTruncate mono keepEnd={4} text={cert.certificateSerialNumber} />
      ) : undefined,
    render: (cert) => (
      <Inline gap={8} align="center" wrap={false}>
        <MiddleTruncate text={displayNameOf(cert)} />
        {supportsDefault && isDefault(cert) && <Badge tone="soft">默认</Badge>}
      </Inline>
    )
  },
  {
    id: "certificateStatus",
    header: "证书状态",
    width: 120,
    render: (cert) => {
      if (isRevoked(cert))
        return (
          <Badge tone="bad" dot>
            已撤销
          </Badge>
        );
      if (isExpired(cert))
        return (
          <Badge tone="bad" dot>
            已过期
          </Badge>
        );
      return (
        <Badge tone="ok" dot>
          启用
        </Badge>
      );
    }
  },
  {
    id: "externalId",
    header: "外部 ID",
    width: 168,
    render: (cert) =>
      cert.externalIdentifier ? (
        <Inline gap={4} align="center" wrap={false}>
          <MiddleTruncate mono text={cert.externalIdentifier} />
          <CopyButton value={cert.externalIdentifier} label="复制外部 ID" />
        </Inline>
      ) : (
        <Dash />
      )
  },
  {
    id: "syncStatus",
    header: "同步状态",
    width: 128,
    render: (cert) => {
      const view = syncStatusView(cert.syncStatus);
      const status = (
        <StatusText
          tone={view.tone}
          size="sm"
          icon={view.icon}
          loading={cert.syncStatus === CertificateSyncStatus.Running || undefined}
        >
          {view.label}
        </StatusText>
      );
      if (cert.syncStatus === CertificateSyncStatus.Failed && cert.lastSyncMessage)
        return (
          <TooltipText asChild content={cert.lastSyncMessage}>
            {status}
          </TooltipText>
        );
      return status;
    }
  },
  {
    id: "expires",
    header: "到期",
    width: 136,
    render: (cert) => {
      if (!cert.certificateNotAfter) return <Meta>未知</Meta>;
      const date = formatDate(cert.certificateNotAfter);
      const renewal = daysUntilRenewal(cert);
      if (isExpired(cert))
        return (
          <StatusText tone="bad" size="sm" icon="alert-c">
            {date}
          </StatusText>
        );
      if (renewal === null) return date;
      return (
        <TooltipText asChild content={`${renewal} 天后自动续期`}>
          <StatusText size="sm" icon="history">
            {date}
          </StatusText>
        </TooltipText>
      );
    }
  }
];

const useCertificatesEditBlock = (pkiSync: TPkiSync) => {
  const { canEdit } = usePkiSyncPermissions(pkiSync);
  if (!canEdit) return "You don't have permission to edit this sync";
  if (!pkiSync.applicationId) return "This sync is not attached to an application";
  return undefined;
};

export const PkiSyncCertificatesCard = ({
  pkiSync,
  onEditCertificates
}: {
  pkiSync: TPkiSync;
  onEditCertificates: () => void;
}) => {
  const [page, setPage] = useState(1);
  const adapter = useV4Adapter("pkiSyncs");
  const { data, isPending, error } = adapter.useSyncCertificates(pkiSync.id, {
    offset: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE
  });
  const setDefault = adapter.useSetDefaultCertificate();
  const clearDefault = adapter.useClearDefaultCertificate();
  const certificates = data?.certificates ?? [];
  const totalCount = data?.totalCount ?? 0;

  const supportsDefaultCertificate = pkiSync.destination === PkiSync.AwsElasticLoadBalancer;

  const editBlock = useCertificatesEditBlock(pkiSync);
  const { data: profileData } = useV4Adapter("certificates").useCertificateProfiles({
    limit: 100,
    offset: 0,
    applicationId: pkiSync.applicationId ?? undefined
  });
  const { data: orderNameById } = adapter.useCertificateOrders({
    pkiSyncId: pkiSync.id,
    certificateOrderIds: pkiSync.filters?.certificateOrderIds ?? []
  });
  const { syncOption } = usePkiSyncOption(pkiSync.destination);
  const acceptsOnlyCertificateOrders =
    getPkiSyncCertificateCap({
      destinationMaxCertificates: syncOption?.maxCertificates,
      syncOptions: pkiSync.syncOptions as Record<string, unknown> | undefined,
      destinationConfig: pkiSync.destinationConfig as Record<string, unknown> | undefined
    }) !== undefined;
  const filterFields = useMemo(
    () =>
      buildPkiSyncFilterSummary({
        filters: pkiSync.filters,
        profileNameById: new Map(
          (profileData?.certificateProfiles ?? []).map(({ id, slug }) => [id, slug])
        ),
        orderNameById: orderNameById ?? new Map<string, string>(),
        visibleKinds: acceptsOnlyCertificateOrders ? ["certificateOrderIds"] : undefined
      }),
    [pkiSync.filters, profileData, orderNameById, acceptsOnlyCertificateOrders]
  );

  const makeDefault = async (cert: TPkiSyncCertificate) => {
    try {
      await setDefault.mutateAsync({
        pkiSyncId: pkiSync.id,
        certificateId: cert.certificateId,
        destination: pkiSync.destination
      });
      saved("Certificate set as default");
    } catch (err) {
      failed("Failed to set certificate as default", err);
    }
  };

  const unsetDefault = async () => {
    try {
      await clearDefault.mutateAsync({ pkiSyncId: pkiSync.id, destination: pkiSync.destination });
      saved("Default certificate cleared");
    } catch (err) {
      failed("Failed to clear default certificate", err);
    }
  };

  const isDefaultPending = setDefault.isPending || clearDefault.isPending;

  return (
    <Card
      variant="framed"
      title="证书"
      action={
        <Button variant="ghost" size="sm" disabledReason={editBlock} onClick={onEditCertificates}>
          编辑
        </Button>
      }
    >
      {filterFields && (
        <DataList variant="props" density="compact" items={filterSummaryItems(filterFields)} />
      )}
      <DataTable
        label="已同步证书"
        rows={certificates}
        columns={columns(supportsDefaultCertificate)}
        loading={isPending && !error}
        loadingRows={3}
        getRowId={(cert) => cert.id}
        rowLabel={displayNameOf}
        rowActions={
          supportsDefaultCertificate
            ? {
                menuLabel: "Certificate actions",
                menuDisabledReason: () =>
                  editBlock ?? (isDefaultPending ? "Updating the default certificate" : undefined),
                renderMenu: (cert) =>
                  isDefault(cert) ? (
                    <DropdownMenuItem onSelect={() => unsetDefault()}>
                      取消默认设置
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => makeDefault(cert)}>
                      设为默认
                    </DropdownMenuItem>
                  )
              }
            : undefined
        }
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="cert"
            title={error ? "无法加载证书" : "此同步中没有证书"}
          />
        }
        pagination={
          totalCount > PAGE_SIZE ? (
            <Pagination
              label="证书页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={totalCount}
              pageSize={PAGE_SIZE}
            />
          ) : undefined
        }
      />
    </Card>
  );
};

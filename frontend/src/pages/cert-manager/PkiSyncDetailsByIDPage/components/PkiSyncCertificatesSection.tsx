import { useMemo, useState } from "react";
import {
  CheckCircle2Icon,
  CircleHelpIcon,
  ClockIcon,
  EllipsisIcon,
  HistoryIcon,
  PencilIcon,
  RotateCwIcon,
  ScrollTextIcon,
  TriangleAlertIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { getPkiSyncCertificateCap } from "@app/components/pki-syncs/forms/pki-sync-filter-fns";
import { buildPkiSyncFilterSummary } from "@app/components/pki-syncs/PkiSyncFilterBadges";
import { getCertificateDisplayName } from "@app/components/utilities/certificateDisplayUtils";
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CopyButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyMedia,
  EmptyTitle,
  IconButton,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  useClearDefaultCertificate,
  useListPkiSyncCertificates,
  usePkiSyncCertificateOrders,
  useSetCertificateAsDefault
} from "@app/hooks/api";
import { useListCertificateProfiles } from "@app/hooks/api/certificateProfiles";
import {
  CertificateSyncStatus,
  PkiSync,
  TPkiSync,
  usePkiSyncOption,
  usePkiSyncPermissions
} from "@app/hooks/api/pkiSyncs";

type Props = {
  onEditCertificates: () => void;
  pkiSync: TPkiSync;
};

const getSyncStatusVariant = (status?: CertificateSyncStatus | null) => {
  if (status === CertificateSyncStatus.Succeeded) return "success";
  if (status === CertificateSyncStatus.Failed) return "danger";
  if (status === CertificateSyncStatus.Running) return "neutral";
  return "info";
};

const getSyncStatusIcon = (status?: CertificateSyncStatus | null) => {
  if (status === CertificateSyncStatus.Succeeded) return <CheckCircle2Icon />;
  if (status === CertificateSyncStatus.Failed) return <TriangleAlertIcon />;
  if (status === CertificateSyncStatus.Running) return <RotateCwIcon />;
  if (status === CertificateSyncStatus.Pending) return <ClockIcon />;
  return <CircleHelpIcon />;
};

const getSyncStatusText = (status?: CertificateSyncStatus | null) => {
  if (status === CertificateSyncStatus.Succeeded) return "Synced";
  if (status === CertificateSyncStatus.Failed) return "Failed";
  if (status === CertificateSyncStatus.Running) return "Syncing";
  if (status === CertificateSyncStatus.Pending) return "Not Synced";
  return "Unknown";
};

const getCertificateStatusVariant = (isExpired: boolean, isRevoked: boolean) =>
  isRevoked || isExpired ? "danger" : "success";

const getCertificateStatusText = (isExpired: boolean, isRevoked: boolean) => {
  if (isRevoked) return "Revoked";
  if (isExpired) return "Expired";
  return "Active";
};

const truncateSerialNumber = (serial?: string | null) => {
  if (!serial || serial === "Unknown") return "Unknown";
  if (serial.length <= 8) return serial;
  return `${serial.substring(0, 4)}...${serial.substring(serial.length - 4)}`;
};

export const PkiSyncCertificatesSection = ({ pkiSync, onEditCertificates }: Props) => {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const { data, refetch: refetchSyncCertificates } = useListPkiSyncCertificates(pkiSync.id, {
    offset: (currentPage - 1) * pageSize,
    limit: pageSize
  });
  const syncCertificates = data?.certificates || [];
  const totalCount = data?.totalCount || 0;
  const setCertificateAsDefault = useSetCertificateAsDefault();
  const clearDefaultCertificate = useClearDefaultCertificate();

  const supportsDefaultCertificate = pkiSync.destination === PkiSync.AwsElasticLoadBalancer;

  const { canEdit: hasEditPermission } = usePkiSyncPermissions(pkiSync);
  const canEdit = hasEditPermission && Boolean(pkiSync.applicationId);

  const { data: profileData } = useListCertificateProfiles({
    limit: 100,
    offset: 0,
    applicationId: pkiSync.applicationId ?? undefined
  });

  const { data: orderNameById } = usePkiSyncCertificateOrders({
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

  const handleSetAsDefault = async (certificateId: string) => {
    try {
      await setCertificateAsDefault.mutateAsync({
        pkiSyncId: pkiSync.id,
        certificateId,
        destination: pkiSync.destination
      });

      await refetchSyncCertificates();

      createNotification({
        text: "证书已设为默认。",
        type: "success"
      });
    } catch {
      createNotification({
        text: "将证书设为默认失败",
        type: "error"
      });
    }
  };

  const handleClearDefault = async () => {
    try {
      await clearDefaultCertificate.mutateAsync({
        pkiSyncId: pkiSync.id,
        destination: pkiSync.destination
      });

      await refetchSyncCertificates();

      createNotification({
        text: "已清除默认证书。",
        type: "success"
      });
    } catch {
      createNotification({
        text: "清除默认证书失败",
        type: "error"
      });
    }
  };

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>证书</CardTitle>
        <CardAction>
          <IconButton
            variant="ghost"
            size="xs"
            aria-label="管理证书和筛选器"
            isDisabled={!canEdit}
            onClick={onEditCertificates}
          >
            <PencilIcon />
          </IconButton>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">筛选条件</p>
        {filterFields ? (
          <div
            className="mb-4 grid gap-x-8"
            style={{ gridTemplateColumns: `repeat(${filterFields.length}, minmax(0, 1fr))` }}
          >
            {filterFields.map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <p className="mb-1 text-xs font-medium text-muted">{label}</p>
                {value}
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-sm text-muted">
            {pkiSync.applicationId
              ? "未设置筛选条件。编辑此同步以选择证书。"
              : "此同步未关联到应用，因此无法更改其证书。"}
          </p>
        )}
        {syncCertificates.length === 0 ? (
          <Empty className="border py-8">
            <EmptyMedia variant="icon">
              <ScrollTextIcon />
            </EmptyMedia>
            <EmptyTitle>此证书同步中不包含任何证书</EmptyTitle>
          </Empty>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-full">SAN / CN</TableHead>
                  <TableHead>证书状态</TableHead>
                  <TableHead>序列号</TableHead>
                  <TableHead>外部 ID</TableHead>
                  <TableHead>同步状态</TableHead>
                  <TableHead>到期时间</TableHead>
                  {supportsDefaultCertificate && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {syncCertificates.map((syncCert) => {
                  const isExpired = syncCert.certificateNotAfter
                    ? new Date(syncCert.certificateNotAfter) < new Date()
                    : false;
                  const isRevoked = syncCert.certificateStatus === "revoked";

                  const hasAutoRenewal = Boolean(
                    syncCert.certificateRenewBeforeDays &&
                    syncCert.certificateRenewBeforeDays > 0 &&
                    !syncCert.certificateRenewalError &&
                    syncCert.certificateNotAfter
                  );

                  const daysUntilRenewal =
                    hasAutoRenewal && syncCert.certificateNotAfter
                      ? (() => {
                          const expiryDate = new Date(syncCert.certificateNotAfter);
                          const renewalDate = new Date(
                            expiryDate.getTime() -
                              syncCert.certificateRenewBeforeDays! * 24 * 60 * 60 * 1000
                          );
                          const now = new Date();
                          const diffInMs = renewalDate.getTime() - now.getTime();
                          return Math.max(0, Math.ceil(diffInMs / (24 * 60 * 60 * 1000)));
                        })()
                      : null;

                  const { originalDisplayName } = getCertificateDisplayName(
                    {
                      altNames: syncCert.certificateAltNames,
                      commonName: syncCert.certificateCommonName
                    },
                    undefined,
                    "Unknown"
                  );

                  const isDefaultCertificate = syncCert.syncMetadata?.isDefault === true;

                  return (
                    <TableRow key={syncCert.id}>
                      <TableCell isTruncatable>
                        <div className="flex items-center gap-2">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate">{originalDisplayName}</span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-lg break-words">
                              {originalDisplayName}
                            </TooltipContent>
                          </Tooltip>
                          {supportsDefaultCertificate && isDefaultCertificate && (
                            <Badge variant="neutral">默认</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getCertificateStatusVariant(isExpired, isRevoked)}>
                          {getCertificateStatusText(isExpired, isRevoked)}
                        </Badge>
                      </TableCell>
                      <TableCell isTruncatable>
                        <div
                          className="truncate"
                          title={syncCert.certificateSerialNumber || "未知"}
                        >
                          {truncateSerialNumber(syncCert.certificateSerialNumber)}
                        </div>
                      </TableCell>
                      <TableCell isTruncatable>
                        {syncCert.externalIdentifier ? (
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="truncate">{syncCert.externalIdentifier}</span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-none whitespace-nowrap">
                                {syncCert.externalIdentifier}
                              </TooltipContent>
                            </Tooltip>
                            <CopyButton
                              value={syncCert.externalIdentifier}
                              ariaLabel="Copy external identifier"
                            />
                          </div>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {syncCert.lastSyncMessage &&
                        syncCert.syncStatus === CertificateSyncStatus.Failed ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-block">
                                <Badge variant="danger">
                                  <TriangleAlertIcon />
                                  失败
                                </Badge>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>{syncCert.lastSyncMessage}</TooltipContent>
                          </Tooltip>
                        ) : (
                          <Badge variant={getSyncStatusVariant(syncCert.syncStatus)}>
                            {getSyncStatusIcon(syncCert.syncStatus)}
                            {getSyncStatusText(syncCert.syncStatus)}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className={isExpired ? "text-danger" : undefined}>
                            {syncCert.certificateNotAfter
                              ? new Date(syncCert.certificateNotAfter).toLocaleDateString()
                              : "未知"}
                          </span>
                          {hasAutoRenewal && daysUntilRenewal !== null && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-block text-accent">
                                  <HistoryIcon className="size-3.5" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>距自动续期还有 {daysUntilRenewal}d</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      {supportsDefaultCertificate && (
                        <TableCell>
                          <div className="flex items-center justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <IconButton
                                  size="xs"
                                  variant="ghost"
                                  aria-label="证书操作"
                                  isDisabled={!canEdit}
                                >
                                  <EllipsisIcon />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isDefaultCertificate ? (
                                  <DropdownMenuItem onClick={handleClearDefault}>
                                    取消默认设置
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() => handleSetAsDefault(syncCert.certificateId)}
                                  >
                                    设为默认
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {totalCount > pageSize && (
              <Pagination
                className="mt-4"
                count={totalCount}
                page={currentPage}
                perPage={pageSize}
                onChangePage={(page: number) => setCurrentPage(page)}
                onChangePerPage={() => {}}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

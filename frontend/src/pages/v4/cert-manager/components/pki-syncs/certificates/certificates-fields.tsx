import { useMemo, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, InlineGrow, Stack } from "@infisical/cipher/ui/layout";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { Heading, SmallText, StatusText } from "@infisical/cipher/ui/text";

import {
  buildOrderNameMap,
  hasAnyFilter,
  hasUnfinishedFilter,
  isCertificateOrderTheOnlyFilter
} from "@app/components/pki-syncs/forms/pki-sync-filter-fns";
import type { PkiSync } from "@app/hooks/api/pkiSyncs/enums";
import type { TPkiSyncFilters } from "@app/hooks/api/pkiSyncs/types";

import { useV4Adapter } from "../../../../data/adapters";
import { useDraftValue, usePkiSyncDraft } from "../fields";
import { usePkiSyncScope } from "../shared";
import { PkiSyncCertificateAddMenu } from "./add-menu";
import { CertificateManagementDialog } from "./certificate-management-dialog";
import { PkiSyncFilterFields } from "./filter-fields";
import { MATCHED_PAGE_SIZE, PkiSyncMatchedCertificatesTable } from "./matched-certificates-table";
import { useFormCertificateCap } from "./use-certificate-cap";

const capNote = (cap: number) =>
  `This destination holds up to ${cap} certificates, so it only accepts a certificate order filter.`;

export const PkiSyncCertificatesFields = ({
  applicationId,
  pkiSyncId
}: {
  applicationId?: string;
  pkiSyncId?: string;
}) => {
  const { setValue } = usePkiSyncDraft();
  const { projectId } = usePkiSyncScope();
  const adapter = useV4Adapter("pkiSyncs");
  const filters = useDraftValue<TPkiSyncFilters | null | undefined>("filters");
  const destination = useDraftValue<PkiSync>("destination");
  const filtersKey = JSON.stringify(filters ?? null);
  const certificateCap = useFormCertificateCap();

  const growableFilterKinds = [
    filters?.profileIds === undefined ? null : "certificate profile",
    filters?.metadata === undefined ? null : "metadata"
  ].filter((kind): kind is string => Boolean(kind));

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [previewFilters, setPreviewFilters] = useState<TPkiSyncFilters | null>(filters ?? null);
  const [page, setPage] = useState(1);
  const [pickedOrderNames, setPickedOrderNames] = useState<[string, string][]>([]);

  const isStale = filtersKey !== JSON.stringify(previewFilters ?? null);
  const isUnfinished = hasUnfinishedFilter(filters);
  const previewEnabled = Boolean(applicationId) && hasAnyFilter(previewFilters);

  const preview = adapter.usePreviewCertificates({
    projectId,
    applicationId,
    pkiSyncId,
    filters: previewFilters,
    offset: (page - 1) * MATCHED_PAGE_SIZE,
    limit: MATCHED_PAGE_SIZE,
    enabled: previewEnabled
  });
  const isPreviewing = preview.isFetching;

  const reloadPreview = () => {
    setPage(1);
    if (isStale) setPreviewFilters(filters ?? null);
    else preview.refetch().catch(() => {});
  };

  const { data: resolvedOrderNames } = adapter.useCertificateOrders({
    applicationId,
    pkiSyncId,
    certificateOrderIds: filters?.certificateOrderIds ?? []
  });

  const orderNameById = useMemo(
    () =>
      new Map([
        ...(resolvedOrderNames ?? new Map<string, string>()),
        ...buildOrderNameMap(preview.data?.certificates),
        ...pickedOrderNames
      ]),
    [resolvedOrderNames, preview.data, pickedOrderNames]
  );

  const matchedCount = preview.data?.totalCount ?? 0;

  const setOrderIds = (certificateOrderIds: string[]) => {
    if (certificateOrderIds.length === 0) {
      const remaining = { ...(filters ?? {}) };
      delete remaining.certificateOrderIds;
      setValue("filters", Object.keys(remaining).length ? remaining : null);
      return;
    }
    setValue("filters", { ...(filters ?? {}), certificateOrderIds });
  };

  const openPicker = () => setIsPickerOpen(true);

  const picker = isPickerOpen && (
    <CertificateManagementDialog
      onClose={() => setIsPickerOpen(false)}
      destination={destination}
      applicationId={applicationId}
      maxSelectable={certificateCap}
      selectedOrderIds={filters?.certificateOrderIds ?? []}
      onOrderSelectionChange={(certificateOrderIds, orderNames) => {
        setPickedOrderNames((prev) => [...prev, ...orderNames]);
        setOrderIds(certificateOrderIds);
      }}
      title={
        certificateCap === 1
          ? "选择要同步的证书订单"
          : "选择要同步的证书订单"
      }
      description="选择证书即会选中其证书订单，因此同步操作会跟踪该证书的每次续期。"
      saveLabel="Update selection"
    />
  );

  if (!applicationId)
    return (
      <EmptyState
        size="sm"
        icon="cert"
        title="无法更改证书"
        description="此同步未关联到应用。请在应用内创建同步以按过滤条件选择证书。"
      />
    );

  if (
    certificateCap === 1 &&
    (!hasAnyFilter(filters) || isCertificateOrderTheOnlyFilter(filters))
  ) {
    const selectedOrderId = filters?.certificateOrderIds?.[0];
    return (
      <>
        <Field
          group
          label="证书订单"
          description="此目标仅容纳一个证书订单，并在每次续订时保持同步。"
        >
          <Inline gap={8} align="center" wrap={false}>
            <InlineGrow>
              {selectedOrderId ? (
                <MiddleTruncate
                  mono
                  text={orderNameById.get(selectedOrderId) ?? selectedOrderId}
                  title={selectedOrderId}
                />
              ) : (
                <SmallText muted>未选择证书订单。</SmallText>
              )}
            </InlineGrow>
            {selectedOrderId ? (
              <>
                <Button type="button" variant="outline" onClick={openPicker}>
                  更改
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  icon="trash"
                  iconOnly
                  onClick={() => setValue("filters", null)}
                >
                  移除证书订单
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" onClick={openPicker}>
                选择证书订单
              </Button>
            )}
          </Inline>
        </Field>
        {picker}
      </>
    );
  }

  return (
    <Stack gap={24}>
      <Stack gap={12}>
        <Stack gap={4}>
          <Heading level={3} size="subsection">
            筛选条件
          </Heading>
          <SmallText muted>
            {certificateCap === undefined
              ? "仅当证书匹配以下所有筛选条件时才会同步。"
              : capNote(certificateCap)}
          </SmallText>
        </Stack>
        {certificateCap !== undefined && growableFilterKinds.length > 0 && (
          <Alert
            tone="warn"
            title={
              growableFilterKinds.length === 1
                ? `移除 ${growableFilterKinds[0]} 筛选器`
                : "移除下方筛选条件"
            }
          >
            {capNote(certificateCap)}
          </Alert>
        )}
        {hasAnyFilter(filters) ? (
          <PkiSyncFilterFields
            applicationId={applicationId}
            orderNameById={orderNameById}
            onOpenPicker={openPicker}
          />
        ) : (
          <EmptyState
            size="sm"
            icon="search"
            title="无筛选条件"
            description="添加筛选条件以选择此同步包含的证书。"
          />
        )}
        <Inline>
          <PkiSyncCertificateAddMenu applicationId={applicationId} onOpenPicker={openPicker} />
        </Inline>
      </Stack>

      {hasAnyFilter(filters) && (
        <Stack gap={12}>
          <Inline gap={8} align="center" justify="between">
            <Heading level={3} size="subsection">
              匹配的证书
            </Heading>
            <Inline gap={8} align="center">
              {isStale && (
                <StatusText tone="warn" size="sm" icon="alert">
                  筛选条件已更改
                </StatusText>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="sync"
                loading={isPreviewing}
                disabledReason={
                  isUnfinished
                    ? "A filter is unfinished. Complete it, then reload the preview."
                    : undefined
                }
                onClick={reloadPreview}
              >
                重新加载预览
              </Button>
            </Inline>
          </Inline>
          <PkiSyncMatchedCertificatesTable
            rows={preview.data?.certificates ?? []}
            loading={isPreviewing}
            totalCount={matchedCount}
            page={page}
            onPageChange={setPage}
            emptyTitle="没有匹配的证书"
            emptyDescription="此应用中尚无匹配这些筛选条件的内容。"
            status={
              preview.data
                ? `${matchedCount} certificate${matchedCount === 1 ? " matches" : "s match"} these filters`
                : undefined
            }
          />
        </Stack>
      )}

      {picker}
    </Stack>
  );
};

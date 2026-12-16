import { useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";
import { FilterIcon, RefreshCwIcon, TrashIcon, TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyMedia,
  IconButton,
  Pagination,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  PkiSync,
  usePkiSyncCertificateOrders,
  usePkiSyncOption,
  usePkiSyncPreviewCertificates
} from "@app/hooks/api/pkiSyncs";
import { TPkiSyncFilters } from "@app/hooks/api/pkiSyncs/types";

import { CertificateManagementModal } from "../CertificateManagementModal";
import {
  buildOrderNameMap,
  getPkiSyncCertificateCap,
  hasAnyFilter,
  hasUnfinishedFilter,
  isCertificateOrderTheOnlyFilter
} from "./pki-sync-filter-fns";
import { PkiSyncCertificateAddMenu } from "./PkiSyncCertificateAddMenu";
import { PkiSyncFilterFields } from "./PkiSyncFilterFields";
import {
  PkiSyncMatchedCertificatesTable,
  TMatchedCertificateRow
} from "./PkiSyncMatchedCertificatesTable";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

const MATCHED_PAGE_SIZE = 20;

type Props = {
  applicationId?: string;
  pkiSyncId?: string;
};

export const PkiSyncCertificatesFields = ({ applicationId, pkiSyncId }: Props) => {
  const { watch, setValue } = useFormContext<TPkiSyncForm>();
  const { currentProject } = useProject();

  const filters = watch("filters") as TPkiSyncFilters | null | undefined;
  const filtersKey = JSON.stringify(filters ?? null);

  const { syncOption } = usePkiSyncOption(watch("destination") as PkiSync);
  const certificateCap = getPkiSyncCertificateCap({
    destinationMaxCertificates: syncOption?.maxCertificates,
    syncOptions: watch("syncOptions") as Record<string, unknown> | undefined,
    destinationConfig: watch("destinationConfig") as Record<string, unknown> | undefined
  });

  const growableFilterKinds = [
    filters?.profileIds === undefined ? null : "certificate profile",
    filters?.metadata === undefined ? null : "metadata"
  ].filter((kind): kind is string => Boolean(kind));

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [previewFilters, setPreviewFilters] = useState<TPkiSyncFilters | null>(filters ?? null);
  const [page, setPage] = useState(1);
  const previewKey = JSON.stringify(previewFilters ?? null);

  const isStale = filtersKey !== previewKey;
  const isUnfinished = hasUnfinishedFilter(filters);

  const {
    data: preview,
    refetch: refetchPreview,
    isFetching: isPreviewing
  } = usePkiSyncPreviewCertificates({
    projectId: currentProject?.id || "",
    applicationId,
    pkiSyncId,
    filters: previewFilters,
    offset: (page - 1) * MATCHED_PAGE_SIZE,
    limit: MATCHED_PAGE_SIZE,
    enabled: Boolean(applicationId) && hasAnyFilter(previewFilters)
  });

  const reloadPreview = () => {
    setPage(1);
    if (isStale) setPreviewFilters(filters ?? null);
    else refetchPreview().catch(() => {});
  };

  const [pickedOrderNames, setPickedOrderNames] = useState<[string, string][]>([]);

  const { data: resolvedOrderNames } = usePkiSyncCertificateOrders({
    applicationId,
    pkiSyncId,
    certificateOrderIds: filters?.certificateOrderIds ?? []
  });

  const orderNameById = useMemo(
    () =>
      new Map([
        ...(resolvedOrderNames ?? new Map<string, string>()),
        ...buildOrderNameMap(preview?.certificates),
        ...pickedOrderNames
      ]),
    [resolvedOrderNames, preview, pickedOrderNames]
  );

  const matchedRows: TMatchedCertificateRow[] = preview?.certificates ?? [];
  const matchedCount = preview?.totalCount ?? 0;

  const setOrderIds = (certificateOrderIds: string[]) => {
    if (certificateOrderIds.length === 0) {
      const remaining = { ...(filters ?? {}) };
      delete remaining.certificateOrderIds;
      setValue("filters", Object.keys(remaining).length ? remaining : null, { shouldDirty: true });
      return;
    }

    setValue("filters", { ...(filters ?? {}), certificateOrderIds }, { shouldDirty: true });
  };

  const certificatePicker = (
    <CertificateManagementModal
      isOpen={isPickerOpen}
      onClose={() => setIsPickerOpen(false)}
      destination={watch("destination")}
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
      subtitle="选择证书即会选中其证书订单，因此同步操作会跟踪该证书的每次续期。"
      saveButtonText="Update Selection"
    />
  );

  if (!applicationId) {
    return (
      <Empty className="flex-none border py-8">
        <EmptyMedia variant="icon">
          <FilterIcon />
        </EmptyMedia>
        <EmptyDescription>
          此同步未关联到应用，因此无法更改其证书。请在应用内创建同步以按过滤条件选择证书。
        </EmptyDescription>
      </Empty>
    );
  }

  if (
    certificateCap === 1 &&
    (!hasAnyFilter(filters) || isCertificateOrderTheOnlyFilter(filters))
  ) {
    const selectedOrderId = filters?.certificateOrderIds?.[0];

    return (
      <div className="flex flex-col">
        <p className="text-sm font-medium text-foreground">证书订单</p>
        <p className="mt-0.5 text-xs text-muted">
          此目标仅容纳一个证书订单，并在每次续订时保持同步。
        </p>
        <div className="mt-3 flex items-center gap-3">
          {selectedOrderId ? (
            <>
              <Badge
                variant="outline"
                isTruncatable
                className="h-9 min-w-0 flex-1 pl-3 font-mono text-foreground"
              >
                <span className="truncate">
                  {orderNameById.get(selectedOrderId) ?? selectedOrderId}
                </span>
              </Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9"
                onClick={() => setIsPickerOpen(true)}
              >
                更改
              </Button>
              <IconButton
                type="button"
                size="xs"
                variant="ghost"
                className="hover:text-danger"
                aria-label="移除证书订单"
                onClick={() => setValue("filters", null, { shouldDirty: true })}
              >
                <TrashIcon className="size-4" />
              </IconButton>
            </>
          ) : (
            <>
              <p className="flex-1 text-sm text-muted">未选择证书订单。</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9"
                onClick={() => setIsPickerOpen(true)}
              >
                选择证书订单
              </Button>
            </>
          )}
        </div>
        {certificatePicker}
      </div>
    );
  }

  const reloadButton = (
    <Button
      type="button"
      size="xs"
      variant={isStale ? "warning" : "outline"}
      isDisabled={isPreviewing || isUnfinished}
      onClick={reloadPreview}
    >
      <RefreshCwIcon className="size-3" />
      重新加载预览
      {isStale && <TriangleAlertIcon className="size-3" />}
    </Button>
  );

  return (
    <div className="flex flex-col">
      <div>
        <p className="text-sm font-medium text-foreground">筛选条件</p>
        <p className="mt-0.5 text-xs text-muted">
          {certificateCap === undefined
            ? "仅当证书匹配以下所有筛选条件时才会同步。"
            : `此目标最多支持 ${certificateCap} 个证书，因此仅接受证书订单筛选器。`}
        </p>
      </div>

      {certificateCap !== undefined && growableFilterKinds.length > 0 && (
        <Alert variant="warning" className="mt-3">
          <AlertTitle>
            {growableFilterKinds.length === 1
              ? `移除 ${growableFilterKinds[0]} 筛选器`
              : "移除下方筛选条件"}
          </AlertTitle>
          <AlertDescription>
            {`此目标最多支持 ${certificateCap} 个证书，因此仅接受证书订单筛选器。`}
          </AlertDescription>
        </Alert>
      )}

      {hasAnyFilter(filters) ? (
        <PkiSyncFilterFields
          applicationId={applicationId}
          orderNameById={orderNameById}
          onOpenPicker={() => setIsPickerOpen(true)}
        />
      ) : (
        <Empty className="mt-3 flex-none border py-8">
          <EmptyMedia variant="icon">
            <FilterIcon />
          </EmptyMedia>
          <EmptyDescription>
            添加筛选条件以选择此同步包含的证书。
          </EmptyDescription>
        </Empty>
      )}

      <div className="mt-3">
        <PkiSyncCertificateAddMenu
          applicationId={applicationId}
          onOpenPicker={() => setIsPickerOpen(true)}
        />
      </div>

      {hasAnyFilter(filters) && (
        <>
          <div className="mt-8 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">匹配的证书</p>
              <p className="mt-0.5 text-xs text-muted">
                {preview
                  ? `${matchedCount} 个证书${matchedCount === 1 ? " matches" : "s match"}符合这些筛选条件。`
                  : "正在加载与这些筛选条件匹配的证书。"}
              </p>
            </div>
            {isStale ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>{reloadButton}</span>
                </TooltipTrigger>
                <TooltipContent>
                  {isUnfinished
                    ? "存在未完成的筛选条件。请补充完整后重新加载预览。"
                    : "筛选条件已更改。请重新加载预览以查看当前匹配结果。"}
                </TooltipContent>
              </Tooltip>
            ) : (
              reloadButton
            )}
          </div>

          <div className="mt-3">
            <PkiSyncMatchedCertificatesTable
              rows={matchedRows}
              isLoading={isPreviewing}
              emptyTitle="没有匹配的证书"
              emptyDescription="此应用中尚无匹配这些筛选条件的内容。"
            />
            {matchedCount > MATCHED_PAGE_SIZE && (
              <Pagination
                className="mt-2"
                count={matchedCount}
                page={page}
                perPage={MATCHED_PAGE_SIZE}
                onChangePage={setPage}
                onChangePerPage={() => {}}
                perPageList={[MATCHED_PAGE_SIZE]}
              />
            )}
          </div>
        </>
      )}

      {certificatePicker}
    </div>
  );
};

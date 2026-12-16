import { ReactNode, useState } from "react";
import { ChevronRightIcon, ExternalLink, InfoIcon, RefreshCw } from "lucide-react";

import {
  getSelfHostedLicenseState,
  SELF_HOSTED_CONTACT_SALES_URL,
  SELF_HOSTED_LICENSE_COPY,
  SELF_HOSTED_LICENSE_DOCS_URL
} from "@app/components/license/self-hosted-license";
import {
  AgentVaultUpgradeIntent,
  CertificateManagementUpgradeIntent,
  PamUpgradeIntent,
  SecretsManagementUpgradeIntent,
  UpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Card,
  IconButton,
  Separator,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { useOrganization, useSubscription } from "@app/context";
import {
  BillingBreakdownScopeKind,
  BillingCatalogProduct,
  BillingOverview,
  useRefreshBillingEntitlements
} from "@app/hooks/api";

import {
  byDisplayOrder,
  cadenceLabel,
  fmtMoney,
  fmtMoneyCents,
  nextChargeProductLabel
} from "../billing-format";
import { DetailsSheet, InvoicesSheet, PaymentSheet } from "./BillingSheets";
import { InactiveProductCard } from "./InactiveProductCard";
import { OrganizationFeatures } from "./OrganizationFeatures";
import { CardEmpty } from "./shared";
import { SubscriptionsTable } from "./SubscriptionsTable";

const PRODUCT_UPGRADE_INTENTS: Record<string, UpgradeIntent> = {
  [AgentVaultUpgradeIntent.productKey]: AgentVaultUpgradeIntent,
  [CertificateManagementUpgradeIntent.productKey]: CertificateManagementUpgradeIntent,
  [PamUpgradeIntent.productKey]: PamUpgradeIntent,
  [SecretsManagementUpgradeIntent.productKey]: SecretsManagementUpgradeIntent
};

const SectionHeading = ({ title }: { title: string }) => (
  <div className="mt-4 flex items-center gap-3">
    <h2 className="shrink-0 text-sm">{title}</h2>
    <Separator className="flex-1" />
  </div>
);

type TabbedOverviewProps = {
  overview: BillingOverview;
  catalog: BillingCatalogProduct[];
  readOnly: boolean;
  canManageBilling: boolean;
  orgFilter?: ReactNode;
  breakdownOrgId: string;
  breakdownScope: BillingBreakdownScopeKind;
  onManage: (productId: string) => void;
  onRemove: (productId: string) => void;
  onUpdatePayment: () => void;
  onEditDetails: () => void;
  onContact: (prod: BillingCatalogProduct) => void;
};

const ACCOUNT_STATUS = {
  "past-due": { label: "已逾期", variant: "warning" },
  suspended: { label: "已暂停", variant: "danger" }
} as const;

const SKELETON_PRODUCTS = ["product-a", "product-b", "product-c", "product-d"];

export const TabbedOverviewSkeleton = ({ orgFilter }: { orgFilter?: ReactNode }) => (
  <div className="flex flex-col gap-6">
    {orgFilter && <div className="flex justify-end">{orgFilter}</div>}
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-4 w-28" />
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SKELETON_PRODUCTS.map((key) => (
          <Card key={key}>
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-md" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-20 w-full rounded-md" />
          </Card>
        ))}
      </div>
    </div>
  </div>
);

const SUMMARY_BLOCK_CLASS =
  "flex min-w-36 flex-col gap-1 rounded-md bg-container px-3 py-2.5 text-left outline-0";
const SUMMARY_BLOCK_ACTION_CLASS =
  "cursor-pointer transition-colors hover:bg-container-hover focus-visible:ring-2 focus-visible:ring-ring";

const SummaryBlockBody = ({
  label,
  icon,
  children
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
}) => (
  <>
    <span className="text-xs text-accent">{label}</span>
    <span className="flex min-w-0 items-center justify-between gap-2 text-sm">
      <span className="flex min-w-0 items-baseline gap-1.5 truncate">{children}</span>
      {icon}
    </span>
  </>
);

const SummaryBlock = ({
  label,
  onClick,
  href,
  children
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) => {
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(SUMMARY_BLOCK_CLASS, SUMMARY_BLOCK_ACTION_CLASS)}
      >
        <SummaryBlockBody
          label={label}
          icon={<ExternalLink className="size-3.5 shrink-0 text-muted" />}
        >
          {children}
        </SummaryBlockBody>
      </a>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={cn(SUMMARY_BLOCK_CLASS, SUMMARY_BLOCK_ACTION_CLASS)}
        onClick={onClick}
      >
        <SummaryBlockBody
          label={label}
          icon={<ChevronRightIcon className="size-3.5 shrink-0 text-muted" />}
        >
          {children}
        </SummaryBlockBody>
      </button>
    );
  }
  return (
    <div className={SUMMARY_BLOCK_CLASS}>
      <SummaryBlockBody label={label}>{children}</SummaryBlockBody>
    </div>
  );
};

export const TabbedOverview = ({
  overview,
  catalog,
  readOnly,
  canManageBilling,
  orgFilter,
  breakdownOrgId,
  breakdownScope,
  onManage,
  onRemove,
  onUpdatePayment,
  onEditDetails,
  onContact
}: TabbedOverviewProps) => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const licenseCopy = SELF_HOSTED_LICENSE_COPY[getSelfHostedLicenseState(subscription)];
  const refreshEntitlements = useRefreshBillingEntitlements();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [openSheet, setOpenSheet] = useState<"payment" | "invoices" | "details" | null>(null);
  const { billing, entitlements } = overview;
  const isManaged = overview.mode === "managed";
  const isSubscribed = overview.subState !== "no-subscription";
  const hasBillingHistory =
    Boolean(overview.payment) || Boolean(overview.billingDetails) || overview.invoices.length > 0;
  const showPayment = overview.isCloud && !isManaged;
  const showInvoices = showPayment && (isSubscribed || overview.invoices.length > 0);
  const showBillingInfo = !isManaged && (isSubscribed || hasBillingHistory);
  const visible = [...catalog]
    .filter((prod) => !prod.deprecated || entitlements[prod.id]?.entitled)
    .sort(byDisplayOrder);
  const isActiveProduct = (productId: string) =>
    Boolean(entitlements[productId]?.entitled) && entitlements[productId]?.status !== "churned";
  const activeProducts = visible.filter((prod) => isActiveProduct(prod.id));
  const inactiveProducts = visible.filter((prod) => !isActiveProduct(prod.id));
  const accountStatus =
    overview.subState in ACCOUNT_STATUS
      ? ACCOUNT_STATUS[overview.subState as keyof typeof ACCOUNT_STATUS]
      : null;
  const { nextCharge } = billing;
  const trials = visible
    .filter((prod) => {
      const ent = entitlements[prod.id];
      return (
        isActiveProduct(prod.id) && ent?.isTrialing && ent.trialEndsAt && !ent.trialPaymentDueAt
      );
    })
    .map((prod) => ({ name: prod.name, endsAt: entitlements[prod.id]?.trialEndsAt ?? "" }))
    .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  let trialNote: string | null = null;
  if (trials.length === 1) {
    trialNote = `${trials[0].name} trial ends ${trials[0].endsAt}`;
  } else if (trials.length > 1) {
    trialNote = `${trials.length} trials · first ends ${trials[0].endsAt}`;
  }
  const isSalesManaged = !isManaged && !overview.selfServe;
  const managedBillingTooltip = (
    <Tooltip>
      <TooltipTrigger asChild>
        <IconButton size="2xs" variant="ghost-muted" aria-label="关于托管账单">
          <InfoIcon />
        </IconButton>
      </TooltipTrigger>
      <TooltipContent className="max-w-80">
        请联系您的 Infisical 客户经理以调整产品、承诺用量或订阅。
      </TooltipContent>
    </Tooltip>
  );

  const handleRefresh = () => {
    refreshEntitlements.mutate(
      { orgId: currentOrg.id },
      {
        onSuccess: () => {
          createNotification({ type: "success", text: "功能权益已刷新。" });
        }
      }
    );
  };

  let summaryLeft: ReactNode;
  if (isManaged) {
    summaryLeft = (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-accent">计费方式</span>
        <span className="flex items-center gap-1">
          <span className="text-lg leading-6 font-medium">{licenseCopy.method}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton size="2xs" variant="ghost-muted" aria-label="关于此许可证">
                <InfoIcon />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent className="max-w-80">{licenseCopy.detail}</TooltipContent>
          </Tooltip>
        </span>
      </div>
    );
  } else if (!isSubscribed && !trialNote) {
    summaryLeft = (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-accent">订阅</span>
        {isSalesManaged ? (
          <span className="flex items-center gap-1">
            <span className="text-lg leading-6 font-medium">托管账单</span>
            {managedBillingTooltip}
          </span>
        ) : (
          <span className="flex items-baseline gap-2">
            <span className="text-lg leading-6 font-medium">无</span>
            <span className="text-xs text-muted">
              {visible.some(
                (prod) =>
                  !entitlements[prod.id]?.entitled || entitlements[prod.id]?.status === "churned"
              )
                ? "激活产品以开始使用"
                : "没有可激活的产品"}
            </span>
          </span>
        )}
      </div>
    );
  } else {
    const chargeDetail = nextCharge
      ? [nextChargeProductLabel(catalog, nextCharge.productKeys), cadenceLabel(nextCharge.cadence)]
          .filter(Boolean)
          .join(" · ")
      : "";
    summaryLeft = (
      <div className="flex flex-wrap items-start gap-x-12 gap-y-3">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-xs text-accent">
            下期账单
            {accountStatus && <Badge variant={accountStatus.variant}>{accountStatus.label}</Badge>}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-lg leading-6 font-medium tabular-nums">
              {nextCharge ? fmtMoney(nextCharge.amount, 2, 2) : "暂无到期项"}
            </span>
            {nextCharge && (nextCharge.estimatedUsage ?? 0) > 0 && (
              <span className="text-sm text-muted tabular-nums">
                + 预估 {fmtMoneyCents(nextCharge.estimatedUsage ?? 0)} 用量
              </span>
            )}
            {nextCharge && (chargeDetail || overview.onDemandAmount > 0) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton size="2xs" variant="ghost-muted" aria-label="下次扣费详情">
                    <InfoIcon />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>
                  <span className="flex flex-col gap-0.5">
                    {chargeDetail && <span>{chargeDetail}</span>}
                    {nextCharge.hasUsage && (
                      <span>
                        {(nextCharge.estimatedUsage ?? 0) > 0
                          ? "使用量根据本周期迄今为止的数据估算，并在周期结束时计费"
                          : "估算包含截至目前的用量"}
                      </span>
                    )}
                    {overview.onDemandAmount > 0 && (
                      <span className="text-warning">
                        +{fmtMoneyCents(overview.onDemandAmount)} 本周期按需用量
                      </span>
                    )}
                  </span>
                </TooltipContent>
              </Tooltip>
            )}
          </span>
          {trialNote && <span className="text-xs text-muted">{trialNote}</span>}
          {isSalesManaged && (
            <span className="flex items-center gap-1 text-xs text-muted">
              托管账单
              {managedBillingTooltip}
            </span>
          )}
        </div>
        {nextCharge && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-accent">下次账单日期</span>
            <span className="text-lg leading-6 font-medium">{nextCharge.at}</span>
          </div>
        )}
      </div>
    );
  }

  let summaryRight: ReactNode = null;
  if (isManaged) {
    summaryRight = (
      <>
        <SummaryBlock label="产品">
          {billing.activeProductCount.toLocaleString()} 启用
        </SummaryBlock>
        <SummaryBlock label="许可证" href={SELF_HOSTED_LICENSE_DOCS_URL}>
          {licenseCopy.methodHint}
        </SummaryBlock>
        <SummaryBlock label="套餐变更" href={SELF_HOSTED_CONTACT_SALES_URL}>
          联系销售
        </SummaryBlock>
      </>
    );
  }
  const latestInvoice = overview.invoices[0];

  return (
    <div className="flex flex-col gap-4">
      {upgradeGate}
      {orgFilter && <div className="flex justify-end">{orgFilter}</div>}
      <Card aria-label="账单摘要">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {summaryLeft}
          <div className="flex flex-wrap items-center gap-3">
            {summaryRight}
            {showPayment && showBillingInfo && (
              <SummaryBlock label="已保存的银行卡" onClick={() => setOpenSheet("payment")}>
                {overview.payment ? (
                  `${overview.payment.brand.toUpperCase()} ···· ${overview.payment.last4}`
                ) : (
                  <span className="text-muted">未添加</span>
                )}
              </SummaryBlock>
            )}
            {showInvoices && (
              <SummaryBlock label="发票" onClick={() => setOpenSheet("invoices")}>
                {latestInvoice ? (
                  <>
                    <span className="tabular-nums">{fmtMoneyCents(latestInvoice.amount)}</span>
                    <span
                      className={cn(
                        "truncate text-xs",
                        latestInvoice.paid || latestInvoice.amount < 0
                          ? "text-muted"
                          : "text-danger"
                      )}
                    >
                      {latestInvoice.paid || latestInvoice.amount < 0
                        ? latestInvoice.date
                        : "未支付"}
                    </span>
                  </>
                ) : (
                  <span className="text-muted">暂无</span>
                )}
              </SummaryBlock>
            )}
            {showBillingInfo && (
              <SummaryBlock label="账单详情" onClick={() => setOpenSheet("details")}>
                {overview.billingDetails?.name || overview.billingDetails?.email || (
                  <span className="text-muted">未添加</span>
                )}
              </SummaryBlock>
            )}
            {!readOnly && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    aria-label="刷新权益"
                    variant="ghost-muted"
                    size="xs"
                    isDisabled={refreshEntitlements.isPending}
                    onClick={handleRefresh}
                  >
                    <RefreshCw />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>套餐变更可能需要几分钟才能生效。</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
        <OrganizationFeatures />
      </Card>

      {visible.length === 0 ? (
        <CardEmpty
          title="暂无可用产品"
          description="产品可用后将显示在此处。"
        />
      ) : (
        <>
          {activeProducts.length > 0 && (
            <SubscriptionsTable
              products={activeProducts}
              entitlements={entitlements}
              readOnly={readOnly}
              selfServe={overview.selfServe}
              isManaged={isManaged}
              breakdownOrgId={breakdownOrgId}
              breakdownScope={breakdownScope}
              onRemove={onRemove}
              onContact={onContact}
            />
          )}
          {inactiveProducts.length > 0 && (
            <section className="flex flex-col gap-4">
              {activeProducts.length > 0 && (
                <SectionHeading title={isManaged ? "未包含在您的许可证中" : "可用产品"} />
              )}
              <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
                {inactiveProducts.map((prod) => (
                  <InactiveProductCard
                    key={prod.id}
                    prod={prod}
                    readOnly={readOnly}
                    isManaged={isManaged}
                    selfServe={overview.selfServe}
                    onManage={(productId) => {
                      const intent = PRODUCT_UPGRADE_INTENTS[productId];
                      const hasTrial = prod.plans.some(
                        (plan) => plan.selfServe && plan.trialable && plan.trialDays > 0
                      );
                      if (!intent || !hasTrial) {
                        onManage(productId);
                        return;
                      }
                      openUpgradeGate({
                        intent: { ...intent, upgradeLabel: `Try ${prod.name}` },
                        paywallKey: "billing-product-card"
                      });
                    }}
                    onContact={onContact}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {showPayment && showBillingInfo && (
        <PaymentSheet
          overview={overview}
          isOpen={openSheet === "payment"}
          onOpenChange={(isOpen) => setOpenSheet(isOpen ? "payment" : null)}
          canManage={canManageBilling}
          onUpdate={onUpdatePayment}
        />
      )}
      {showInvoices && (
        <InvoicesSheet
          overview={overview}
          isOpen={openSheet === "invoices"}
          onOpenChange={(isOpen) => setOpenSheet(isOpen ? "invoices" : null)}
        />
      )}
      {showBillingInfo && (
        <DetailsSheet
          overview={overview}
          isOpen={openSheet === "details"}
          onOpenChange={(isOpen) => setOpenSheet(isOpen ? "details" : null)}
          canManage={canManageBilling}
          onEdit={onEditDetails}
        />
      )}
    </div>
  );
};

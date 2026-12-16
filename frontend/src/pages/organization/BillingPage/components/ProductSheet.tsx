import { useState } from "react";
import { ArrowRight, CalendarX2Icon, Check, EditIcon, Info, Sparkles } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Toggle
} from "@app/components/v3";
import {
  BillingBands,
  BillingCadence,
  BillingCatalogProduct,
  BillingCompareRow,
  BillingDim,
  BillingEntitlement,
  BillingCatalogPlan,
  useCancelBillingTrial,
  useStartBillingTrial
} from "@app/hooks/api";

import {
  bandIndexFor,
  bandRateLabel,
  byDisplayOrder,
  cadencePeriod,
  cadenceWord,
  cadenceWordShort,
  dimCommitManageable,
  dimCommitted,
  fmtMoney,
  fmtMoneyCents,
  isMeteredCadence,
  meteredUsageCaption,
  unitForCount,
  unitPrice
} from "../billing-format";
import { ActivateView } from "./ActivateView";
import { CancellationFeedbackDialog } from "./CancellationFeedbackDialog";
import { CommitmentView } from "./CommitmentView";
import { MeteredBandTable } from "./MeteredBandTable";
import { ActiveBadge, DimensionMeter, ProductIcon } from "./shared";
import { UpgradeView } from "./UpgradeView";

// prefix/metered carry the usage-based framing for metered dims; absent for per_unit and base prices.
type PriceLine = {
  amount: string;
  unit: string;
  prefix?: string;
  metered?: boolean;
  bands?: BillingBands;
  noun?: string;
  // The band a free trial's usage has reached, marked on the band table.
  trialBand?: number;
};

// The plan's headline price for a cadence: a base fee, else the first priced dimension's rate.
const planHeadlinePrice = (plan: BillingCatalogPlan, cadence: BillingCadence): number => {
  if (plan.base) {
    return unitPrice(plan.base, cadence);
  }
  const dim = plan.dims.find((d) => unitPrice(d, cadence) > 0);
  return dim ? unitPrice(dim, cadence) : 0;
};

// How much cheaper the annual rate is than paying monthly for a year (0 when either is missing).
const annualSavingsPct = (plan: BillingCatalogPlan): number => {
  const monthly = planHeadlinePrice(plan, "monthly");
  const annual = planHeadlinePrice(plan, "annual");
  if (monthly <= 0 || annual <= 0) {
    return 0;
  }
  const pct = Math.round((1 - annual / (monthly * 12)) * 100);
  return pct > 0 ? pct : 0;
};

const dimPriceLine = (
  dim: BillingDim,
  cadence: BillingCadence,
  variant: "headline" | "usage"
): PriceLine => {
  // Usage stays billed monthly when the customer commits yearly, so a meter with no annual price keeps
  // its monthly price on the yearly card.
  const cad: BillingCadence =
    cadence === "annual" && dim.annual === 0 && !dim.meteredAnnual && dim.meteredMonthly
      ? "monthly"
      : cadence;
  const metered = isMeteredCadence(dim, cad);
  // A yearly commitment is always divisible by 12, so a per_resource annual price is shown as its
  // per-month equivalent (÷12); metered rates are usage-based consumption prices, shown as-is. The
  // card's cadence toggle is what tells the customer this is billed annually.
  const perMonth = cad === "annual" && !metered;
  const amount = perMonth ? unitPrice(dim, cad) / 12 : unitPrice(dim, cad);
  const unit =
    variant === "headline"
      ? `/ ${dim.noun} / ${perMonth ? "month" : cadenceWord(cad)}`
      : `per ${dim.noun} / ${perMonth ? "mo" : cadenceWordShort(cad)}`;
  const line: PriceLine = { amount: fmtMoneyCents(amount), unit, metered };
  if (metered && dim.bands && dim.bands.tiers.length === 1) {
    // One band is one exact rate; unitAmountCents is rounded to a whole cent.
    line.amount = bandRateLabel(dim.bands.tiers[0], dim.noun);
    line.unit = "/ month";
    return line;
  }
  if (metered && dim.bands && dim.bands.tiers.length > 1) {
    // Banded usage reads as its table, not one rate; the headline names the first paid band.
    const paidIndex = dim.bands.tiers.findIndex((band) => band.unitPrice > 0 || band.flatFee > 0);
    const paid = dim.bands.tiers[paidIndex >= 0 ? paidIndex : 0];
    line.amount = bandRateLabel(paid, dim.noun);
    line.unit = "/ month";
    line.prefix = dim.bands.mode === "volume" ? "Volume pricing, from" : "Usage in bands, from";
    line.bands = dim.bands;
    line.noun = dim.noun;
    return line;
  }
  if (metered && dim.included > 0) {
    line.prefix = `First ${dim.included.toLocaleString()} ${unitForCount(dim.noun, dim.included)} included, then`;
  }
  return line;
};

const PriceLineView = ({ line, headline }: { line: PriceLine; headline?: boolean }) => (
  <div className="flex flex-col gap-0.5">
    {line.prefix && <span className="text-xs text-muted">{line.prefix}</span>}
    <div className="flex flex-wrap items-baseline gap-1.5">
      <span className={`font-medium text-foreground ${headline ? "text-2xl" : "text-sm"}`}>
        {line.amount}
      </span>
      <span className="text-xs text-muted">{line.unit}</span>
      {line.metered && <Badge variant="neutral">按用量计费</Badge>}
    </div>
    {line.bands && (
      <div className="mt-2">
        <MeteredBandTable
          bands={line.bands}
          noun={line.noun ?? "unit"}
          highlight={line.trialBand}
        />
      </div>
    )}
  </div>
);

// A plan's price: a base fee leads as the headline, else the first priced dimension is promoted; the
// remaining priced dimensions list below. A metered dimension renders with its usage-based framing.
const PlanPricing = ({
  plan,
  cadence,
  trialUsage
}: {
  plan: BillingCatalogPlan;
  cadence: BillingCadence;
  trialUsage?: Record<string, number>;
}) => {
  const dims = plan.dims ?? [];
  // The trial's position is found in the bands shown here, which can differ from the pinned ones.
  const withTrialBand = (key: string, line: PriceLine): PriceLine =>
    line.bands && trialUsage?.[key] !== undefined
      ? { ...line, trialBand: bandIndexFor(line.bands, trialUsage[key]) }
      : line;

  // Render at a cadence the plan actually prices. A single-cadence plan (e.g. annual-only) shown at the
  // sheet's default "monthly" would read "$0 / mo", so fall back to the cadence that has real pricing.
  const pricesCadence = (cad: BillingCadence): boolean =>
    cad === "annual"
      ? (plan.base?.annual ?? 0) > 0 || dims.some((dim) => dim.annual > 0)
      : (plan.base?.monthly ?? 0) > 0 || dims.some((dim) => dim.monthly > 0);
  const cad: BillingCadence = pricesCadence(cadence)
    ? cadence
    : ((["monthly", "annual"] as const).find(pricesCadence) ?? cadence);

  // A yearly base fee is shown as its per-month equivalent (÷12), the same treatment the per_resource
  // dims get; the card's cadence toggle communicates that it is billed annually.
  const annual = cad === "annual";
  let headline: PriceLine | null = plan.base
    ? {
        amount: fmtMoneyCents(annual ? unitPrice(plan.base, cad) / 12 : unitPrice(plan.base, cad)),
        unit: annual ? "/ month" : `/ ${cadenceWord(cad)}`
      }
    : null;
  let usageDims = dims;
  if (!headline && dims.length > 0) {
    headline = withTrialBand(dims[0].key, dimPriceLine(dims[0], cad, "headline"));
    usageDims = dims.slice(1);
  }

  if (!headline) {
    return null;
  }

  const usageLines = usageDims.map((dim) => ({
    key: dim.key,
    line: withTrialBand(dim.key, dimPriceLine(dim, cad, "usage"))
  }));

  return (
    <div className="flex flex-col gap-3">
      <PriceLineView line={headline} headline />
      {usageLines.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <span className="text-[10px] font-medium tracking-wide text-muted uppercase">
            外加按单位用量计费
          </span>
          {usageLines.map(({ key, line }) => (
            <PriceLineView key={key} line={line} />
          ))}
        </div>
      )}
    </div>
  );
};

const renderCompareCell = (value: string | boolean | number | undefined) => {
  if (value === true) {
    return <Check className="mx-auto size-3.5 text-success" />;
  }
  if (value === false || value === undefined) {
    return <span className="text-muted">—</span>;
  }
  return value;
};

type PlanCardProps = {
  plan: BillingCatalogPlan;
  cadence: BillingCadence;
  isCurrent: boolean;
  // Current plan in a free trial only: the band each metered dimension's usage has reached.
  trialUsage?: Record<string, number>;
  entitled: boolean;
  canChangeCommitment: boolean;
  // Whether a commitment already exists, so the CTA reads "Change" vs "Set" commitment.
  hasCommitment: boolean;
  // false for an enterprise-managed org: self-serve CTAs (activate/trial/commit) render disabled; the
  // sales-led "Contact sales" CTA stays enabled.
  selfServe: boolean;
  onActivate: (planTier: string) => void;
  onStartTrial: (planTier: string) => void;
  onUpgrade: (planTier: string) => void;
  onChangeCommitment: () => void;
  onContact: () => void;
};

const PlanCard = ({
  plan,
  cadence,
  isCurrent,
  trialUsage,
  entitled,
  canChangeCommitment,
  hasCommitment,
  selfServe,
  onActivate,
  onStartTrial,
  onUpgrade,
  onChangeCommitment,
  onContact
}: PlanCardProps) => {
  const isCustom = plan.salesLed && !plan.base && plan.dims.length === 0;
  const offersTrial = plan.selfServe && plan.trialable;
  const trialLabel =
    plan.trialDays > 0 ? `Try free for ${plan.trialDays} days` : "Start a free trial";

  // Each card carries its own billing-cadence toggle. It defaults to the passed cadence (annual for a
  // new product, so the discounted per-month rate leads), clamped to what the plan actually prices.
  const supportsAnnual =
    plan.dims.some((d) => d.annual > 0) || Boolean(plan.base && plan.base.annual > 0);
  const supportsMonthly =
    plan.dims.some((d) => d.monthly > 0) || Boolean(plan.base && plan.base.monthly > 0);
  const [cardCadence, setCardCadence] = useState<BillingCadence>(() => {
    if (cadence === "annual" && supportsAnnual) return "annual";
    if (cadence === "monthly" && supportsMonthly) return "monthly";
    return supportsAnnual ? "annual" : "monthly";
  });
  const showCadenceToggle = supportsMonthly && supportsAnnual;
  const savingsPct = annualSavingsPct(plan);

  let cta = null;
  if (plan.salesLed && !isCurrent) {
    cta = (
      <Button variant="org" size="sm" className="w-full justify-center" onClick={onContact}>
        联系销售
        <ArrowRight />
      </Button>
    );
  } else if (isCurrent && canChangeCommitment) {
    cta = (
      <Button
        variant="success"
        size="sm"
        className="w-full justify-center"
        isDisabled={!selfServe}
        onClick={onChangeCommitment}
      >
        {hasCommitment ? "更改承诺方案" : "设置承诺"}
        <EditIcon />
      </Button>
    );
  } else if (plan.selfServe && !entitled) {
    // Both trial and paid activation open the purchase sheet; it hosts the actual Start-trial / Pay
    // action (and, for a trial, the confirmation dialog). The label just sets expectations here.
    cta = offersTrial ? (
      <Button
        variant="org"
        size="sm"
        className="w-full justify-center"
        isDisabled={!selfServe}
        onClick={() => onActivate(plan.tier)}
      >
        {trialLabel}
      </Button>
    ) : (
      <Button
        variant="org"
        size="sm"
        className="w-full justify-center"
        isDisabled={!selfServe}
        onClick={() => onActivate(plan.tier)}
      >
        激活
      </Button>
    );
  } else if (entitled && !isCurrent && plan.selfServe && (offersTrial || plan.upgradeable)) {
    // A plan above the one held. Trial wins when offered: it charges nothing, and once it starts
    // trialable goes false while upgradeable stays true, so the card falls through to Upgrade.
    cta = offersTrial ? (
      <Button
        variant="org"
        size="sm"
        className="w-full justify-center"
        isDisabled={!selfServe}
        onClick={() => onStartTrial(plan.tier)}
      >
        {trialLabel}
      </Button>
    ) : (
      <Button
        variant="org"
        size="sm"
        className="w-full justify-center"
        isDisabled={!selfServe}
        onClick={() => onUpgrade(plan.tier)}
      >
        立即升级
      </Button>
    );
  }

  return (
    <div
      className={`flex flex-col gap-5 rounded-xl border p-5 ${
        isCurrent ? "border-success/40 bg-success/5" : "border-border bg-card"
      }`}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-medium text-foreground">{plan.name}</span>
          {isCurrent && (
            <Badge variant="success">
              <Check className="text-success" />
              当前套餐
            </Badge>
          )}
        </div>
        {/* Reserve two lines so the CTA (and everything below it) lines up across the card row. */}
        <p className="min-h-10 text-sm leading-5 text-muted">{plan.feature}</p>
      </div>

      {cta}

      {/* Cadence + price sit at the bottom so they align across cards of unequal description length. */}
      <div className="mt-auto flex flex-col gap-2.5">
        {!isCustom && (showCadenceToggle || cardCadence === "annual") && (
          <div className="flex items-center gap-2">
            {showCadenceToggle && (
              <Toggle
                variant="org"
                size="sm"
                className="shrink-0"
                checked={cardCadence === "annual"}
                onCheckedChange={(value) => setCardCadence(value ? "annual" : "monthly")}
              />
            )}
            <span className="text-xs font-medium whitespace-nowrap text-foreground">
              {cardCadence === "annual" ? "按年计费" : "按月计费"}
            </span>
            {cardCadence === "annual" && savingsPct > 0 && (
              <Badge variant="success" className="shrink-0">
                保存 {savingsPct}%
              </Badge>
            )}
          </div>
        )}
        {isCustom ? (
          <span className="text-2xl font-medium text-foreground">自定义</span>
        ) : (
          <PlanPricing plan={plan} cadence={cardCadence} trialUsage={trialUsage} />
        )}
      </div>
    </div>
  );
};

// "Your current usage" panel for an active product: the recurring headline plus a bar per dimension.
const CurrentUsageCard = ({
  entitlement,
  color
}: {
  entitlement: BillingEntitlement;
  // The product's catalog color, threaded through to the dimension meters.
  color: string;
}) => {
  const dims = entitlement.dimensions ?? [];
  return (
    <div className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-[18px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">您当前的使用量</span>
        <span className="text-sm text-muted">
          <span className="font-semibold text-foreground">{fmtMoney(entitlement.amount ?? 0)}</span>{" "}
          / {cadencePeriod(entitlement.cadence)}
        </span>
      </div>
      {dims.length > 0 && (
        <div className="flex flex-col gap-3">
          {dims.map((dim) => (
            <div key={dim.key} className="flex flex-col gap-1">
              <DimensionMeter dim={dim} color={color} />
              {dim.metered && dim.usage && (
                <span className="text-xs text-muted">
                  当前周期（{dim.usage.periodStart} – {dim.usage.periodEnd})
                  {meteredUsageCaption(dim) ? `: ${meteredUsageCaption(dim)}` : ""}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CompareTable = ({
  plans,
  compare
}: {
  plans: BillingCatalogPlan[];
  compare: BillingCompareRow[];
}) => (
  <div>
    <div className="mb-3 text-xs font-medium text-label">对比方案</div>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead aria-label="功能" />
          {plans.map((plan) => (
            <TableHead key={plan.tier} className="text-center">
              {plan.name}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {compare.map((row) => (
          <TableRow key={row.label}>
            <TableCell className="text-accent">{row.label}</TableCell>
            {plans.map((plan) => (
              <TableCell key={plan.tier} className="text-center">
                {renderCompareCell(row.cells[plan.tier])}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);

const IncludesList = ({ includes }: { includes: string[] }) => (
  <div>
    <div className="mb-3 text-xs font-medium tracking-wide text-muted uppercase">
      包含内容
    </div>
    <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
      {includes.map((feature) => (
        <div className="flex items-start gap-2 text-xs text-accent" key={feature}>
          <Check className="mt-0.5 size-3 shrink-0 text-success" />
          {feature}
        </div>
      ))}
    </div>
  </div>
);

const GRID_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3"
};

type ProductSheetProps = {
  orgId: string;
  prod?: BillingCatalogProduct;
  entitlement?: BillingEntitlement;
  hasActiveSubscription: boolean;
  // Optionally open the sheet straight into a sub-view (e.g. "commitment" from the commit-and-save
  // nudge) instead of the default plans view.
  initialView?: SheetView;
  returnPath: string;
  renewsOn: string | null;
  // capabilities.selfServe: false for an enterprise-managed org. Self-serve CTAs render disabled and a
  // notice points to sales; the sales-led "Contact sales" path stays available.
  selfServe: boolean;
  onClose: () => void;
  onEntitlementChanged?: () => void;
  onRemove: (prodId: string) => void;
  onContact: (prod: BillingCatalogProduct) => void;
};

type SheetView = "plans" | "activate" | "commitment" | "upgrade";

export const ProductSheet = ({
  orgId,
  prod,
  entitlement,
  hasActiveSubscription,
  initialView,
  returnPath,
  renewsOn,
  selfServe,
  onClose,
  onEntitlementChanged,
  onRemove,
  onContact
}: ProductSheetProps) => {
  const [view, setView] = useState<SheetView>(initialView ?? "plans");
  // The plan tier chosen for the activate view.
  const [activatePlan, setActivatePlan] = useState<string | null>(null);
  // The plan tier chosen for the upgrade view.
  const [upgradePlan, setUpgradePlan] = useState<string | null>(null);
  // The plan tier awaiting trial confirmation (drives the confirm dialog).
  const [trialConfirmTier, setTrialConfirmTier] = useState<string | null>(null);
  // Whether the cancel-trial confirm dialog is open.
  const [showCancelTrial, setShowCancelTrial] = useState(false);

  const startTrial = useStartBillingTrial();
  const cancelTrial = useCancelBillingTrial();

  if (!prod) {
    return null;
  }

  const entitled = Boolean(entitlement?.entitled);
  // A trialing product is canceled (trial → free), not removed like a paid product line.
  const isTrialing = Boolean(entitlement?.isTrialing);
  // An upgrade trial sits on top of a paid plan: ending it reverts to that plan rather than to free.
  const upgradeTrialPlan = entitlement?.trialPlan
    ? (entitlement.trialPlanName ??
      prod.plans.find((plan) => plan.tier === entitlement.trialPlan)?.name ??
      entitlement.trialPlan)
    : null;
  const basePlanName = entitlement?.planTier
    ? (prod.plans.find((plan) => plan.tier === entitlement.planTier)?.name ?? entitlement.planTier)
    : "your current plan";
  const selfServePlan = prod.plans.find((plan) => plan.selfServe && !plan.salesLed);
  const trialAvailable = !entitled && prod.plans.some((plan) => plan.selfServe && plan.trialable);
  // A usage-only product such as Agent Vault has no yearly price, so checkout can't offer one.
  const offersYearly = prod.plans.some(
    (plan) => plan.selfServe && !plan.salesLed && planHeadlinePrice(plan, "annual") > 0
  );
  // The plan-card price always leads with the best (annual) rate shown as a per-month figure (÷12, see
  // PlanPricing) with a "billed annually" note, even for a trialable plan. An entitled product shows
  // its own cadence. PlanPricing falls back to monthly for a monthly-only plan. The trial's
  // monthly-first default lives in the purchase sheet (ActivateView), not on this card.
  const displayCadence: BillingCadence = entitlement?.cadence ?? "annual";
  // Offer the commitment flow when the org already has a commitment (to change it) OR its pinned plan
  // version lets it commit a dimension it hasn't set yet (start from zero, e.g. a monthly subscriber
  // committing annually). Uses the SAME predicate the commitment view filters on (dimCommitManageable),
  // so the action never opens onto an empty sheet. hasCommitment only drives the CTA label.
  const hasCommitment = (entitlement?.dimensions ?? []).some(dimCommitted);
  const showChangeCommitment = (entitlement?.dimensions ?? []).some(dimCommitManageable);

  // Render plan cards in the catalog's displayOrder (already sorted server-side). A deprecated plan is
  // closed to new customers, so hide it unless the org is already entitled (e.g. currently on it).
  const plans = [...(prod.plans ?? [])]
    .filter((plan) => !plan.deprecated || entitled)
    .sort(byDisplayOrder);
  const currentTier =
    entitlement?.planTier ?? (entitled ? plans.find((plan) => plan.selfServe)?.tier : undefined);
  const trialUsage = Object.fromEntries(
    (entitlement?.dimensions ?? [])
      .filter((dim) => dim.usage?.trial)
      .map((dim) => [dim.key, dim.used])
  );
  const gridCols = GRID_COLS[Math.min(plans.length, 3)] ?? GRID_COLS[3];
  const showCompare = Boolean(prod.compare && prod.compare.length > 0 && plans.length > 1);

  const openActivate = (planTier: string) => {
    setActivatePlan(planTier);
    setView("activate");
  };

  const openUpgrade = (planTier: string) => {
    setUpgradePlan(planTier);
    setView("upgrade");
  };

  const handleConfirmTrial = async () => {
    if (!trialConfirmTier) {
      return;
    }
    try {
      const result = await startTrial.mutateAsync({
        orgId,
        productId: prod.id,
        plan: trialConfirmTier,
        returnPath
      });
      // Card-first: awaiting_card means no card is on file and the trial is NOT granted yet. Send the
      // customer to the card-setup checkout; completing it grants the trial via webhook.
      if (result.outcome === "awaiting_card") {
        if (result.cardSetupUrl) {
          window.location.href = result.cardSetupUrl;
        } else {
          createNotification({
            type: "error",
            text: "无法完成试用设置。缺少付款详情。请重试！"
          });
        }
        return;
      }
      // trial_started: a card is on file and the trial is active now.
      createNotification({
        type: "success",
        text: `您的 ${prod.name} 试用已开始。`
      });
      onEntitlementChanged?.();
      onClose();
    } catch {
      setTrialConfirmTier(null);
    }
  };

  const handleCancelTrialConfirmed = () => {
    createNotification({
      type: "success",
      text: upgradeTrialPlan
        ? `您的 ${upgradeTrialPlan} 试用已结束。您当前仍在使用 ${basePlanName}。`
        : `您的 ${prod.name} 试用已取消。`
    });
    onClose();
  };

  const activatePlanObj = activatePlan
    ? plans.find((plan) => plan.tier === activatePlan)
    : (selfServePlan ?? undefined);

  const upgradePlanObj = upgradePlan ? plans.find((plan) => plan.tier === upgradePlan) : undefined;

  const trialConfirmPlan = trialConfirmTier
    ? plans.find((plan) => plan.tier === trialConfirmTier)
    : undefined;
  // Trialing a plan above one the org already pays for: it converts to that plan rather than starting
  // a paid subscription from free, so the confirmation has to promise something different.
  const trialIsUpgrade = entitled && Boolean(trialConfirmTier) && trialConfirmTier !== currentTier;
  const trialLengthLabel =
    trialConfirmPlan && trialConfirmPlan.trialDays > 0 ? `${trialConfirmPlan.trialDays}-day ` : "";

  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-4xl">
          {view === "activate" && activatePlanObj && (
            <ActivateView
              orgId={orgId}
              prod={prod}
              plan={activatePlanObj}
              hasActiveSubscription={hasActiveSubscription}
              returnPath={returnPath}
              renewsOn={renewsOn}
              selfServe={selfServe}
              // A trial is offered for this plan when the product's trial is unused and the plan itself
              // is self-serve + trialable. ActivateView shows Start-trial vs Pay off this.
              trialAvailable={
                trialAvailable && activatePlanObj.selfServe && activatePlanObj.trialable
              }
              onStartTrial={() => setTrialConfirmTier(activatePlanObj.tier)}
              onBack={() => setView("plans")}
              onDone={() => {
                onEntitlementChanged?.();
                onClose();
              }}
            />
          )}

          {view === "upgrade" && upgradePlanObj && (
            <UpgradeView
              orgId={orgId}
              prod={prod}
              plan={upgradePlanObj}
              fromPlanName={basePlanName}
              renewsOn={renewsOn}
              selfServe={selfServe}
              isTrialConversion={entitlement?.trialPlan === upgradePlanObj.tier}
              onBack={() => setView("plans")}
              onDone={() => {
                onEntitlementChanged?.();
                onClose();
              }}
            />
          )}

          {view === "commitment" && entitlement && (
            <CommitmentView
              orgId={orgId}
              prod={prod}
              entitlement={entitlement}
              renewsOn={renewsOn}
              selfServe={selfServe}
              onBack={() => setView("plans")}
              onDone={onClose}
            />
          )}

          {view === "plans" && (
            <>
              <SheetHeader className="flex-row items-center gap-3.5 border-b pr-12">
                <ProductIcon product={prod} size={40} />
                <div className="min-w-0 flex-1">
                  <SheetTitle className="flex flex-wrap items-center gap-2 text-base">
                    {prod.name}
                    {prod.addon && <Badge variant="neutral">附加组件</Badge>}
                    {entitled && <ActiveBadge />}
                  </SheetTitle>
                  <SheetDescription className="mt-1">{prod.tagline}</SheetDescription>
                </div>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
                {entitled && entitlement && (
                  <CurrentUsageCard entitlement={entitlement} color={prod.color} />
                )}

                {!selfServe && (
                  <Alert variant="info">
                    <Info />
                    <AlertTitle>托管账单</AlertTitle>
                    <AlertDescription>
                      请联系您的 Infisical 客户经理以调整产品、承诺用量或订阅。
                    </AlertDescription>
                  </Alert>
                )}

                <div className={`grid gap-3.5 ${gridCols}`}>
                  {plans.map((plan) => (
                    <PlanCard
                      key={plan.tier}
                      plan={plan}
                      cadence={displayCadence}
                      entitled={entitled}
                      isCurrent={entitled && plan.tier === currentTier}
                      trialUsage={entitled && plan.tier === currentTier ? trialUsage : undefined}
                      canChangeCommitment={showChangeCommitment}
                      hasCommitment={hasCommitment}
                      selfServe={selfServe}
                      onActivate={openActivate}
                      onStartTrial={setTrialConfirmTier}
                      onUpgrade={openUpgrade}
                      onChangeCommitment={() => setView("commitment")}
                      onContact={() => onContact(prod)}
                    />
                  ))}
                </div>

                {showCompare && prod.compare ? (
                  <CompareTable plans={plans} compare={prod.compare} />
                ) : (
                  prod.includes &&
                  prod.includes.length > 0 && <IncludesList includes={prod.includes} />
                )}
              </div>

              <SheetFooter className="flex-row items-center justify-between border-t">
                {entitled ? (
                  <>
                    {isTrialing || upgradeTrialPlan ? (
                      <Button
                        variant="danger"
                        isDisabled={!selfServe}
                        onClick={() => setShowCancelTrial(true)}
                      >
                        {upgradeTrialPlan ? "结束试用" : "取消试用"}
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        isDisabled={!selfServe}
                        onClick={() => onRemove(prod.id)}
                      >
                        移除产品
                      </Button>
                    )}
                    <Button variant="outline" onClick={onClose}>
                      关闭
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-muted">
                      {offersYearly
                        ? "结账时可选择按月或按年计费 · 随时可取消"
                        : "按月计费 · 随时取消"}
                    </span>
                    <Button variant="outline" onClick={onClose}>
                      关闭
                    </Button>
                  </>
                )}
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(trialConfirmTier)}
        onOpenChange={(open) => {
          if (!open && !startTrial.isPending) {
            setTrialConfirmTier(null);
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-lg!">
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Sparkles />
            </AlertDialogMedia>
            <AlertDialogTitle>
              开始您的 {trialConfirmPlan?.name ?? prod.name} 试用
            </AlertDialogTitle>
            <AlertDialogDescription>
              {trialIsUpgrade
                ? `您的 ${trialLengthLabel}试用免费，且当前账单不会有任何变化。在试用结束前您将继续按 ${basePlanName} 付费，随后切换至 ${trialConfirmPlan?.name} 并补收差价。若想继续使用 ${basePlanName}，请在试用结束前终止试用。`
                : `您的 ${trialLengthLabel}试用免费。试用结束后，您的订阅将自动继续，并按月根据用量计费。请在试用结束前取消以避免产生费用。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="org"
              isDisabled={startTrial.isPending}
              isPending={startTrial.isPending}
              onClick={(e) => {
                e.preventDefault();
                handleConfirmTrial();
              }}
            >
              开始免费试用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {showCancelTrial && (
        <CancellationFeedbackDialog
          orgId={orgId}
          productId={prod.id}
          action="cancel_trial"
          icon={<CalendarX2Icon />}
          title={
            upgradeTrialPlan
              ? `结束您的 ${upgradeTrialPlan} 试用`
              : `取消您的 ${prod.name} 试用`
          }
          description={
            upgradeTrialPlan
              ? `您将立即恢复为 ${basePlanName}，且不会产生任何费用。此试用之后无法重新开启。`
              : "取消后您将立即退回免费版，并阻止试用期结束后自动转为付费套餐。此试用之后无法重新开启。"
          }
          reasonLabel={
            upgradeTrialPlan ? "Why are you ending your trial?" : "Why are you canceling?"
          }
          confirmLabel={upgradeTrialPlan ? "End trial" : "Cancel trial"}
          dismissLabel="Keep trial"
          onConfirm={() => cancelTrial.mutateAsync({ orgId, productId: prod.id })}
          onConfirmed={handleCancelTrialConfirmed}
          onDismiss={() => setShowCancelTrial(false)}
        />
      )}
    </>
  );
};

import {
  CircleAlert,
  CreditCard,
  ExternalLink,
  type LucideIcon,
  TriangleAlert
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle, Button } from "@app/components/v3";
import { BillingOverview } from "@app/hooks/api";

import { BillingMode, BillingRenderState } from "../billing-view-types";

type BannerProps = {
  mode: BillingMode;
  subState: BillingRenderState;
  canManage: boolean;
  paymentAlert?: BillingOverview["paymentAlert"];
  onUpdatePayment: () => void;
  onManageSubscription: () => void;
};

type Dunning = {
  variant: "warning" | "danger";
  icon: LucideIcon;
  title: string;
  body: string;
};

const DUNNING: Partial<Record<BillingRenderState, Dunning>> = {
  "past-due": {
    variant: "warning",
    icon: TriangleAlert,
    title: "我们无法处理您的上一笔付款",
    body: "Update your payment method to avoid losing access. Your products are still active while we retry."
  },
  suspended: {
    variant: "danger",
    icon: CircleAlert,
    title: "您的订阅已暂停",
    body: "A payment kept failing and access is paused. Complete payment to restore access to your products."
  }
};

const PAYMENT_ALERT: Record<
  NonNullable<BillingOverview["paymentAlert"]>["state"],
  Dunning & { actionLabel: string }
> = {
  needs_action: {
    variant: "warning",
    icon: TriangleAlert,
    title: "您的银行需要您批准一笔付款",
    body: "Approve the payment to keep your products active.",
    actionLabel: "批准付款"
  },
  failed: {
    variant: "danger",
    icon: CircleAlert,
    title: "您的上次付款失败",
    body: "Pay the open invoice or update your payment method to avoid losing access.",
    actionLabel: "支付账单"
  }
};

// Top-of-page notice: a self-serve org in dunning (past-due / suspended) shows a payment-recovery
// prompt. A managed org has no banner; the billing summary carries its account-team note. A renewal payment alert replaces the
// generic dunning prompt so a past-due org never sees two payment banners. Nothing otherwise.
export const Banner = ({
  mode,
  subState,
  canManage,
  paymentAlert,
  onUpdatePayment,
  onManageSubscription
}: BannerProps) => {
  if (mode === "managed") {
    return null;
  }

  if (paymentAlert) {
    // Access is already paused when suspended, so keep that copy and only borrow the payment action.
    const alert =
      subState === "suspended"
        ? { ...PAYMENT_ALERT[paymentAlert.state], ...DUNNING.suspended }
        : PAYMENT_ALERT[paymentAlert.state];
    const AlertIcon = alert.icon;
    return (
      <Alert variant={alert.variant}>
        <AlertIcon />
        <AlertTitle>{alert.title}</AlertTitle>
        <AlertDescription>
          {alert.body}
          {canManage && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant={alert.variant}
                size="sm"
                onClick={() => window.open(paymentAlert.actionUrl, "_blank", "noopener,noreferrer")}
              >
                <ExternalLink />
                {alert.actionLabel}
              </Button>
              {paymentAlert.state === "failed" && (
                <Button variant="outline" size="sm" onClick={onUpdatePayment}>
                  <CreditCard />
                  更新付款方式
                </Button>
              )}
            </div>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  const dunning = DUNNING[subState];
  if (!dunning) {
    return null;
  }

  const DunningIcon = dunning.icon;
  return (
    <Alert variant={dunning.variant}>
      <DunningIcon />
      <AlertTitle>{dunning.title}</AlertTitle>
      <AlertDescription>
        {dunning.body}
        {canManage && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant={dunning.variant} size="sm" onClick={onUpdatePayment}>
              <CreditCard />
              更新付款方式
            </Button>
            <Button variant="outline" size="sm" onClick={onManageSubscription}>
              管理订阅
            </Button>
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
};

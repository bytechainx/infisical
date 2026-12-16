import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import { Icon } from "@infisical/cipher/ui/icon";

import { fmtMoney } from "../billing-format";

type Props = {
  // This change's own cost (dollars).
  prorationAmount: number;
  // Earlier unbilled mid-cycle changes an invoice-now apply settles now (signed: positive = pending
  // charges, negative = a credit).
  additionalCharges: number;
  // What actually hits the card = prorationAmount + additionalCharges (signed).
  totalDueNow: number;
};

// Sign-aware disclosure of what settles on top of this change when applying invoice-now. The earlier
// changes can be pending charges or a credit, and the net can even be a credit (nothing charged now,
// the balance carried to future invoices). Renders nothing when there's nothing extra to settle.
export const ChargeBreakdown = ({ prorationAmount, additionalCharges, totalDueNow }: Props) => {
  if (additionalCharges === 0) {
    return null;
  }

  let body: ReactNode;
  if (totalDueNow < 0) {
    body = (
      <>
        您将被收取 <span className="font-medium">$0</span> 。此变更费用为{" "}
        {fmtMoney(prorationAmount, 2)}，以及一个{" "}
        <span className="font-medium">{fmtMoney(Math.abs(totalDueNow), 2)} 额度</span> 将应用于您的后续发票。
      </>
    );
  } else if (additionalCharges < 0) {
    body = (
      <>
        您将被收取 <span className="font-medium">{fmtMoney(totalDueNow, 2)}</span> 现在：{" "}
        {fmtMoney(prorationAmount, 2)} 用于此次变更，并有抵扣额度{" "}
        {fmtMoney(Math.abs(additionalCharges), 2)} 来自先前变更的额度将被抵扣。
      </>
    );
  } else {
    body = (
      <>
        您将被收取 <span className="font-medium">{fmtMoney(totalDueNow, 2)}</span> 现在：{" "}
        {fmtMoney(prorationAmount, 2)} 用于此次变更，另加 {fmtMoney(additionalCharges, 2)} 的此前变更待扣费用（尚未出账）。
      </>
    );
  }

  return (
    <Alert tone="info">
      <Icon name="info" />
      <AlertDescription>{body}</AlertDescription>
    </Alert>
  );
};

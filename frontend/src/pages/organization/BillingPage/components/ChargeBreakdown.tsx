import { ReactNode } from "react";
import { InfoIcon } from "lucide-react";

import { Alert, AlertDescription } from "@app/components/v3";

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
// changes can be pending charges (positive) or a credit (negative), and the net can even be a credit
// (nothing charged now, the balance carried to future invoices). Renders nothing when there's nothing
// extra to settle.
export const ChargeBreakdown = ({ prorationAmount, additionalCharges, totalDueNow }: Props) => {
  if (additionalCharges === 0) {
    return null;
  }

  let body: ReactNode;
  if (totalDueNow < 0) {
    // Net credit: nothing is charged now and the remaining credit rolls to future invoices.
    body = (
      <div>
        您将被收取 <span className="font-medium">$0</span> 。此变更费用为{" "}
        {fmtMoney(prorationAmount, 2)}，以及一个{" "}
        <span className="font-medium">{fmtMoney(Math.abs(totalDueNow), 2)} 额度</span> 将应用于您的后续发票。
      </div>
    );
  } else if (additionalCharges < 0) {
    // Still due now, but earlier changes contribute a credit that reduces the charge.
    body = (
      <div>
        您将被收取 <span className="font-medium">{fmtMoney(totalDueNow, 2)}</span> 现在：{" "}
        {fmtMoney(prorationAmount, 2)} 用于此次变更，并有抵扣额度{" "}
        {fmtMoney(Math.abs(additionalCharges), 2)} 来自先前变更的额度将被抵扣。
      </div>
    );
  } else {
    body = (
      <div>
        您将被收取 <span className="font-medium">{fmtMoney(totalDueNow, 2)}</span> 现在：{" "}
        {fmtMoney(prorationAmount, 2)} 用于此次变更，另加 {fmtMoney(additionalCharges, 2)} 的此前变更待扣费用（尚未出账）。
      </div>
    );
  }

  return (
    <Alert variant="info">
      <InfoIcon />
      <AlertDescription className="text-foreground">{body}</AlertDescription>
    </Alert>
  );
};

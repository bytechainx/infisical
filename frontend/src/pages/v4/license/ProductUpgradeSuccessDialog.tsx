import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";

import type { BillingCatalogPlan, BillingCatalogProduct } from "@app/hooks/api/billing/types";

import { ProductIcon } from "./product-icon";
import { focusUpgradeDialog } from "./UpgradeDialogLayout";

type Props = {
  product: BillingCatalogProduct;
  plan: BillingCatalogPlan;
  isTrialing: boolean;
  trialEndsAt?: string | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const ProductUpgradeSuccessDialog = ({
  product,
  plan,
  isTrialing,
  trialEndsAt,
  onOpenChange
}: Props) => (
  <Dialog open onOpenChange={onOpenChange}>
    <DialogContent showCloseButton={false} onOpenAutoFocus={focusUpgradeDialog}>
      <DialogHeader role="status">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex shrink-0">
            <ProductIcon product={product} size={32} />
          </span>
          <DialogTitle>
            {product.name} {plan.name}
            {!isTrialing && "套餐已激活"}
          </DialogTitle>
        </div>
        <DialogDescription>
          {isTrialing && trialEndsAt
            ? `试用将于 ${trialEndsAt} 结束。`
            : `您的 ${isTrialing ? "trial" : "plan"} 已激活。`}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="primary" className="w-full" onClick={() => onOpenChange(false)}>
          继续
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

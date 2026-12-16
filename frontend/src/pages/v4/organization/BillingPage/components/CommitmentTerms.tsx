import { Checkbox } from "@infisical/cipher/ui/checkbox";

type Props = {
  acknowledged: boolean;
  onAcknowledgedChange: (value: boolean) => void;
};

// Acknowledgment gate before an annual commitment is purchased or increased. The commitment is paid
// upfront, non-cancellable, and cannot be reduced until renewal, so Confirm stays locked until the
// customer checks this.
export const CommitmentTerms = ({ acknowledged, onAcknowledgedChange }: Props) => (
  <Checkbox
    checked={acknowledged}
    onCheckedChange={(value) => onAcknowledgedChange(value === true)}
    label="点击此处确认购买，并同意按照您的 Infisical 协议，以上述金额按当前账单周期折算开具发票。"
  />
);

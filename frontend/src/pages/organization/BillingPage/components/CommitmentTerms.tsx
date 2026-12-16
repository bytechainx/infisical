import { Checkbox } from "@app/components/v3";

type Props = {
  acknowledged: boolean;
  onAcknowledgedChange: (value: boolean) => void;
};

// Single acknowledgment gate shown before an annual commitment is purchased or increased. The
// commitment is paid upfront, non-cancellable, and cannot be reduced until renewal, so Confirm stays
// locked until the customer checks this.
export const CommitmentTerms = ({ acknowledged, onAcknowledgedChange }: Props) => (
  <div>
    <div className="flex items-start gap-2.5">
      <Checkbox
        id="commitment-ack"
        isChecked={acknowledged}
        onCheckedChange={(value) => onAcknowledgedChange(value === true)}
      />
      <span className="text-xs text-muted">
        点击此处确认购买，并同意按照您的 Infisical 协议，以上述金额按当前账单周期折算开具发票。
      </span>
    </div>
  </div>
);

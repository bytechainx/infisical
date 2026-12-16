import { MFA_METHOD_LABELS, VerifyStep } from "@app/components/mfa/setup";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { MfaMethod } from "@app/hooks/api/auth/types";

type Props = {
  method: MfaMethod | null;
  onOpenChange: (isOpen: boolean) => void;
  onCompleted: () => void;
};

// Lightweight single-method setup used from the enabled view (MFA is already on
// and recovery codes already exist, so no enable/recovery steps are needed).
export const MethodSetupDialog = ({ method, onOpenChange, onCompleted }: Props) => {
  return (
    <Dialog open={Boolean(method)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {method ? `配置 ${MFA_METHOD_LABELS[method]}` : "设置方式"}
          </DialogTitle>
          <DialogDescription>将此方式配置为第二重验证因素。</DialogDescription>
        </DialogHeader>
        {method && (
          <VerifyStep
            method={method}
            variant="neutral"
            onVerified={() => {
              onCompleted();
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

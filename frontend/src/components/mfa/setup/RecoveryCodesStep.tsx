import { ComponentProps } from "react";
import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

import { RecoveryCodesView } from "./RecoveryCodesView";

type Props = {
  recoveryCodes: string[];
  onSaved?: () => void;
  acknowledgment?: ComponentProps<typeof RecoveryCodesView>["acknowledgment"];
};

// Shared final step of MFA setup: shows the newly minted recovery codes with a
// save prompt.
export const RecoveryCodesStep = ({ recoveryCodes, onSaved, acknowledgment }: Props) => {
  return (
    <>
      <Alert variant="warning">
        <TriangleAlertIcon />
        <AlertTitle>保存您的恢复码</AlertTitle>
        <AlertDescription>
          请将它们妥善保存在安全的地方。每个代码仅可使用一次，当您无法使用其他登录方式时，可通过它进行登录。
        </AlertDescription>
      </Alert>
      <RecoveryCodesView
        recoveryCodes={recoveryCodes}
        onSaved={onSaved}
        acknowledgment={acknowledgment}
      />
    </>
  );
};

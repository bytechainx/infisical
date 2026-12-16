import { TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  Button,
  CopyButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { UsePopUpState } from "@app/hooks/usePopUp";

export type TOauthClientSecretData = {
  clientName: string;
  clientId: string;
  clientSecret: string;
};

type Props = {
  popUp: UsePopUpState<["clientSecret"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["clientSecret"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["clientSecret"]>, state?: boolean) => void;
};

const CopyableValue = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-accent">{label}</span>
    <div className="flex items-center gap-2 rounded-md border border-border bg-container p-2">
      <p className="grow font-mono text-sm break-all text-foreground">{value}</p>
      <CopyButton value={value} ariaLabel={`Copy ${label}`} />
    </div>
  </div>
);

export const OauthClientSecretModal = ({ popUp, handlePopUpClose, handlePopUpToggle }: Props) => {
  const data = popUp?.clientSecret?.data as TOauthClientSecretData | undefined;

  return (
    <Dialog
      open={popUp?.clientSecret?.isOpen}
      onOpenChange={(isOpen) => handlePopUpToggle("clientSecret", isOpen)}
    >
      <DialogContent
        className="sm:max-w-lg"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>OAuth 客户端凭据</DialogTitle>
          <DialogDescription>
            使用这些凭据进行注册 {data?.clientName || "此应用"} 作为外部平台上的 OAuth 提供商。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              客户端密钥仅显示一次，请妥善保管。之后您将无法再次查看，只能对其进行轮换。
            </AlertDescription>
          </Alert>
          <CopyableValue label="客户端 ID" value={data?.clientId ?? ""} />
          <CopyableValue label="客户端密钥" value={data?.clientSecret ?? ""} />
        </div>
        <DialogFooter>
          <Button variant="org" type="button" onClick={() => handlePopUpClose("clientSecret")}>
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

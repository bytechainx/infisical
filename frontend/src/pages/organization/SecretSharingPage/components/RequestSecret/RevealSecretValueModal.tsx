import { Check, Copy } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import { useTimedReset } from "@app/hooks";
import { UsePopUpState } from "@app/hooks/usePopUp";

type Props = {
  isOpen: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  popUp: UsePopUpState<["revealSecretRequestValue"]>;
};

type ContentProps = {
  secretValue: string;
  onClose: () => void;
};

const Content = ({ secretValue, onClose }: ContentProps) => {
  const [, isSecretValueCopied, setCopyText] = useTimedReset<string>({
    initialState: "Copy to clipboard"
  });

  return (
    <>
      <div className="rounded-md border border-border bg-container p-3 text-base text-label">
        <p className="max-h-128 thin-scrollbar min-w-0 overflow-y-auto font-mono break-all whitespace-pre-wrap">
          {secretValue}
        </p>
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          关闭
        </Button>
        <Button
          variant="project"
          onClick={async () => {
            try {
              await copyToClipboard(secretValue);
              setCopyText("Copied");
            } catch {
              createNotification({
                text: "无法复制该值。您的浏览器阻止了剪贴板访问。",
                type: "error"
              });
            }
          }}
        >
          {isSecretValueCopied ? <Check /> : <Copy />}
          {isSecretValueCopied ? "已复制" : "复制值"}
        </Button>
      </DialogFooter>
    </>
  );
};

export const RevealSecretValueModal = ({ isOpen, onOpenChange, popUp }: Props) => {
  const data = popUp.revealSecretRequestValue.data as {
    secretValue: string;
    secretRequestName?: string;
  };
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>请求的密钥值</DialogTitle>
          <DialogDescription>
            {data?.secretRequestName
              ? `已为 ${data.secretRequestName} 提交。`
              : "已通过您的密钥请求提交。"}
          </DialogDescription>
        </DialogHeader>
        <Content secretValue={data?.secretValue} onClose={() => onOpenChange?.(false)} />
      </DialogContent>
    </Dialog>
  );
};

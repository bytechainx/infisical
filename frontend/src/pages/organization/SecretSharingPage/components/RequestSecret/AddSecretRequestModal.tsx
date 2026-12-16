import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { RequestSecretForm } from "./RequestSecretForm";

type Props = {
  popUp: UsePopUpState<["createSecretRequest"]>;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["createSecretRequest"]>,
    state?: boolean
  ) => void;
};

export const AddSecretRequestModal = ({ popUp, handlePopUpToggle }: Props) => {
  return (
    <Dialog
      open={popUp?.createSecretRequest?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("createSecretRequest", isOpen);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>请求密钥</DialogTitle>
          <DialogDescription>
            创建一个链接，让他人无需通过聊天或电子邮件暴露即可向您发送密钥。
          </DialogDescription>
        </DialogHeader>
        <RequestSecretForm />
      </DialogContent>
    </Dialog>
  );
};

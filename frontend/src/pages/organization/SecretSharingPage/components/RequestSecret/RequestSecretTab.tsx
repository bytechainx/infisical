import { ReplyIcon, Trash2 } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge
} from "@app/components/v3";
import { useDeleteSecretRequest } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { AddSecretRequestModal } from "./AddSecretRequestModal";
import { RequestedSecretsTable } from "./RequestedSecretsTable";
import { RevealSecretValueModal } from "./RevealSecretValueModal";

export const RequestSecretTab = () => {
  const { popUp, handlePopUpToggle, handlePopUpClose, handlePopUpOpen } = usePopUp([
    "createSecretRequest",
    "deleteSecretRequestConfirmation",
    "revealSecretRequestValue"
  ] as const);

  const { mutateAsync: deleteSecretRequest } = useDeleteSecretRequest();

  const onDeleteApproved = async () => {
    await deleteSecretRequest({
      secretRequestId: popUp.deleteSecretRequestConfirmation.data?.id
    });
    createNotification({
      text: "密钥请求删除成功",
      type: "success"
    });

    handlePopUpClose("deleteSecretRequestConfirmation");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          密钥请求
          <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/secret-sharing" />
        </CardTitle>
        <CardDescription>管理允许他人向您发送密钥的链接。</CardDescription>
        <CardAction>
          <Button
            variant="project"
            onClick={() => {
              handlePopUpOpen("createSecretRequest");
            }}
          >
            <ReplyIcon />
            请求密钥
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <RequestedSecretsTable handlePopUpOpen={handlePopUpOpen} />
      </CardContent>
      <AddSecretRequestModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <RevealSecretValueModal
        isOpen={popUp.revealSecretRequestValue.isOpen}
        popUp={popUp}
        onOpenChange={(isOpen) => handlePopUpToggle("revealSecretRequestValue", isOpen)}
      />
      <AlertDialog
        open={popUp.deleteSecretRequestConfirmation.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteSecretRequestConfirmation", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>确定要删除密钥请求吗？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作无法撤销。以下对象的链接：
              {` ${popUp.deleteSecretRequestConfirmation.data?.name || "this request"} `}
              将不再接受密钥。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={onDeleteApproved}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

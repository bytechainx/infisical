import { useState } from "react";
import { TrashIcon } from "lucide-react";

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
  AlertDialogTitle
} from "@app/components/v3";
import { useDeleteCaCrossSignedCert } from "@app/hooks/api";

type Props = {
  caId: string;
  caName: string;
  trustedRootName: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const CaCrossSignedCertRemoveDialog = ({
  caId,
  caName,
  trustedRootName,
  isOpen,
  onOpenChange
}: Props) => {
  const { mutateAsync: deleteCrossSignedCert, isPending } = useDeleteCaCrossSignedCert();
  const [shownTrustedRootName, setShownTrustedRootName] = useState(trustedRootName);
  if (isOpen && trustedRootName && trustedRootName !== shownTrustedRootName) {
    setShownTrustedRootName(trustedRootName);
  }

  const handleConfirm = async () => {
    if (isPending) return;
    await deleteCrossSignedCert({ caId });
    createNotification({ text: "已移除交叉签名证书", type: "success" });
    onOpenChange(false);
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange} isPending={isPending}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <TrashIcon className="h-5 w-5 text-danger" />
          </AlertDialogMedia>
          <AlertDialogTitle>移除交叉签名证书</AlertDialogTitle>
          <AlertDialogDescription>
            仅信任以下项的客户端 {shownTrustedRootName} 将不再信任来自以下来源的新证书：{" "}
            {caName} 或其下属的 CA。已签发的证书不会改变。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            isPending={isPending}
            isDisabled={isPending}
            onClick={(event) => {
              event.preventDefault();
              handleConfirm().catch(() => undefined);
            }}
          >
            移除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

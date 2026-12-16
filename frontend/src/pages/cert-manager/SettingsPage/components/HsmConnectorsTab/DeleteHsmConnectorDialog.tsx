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
import { THsmConnector, useDeleteHsmConnector } from "@app/hooks/api/hsmConnectors";

type Props = {
  connector: THsmConnector | null;
  onClose: () => void;
  onDeleted?: () => void;
};

export const DeleteHsmConnectorDialog = ({ connector, onClose, onDeleted }: Props) => {
  const deleteMutation = useDeleteHsmConnector();
  const isOpen = Boolean(connector);

  const handleConfirm = async () => {
    if (!connector) return;
    try {
      await deleteMutation.mutateAsync({ connectorId: connector.id });
      createNotification({ type: "success", text: `HSM 连接器“${connector.name}”已删除。` });
      onClose();
      onDeleted?.();
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "删除 HSM 连接器失败"
      });
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <TrashIcon className="h-5 w-5 text-danger" />
          </AlertDialogMedia>
          <AlertDialogTitle>删除 HSM 连接器</AlertDialogTitle>
          <AlertDialogDescription>
            {connector ? (
              <>
                确定要删除{" "}
                <span className="font-mono text-foreground">{connector.name}</span>？任何引用此连接器的证书都将阻止删除操作，且您 HSM 上的密钥不会被触动。
              </>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            onClick={handleConfirm}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? "Deleting..." : "删除"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

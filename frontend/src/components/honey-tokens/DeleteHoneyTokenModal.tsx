import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@app/components/v3";
import { useDeleteHoneyToken } from "@app/hooks/api/honeyTokens";
import { TDashboardHoneyToken } from "@app/hooks/api/honeyTokens/types";

type Props = {
  honeyToken?: TDashboardHoneyToken;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteHoneyTokenModal = ({ isOpen, onOpenChange, honeyToken }: Props) => {
  const deleteHoneyToken = useDeleteHoneyToken();

  if (!honeyToken) return null;

  const handleDelete = async () => {
    await deleteHoneyToken.mutateAsync({ honeyTokenId: honeyToken.id });

    createNotification({
      text: `已成功删除蜜罐令牌“${honeyToken.name}”`,
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <AlertDialog
      isPending={deleteHoneyToken.isPending}
      open={isOpen}
      confirmationValue={honeyToken.name}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent className="sm:max-w-xl!">
        <AlertDialogHeader>
          <AlertDialogTitle>确定要删除 {honeyToken.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            此操作将从仪表盘中移除已吊销的蜜罐令牌，并永久删除其事件历史记录。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogConfirmationField
          onConfirm={() => {
            handleDelete().catch(() => undefined);
          }}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            onClick={(event) => {
              event.preventDefault();
              handleDelete().catch(() => undefined);
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

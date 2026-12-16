import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { TCmek, useDeleteCmek } from "@app/hooks/api/cmeks";

type Props = {
  cmek: TCmek;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDeleted?: (keyId: string) => void;
};

export const DeleteCmekModal = ({ isOpen, onOpenChange, cmek, onDeleted }: Props) => {
  const deleteCmek = useDeleteCmek();

  if (!cmek) return null;

  const { id: keyId, projectId, name } = cmek;

  const handleDeleteCmek = async () => {
    await deleteCmek.mutateAsync({
      keyId,
      projectId
    });

    createNotification({
      text: "密钥已成功删除",
      type: "success"
    });

    onDeleted?.(keyId);
    onOpenChange(false);
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      title={`确定要删除 ${name} 吗？`}
      description="此操作不可逆。"
      onOpenChange={onOpenChange}
      confirmKey="confirm"
      onConfirm={handleDeleteCmek}
    />
  );
};

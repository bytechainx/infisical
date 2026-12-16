import { createNotification } from "@app/components/notifications";
import { Alert, AlertDescription, ConfirmationAlertDialog } from "@app/components/v3";
import { useDeleteKmipClients } from "@app/hooks/api/kmip";
import { TKmipClient } from "@app/hooks/api/kmip/types";

type Props = {
  kmipClient: TKmipClient;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteKmipClientModal = ({ isOpen, onOpenChange, kmipClient }: Props) => {
  const deleteKmipClients = useDeleteKmipClients();

  if (!kmipClient) return null;

  const { id, projectId, name } = kmipClient;

  const handleDeleteKmipClient = async () => {
    await deleteKmipClients.mutateAsync({
      id,
      projectId
    });

    createNotification({
      text: "已成功删除 KMIP 客户端",
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      title={`删除 KMIP 客户端 ${name}？`}
      description={
        <Alert variant="danger" appearance="borderless">
          <AlertDescription>
            此操作将永久移除该 KMIP 客户端 {name}。此操作无法撤销。
          </AlertDescription>
        </Alert>
      }
      onOpenChange={onOpenChange}
      confirmKey="confirm"
      confirmLabel="Delete KMIP Client"
      isPending={deleteKmipClients.isPending}
      onConfirm={handleDeleteKmipClient}
    />
  );
};

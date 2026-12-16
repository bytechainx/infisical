import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { useProject } from "@app/context";
import { useDeleteAgentVaultAccessBundle } from "@app/hooks/api/agentVault";
import { TAgentVaultAccessBundle } from "@app/hooks/api/agentVault/types";

type Props = {
  accessBundle: TAgentVaultAccessBundle | null;
  onOpenChange: (isOpen: boolean) => void;
  onDeleted?: () => void;
};

export const DeleteAccessBundleDialog = ({ accessBundle, onOpenChange, onDeleted }: Props) => {
  const { projectId } = useProject();
  const deleteAccessBundle = useDeleteAgentVaultAccessBundle(projectId);

  const handleDelete = async () => {
    try {
      if (!accessBundle) return;

      await deleteAccessBundle.mutateAsync(accessBundle.id);
      createNotification({ text: `已删除访问包“${accessBundle.name}”`, type: "success" });
      onOpenChange(false);
      onDeleted?.();
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <ConfirmationAlertDialog
      isOpen={Boolean(accessBundle)}
      onOpenChange={onOpenChange}
      title={`删除“${accessBundle?.name}”`}
      description="其访问授权将随之一同删除，其服务仍保留在项目中。与此包关联的任何活动会话将在下次代理轮询时失去访问权限。此操作无法撤销。"
      confirmKey={accessBundle?.name ?? ""}
      isPending={deleteAccessBundle.isPending}
      onConfirm={handleDelete}
    />
  );
};

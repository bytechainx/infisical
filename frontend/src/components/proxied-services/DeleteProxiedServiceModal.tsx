import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { useDeleteProxiedService } from "@app/hooks/api/proxiedServices/mutations";
import { TDashboardProxiedService } from "@app/hooks/api/proxiedServices/types";

type Props = {
  proxiedService?: TDashboardProxiedService;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteProxiedServiceModal = ({ proxiedService, isOpen, onOpenChange }: Props) => {
  const deleteProxiedService = useDeleteProxiedService();

  if (!proxiedService) return null;

  const handleDelete = async () => {
    try {
      await deleteProxiedService.mutateAsync({ serviceId: proxiedService.id });
      createNotification({
        text: `已成功删除代理服务“${proxiedService.name}”`,
        type: "success"
      });
      onOpenChange(false);
    } catch {
      createNotification({ text: "删除代理服务失败", type: "error" });
    }
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除“${proxiedService.name}”`}
      description="Agent 代理将停止为此服务中转凭据。此操作无法撤销。"
      confirmKey={proxiedService.name}
      isPending={deleteProxiedService.isPending}
      onConfirm={handleDelete}
    />
  );
};

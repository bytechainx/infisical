import { ConfirmationAlertDialog } from "@app/components/v3/platform";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => Promise<void>;
  discoveryName: string;
};

export const DeleteDiscoveryModal = ({ isOpen, onOpenChange, onConfirm, discoveryName }: Props) => {
  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除发现任务“${discoveryName}”？`}
      description="此操作还将移除所有关联的扫描历史记录。"
      confirmKey="confirm"
      onConfirm={onConfirm}
    />
  );
};

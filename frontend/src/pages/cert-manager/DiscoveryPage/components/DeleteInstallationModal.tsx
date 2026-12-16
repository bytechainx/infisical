import { ConfirmationAlertDialog } from "@app/components/v3/platform";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => Promise<void>;
  installationName: string;
};

export const DeleteInstallationModal = ({
  isOpen,
  onOpenChange,
  onConfirm,
  installationName
}: Props) => {
  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除安装“${installationName}”？`}
      description="这将移除安装记录及其证书关联。"
      confirmKey="confirm"
      onConfirm={onConfirm}
    />
  );
};

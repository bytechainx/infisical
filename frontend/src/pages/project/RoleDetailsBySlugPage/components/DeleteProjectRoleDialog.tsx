import { ConfirmationAlertDialog } from "@app/components/v3";
import { useProject } from "@app/context";
import { ProjectType } from "@app/hooks/api/projects/types";

type Props = {
  isOpen: boolean;
  roleName: string;
  confirmationKey: string;
  isPending: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => Promise<void>;
};

export const DeleteProjectRoleDialog = ({
  isOpen,
  roleName,
  confirmationKey,
  isPending,
  onOpenChange,
  onConfirm
}: Props) => {
  const { currentProject } = useProject();

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除“${roleName}”？`}
      description={`此 ${currentProject.type === ProjectType.CertificateManager ? "role" : "project role"} 及其策略将被删除。此操作无法撤销。`}
      confirmKey={confirmationKey}
      confirmLabel="Delete Role"
      isPending={isPending}
      onConfirm={onConfirm}
    />
  );
};

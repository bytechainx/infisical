import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { TProjectTemplate, useDeleteProjectTemplate } from "@app/hooks/api/projectTemplates";

type Props = {
  template?: TProjectTemplate;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteProjectTemplateModal = ({ isOpen, onOpenChange, template }: Props) => {
  const deleteTemplate = useDeleteProjectTemplate();

  if (!template) return null;

  const { id: templateId, name } = template;

  const handleDeleteProjectTemplate = async () => {
    await deleteTemplate.mutateAsync({
      templateId
    });

    createNotification({
      text: "成功移除项目模板",
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      description="此操作不可逆。"
      onOpenChange={onOpenChange}
      title={`确定要删除 ${name} 吗？`}
      confirmKey="confirm"
      onConfirm={handleDeleteProjectTemplate}
    />
  );
};

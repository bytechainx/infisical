import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { TPamAccountTemplateWithCount } from "@app/hooks/api/pam";

type Props = {
  template?: TPamAccountTemplateWithCount;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (templateId: string) => void;
  isDeleting: boolean;
};

export const DeleteTemplateModal = ({
  template,
  isOpen,
  onOpenChange,
  onConfirm,
  isDeleting
}: Props) => {
  const templateName = template?.name ?? "";
  const accountCount = template?.accountCount ?? 0;

  if (accountCount > 0) {
    return (
      <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${templateName}”`}</AlertDialogTitle>
            <AlertDialogDescription>
              此模板正被以下对象使用： {accountCount} 账户{accountCount === 1 ? "" : "s"}。更新{" "}
              {accountCount === 1 ? "它" : "它们"} 以使用其他模板或删除{" "}
              {accountCount === 1 ? "它" : "它们"} 然后才能删除此模板。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>关闭</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`删除“${templateName}”`}
      description="这将永久删除该模板。此操作无法撤销。"
      confirmKey={templateName}
      isPending={isDeleting}
      onConfirm={() => {
        if (template) onConfirm(template.id);
      }}
    />
  );
};

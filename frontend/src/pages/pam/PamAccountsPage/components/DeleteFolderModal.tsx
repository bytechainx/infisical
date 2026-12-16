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

type Props = {
  isOpen: boolean;
  folderName: string;
  accountCount?: number;
  isLoading: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
};

export const DeleteFolderModal = ({
  isOpen,
  folderName,
  accountCount = 0,
  isLoading,
  onConfirm,
  onOpenChange
}: Props) => {
  if (accountCount > 0) {
    return (
      <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${folderName}”`}</AlertDialogTitle>
            <AlertDialogDescription>
              此文件夹包含 {accountCount} 账户{accountCount === 1 ? "" : "s"}。移动或删除 {accountCount === 1 ? "它" : "它们"} 然后才能删除此文件夹。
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
      title={`删除“${folderName}”`}
      description="这将永久删除该文件夹。此操作无法撤销。"
      confirmKey={folderName}
      isPending={isLoading}
      onConfirm={onConfirm}
    />
  );
};

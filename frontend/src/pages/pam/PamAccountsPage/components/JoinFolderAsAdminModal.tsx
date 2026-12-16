import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";

type Props = {
  isOpen: boolean;
  folderName: string;
  isLoading: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
};

export const JoinFolderAsAdminModal = ({
  isOpen,
  folderName,
  isLoading,
  onConfirm,
  onOpenChange
}: Props) => (
  <Dialog open={isOpen} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>以管理员身份加入文件夹</DialogTitle>
      </DialogHeader>
      <div className="grid gap-4">
        <p className="text-sm text-muted">
          您将成为以下对象的管理员：{" "}
          <span className="font-medium text-foreground">{folderName}</span>，并拥有其账户和成员的完全访问权限。您在此文件夹上已持有的任何角色都将被替换。该文件夹的现有管理员将收到通知，且此操作将被记录在审计日志中。
        </p>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="button" variant="pam" isPending={isLoading} onClick={onConfirm}>
            以管理员身份加入
          </Button>
        </DialogFooter>
      </div>
    </DialogContent>
  </Dialog>
);

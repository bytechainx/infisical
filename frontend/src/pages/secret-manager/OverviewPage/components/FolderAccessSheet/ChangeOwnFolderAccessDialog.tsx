import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@app/components/v3";

export type TOwnFolderAccessChange = {
  summary: string;
  apply: () => void;
};

type Props = {
  change: TOwnFolderAccessChange | null;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: (change: TOwnFolderAccessChange) => void;
  folderPath: string;
  environmentName: string;
};

export const ChangeOwnFolderAccessDialog = ({
  change,
  onOpenChange,
  onConfirm,
  folderPath,
  environmentName
}: Props) => (
  <AlertDialog open={Boolean(change)} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>确定要更改您自己的访问权限吗？</AlertDialogTitle>
        <AlertDialogDescription>
          您正在将自己的访问权限更改为{" "}
          <span className="font-mono text-foreground">{folderPath}</span> 于{" "}
          <span className="font-medium text-foreground">{environmentName}</span>. {change?.summary}
        </AlertDialogDescription>
        <AlertDialogDescription>
          只有“完全访问”权限才能授予或撤销此文件夹的访问权限，因此该更改可能导致您无法继续管理此处的访问权限。若发生这种情况，必须由项目管理员或其他拥有“完全访问”权限的人员为您恢复。
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <AlertDialogAction
          variant="warning"
          onClick={() => {
            if (change) onConfirm(change);
          }}
        >
          更改我的访问权限
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

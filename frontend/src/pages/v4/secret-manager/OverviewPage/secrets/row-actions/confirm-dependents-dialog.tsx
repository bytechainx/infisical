import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";

import type { Dependent } from "./references-dialog";

import styles from "./row-actions.module.css";

export function ConfirmDependentsDialog({
  open,
  dependents,
  pending,
  plural,
  onOpenChange,
  onConfirm
}: {
  open: boolean;
  dependents: Dependent[];
  pending?: boolean;
  plural?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent icon="alert" confirmText="保存" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {plural ? "确定要更新这些密钥吗？" : "确定要更新此密钥吗？"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {plural
              ? "有其他密钥引用了这些密钥。保存后将同步更新所有引用处。"
              : "有其他密钥引用了此密钥。保存后将同步更新所有引用处。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className={styles.dependentList}>
          {dependents.map((dependent) => (
            <li key={dependent.id}>
              <code>{dependent.name}</code>
              <span className={styles.muted}>{`${dependent.environment} ${dependent.path}`}</span>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>保存更改</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

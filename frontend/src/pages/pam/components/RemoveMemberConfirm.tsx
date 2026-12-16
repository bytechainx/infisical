import { AlertTriangle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from "@app/components/v3";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  memberName?: string;
  onConfirm: () => void;
};

export const RemoveMemberConfirm = ({ isOpen, onOpenChange, memberName, onConfirm }: Props) => (
  <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogMedia>
          <AlertTriangle />
        </AlertDialogMedia>
        <AlertDialogTitle>确定要移除访问权限吗？</AlertDialogTitle>
        <AlertDialogDescription>
          {memberName ? (
            <>
              <span className="font-medium text-foreground">{memberName}</span> 将失去此访问权限。
            </>
          ) : (
            "此成员将失去此访问权限。"
          )}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>取消</AlertDialogCancel>
        <AlertDialogAction variant="danger" onClick={onConfirm}>
          移除
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

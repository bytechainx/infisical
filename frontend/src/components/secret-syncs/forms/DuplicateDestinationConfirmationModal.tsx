import { AlertTriangleIcon } from "lucide-react";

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
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => void;
  isLoading?: boolean;
  duplicateProjectId?: string;
  isDisabled?: boolean;
};

export const DuplicateDestinationConfirmationModal = ({
  isOpen,
  onOpenChange,
  onConfirm,
  isLoading,
  duplicateProjectId,
  isDisabled
}: Props) => {
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-lg!">
        <AlertDialogHeader>
          <AlertDialogMedia>
            <AlertTriangleIcon className="text-danger" />
          </AlertDialogMedia>
          <AlertDialogTitle>重复的目标配置</AlertDialogTitle>
          <AlertDialogDescription>
            您组织中的另一个密钥同步已配置了相同的目标。{" "}
            <span className={isDisabled ? "text-danger" : ""}>
              {isDisabled
                ? "您的组织不允许重复的目标配置。"
                : "继续操作可能会导致冲突或覆盖现有数据。"}
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-xs text-muted">
          {duplicateProjectId ? (
            <>
              在项目 ID 中发现重复项：{" "}
              <code className="rounded-sm bg-surface-active px-1 py-0.5 text-foreground-secondary">
                {duplicateProjectId}
              </code>
            </>
          ) : (
            "在您组织的另一个项目中发现重复项。"
          )}
        </p>
        {!isDisabled && <p className="text-sm">确定要继续吗？</p>}
        <AlertDialogFooter>
          <AlertDialogCancel isDisabled={isLoading}>
            {isDisabled ? "关闭" : "取消"}
          </AlertDialogCancel>
          {!isDisabled && (
            <AlertDialogAction variant="danger" isDisabled={isLoading} onClick={onConfirm}>
              继续
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

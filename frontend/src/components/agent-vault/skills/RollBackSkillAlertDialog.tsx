import { useRef } from "react";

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

type Props = {
  /** The version to roll back to, or null while closed. */
  version: number | null;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: (version: number) => void;
};

// Radix focuses Cancel when an alert dialog opens, so an Enter meant for the Roll Back button underneath can't publish.
export const RollBackSkillAlertDialog = ({ version, onOpenChange, onConfirm }: Props) => {
  // Kept while the dialog animates closed, so its title doesn't lose the number.
  const shownRef = useRef(version);
  if (version !== null) shownRef.current = version;
  const shown = shownRef.current;

  return (
    <AlertDialog open={version !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>回滚至 v{shown}?</AlertDialogTitle>
          <AlertDialogDescription>
            这将发布副本 v{shown} 作为新的最新版本。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="av"
            onClick={() => {
              if (version !== null) onConfirm(version);
            }}
          >
            回滚
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

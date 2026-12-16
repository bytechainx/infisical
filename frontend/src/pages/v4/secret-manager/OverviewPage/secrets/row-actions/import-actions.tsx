import { useEffect } from "react";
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

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";

import { environmentLabel, Gate } from "../flows/shared";
import { useManagedBlock } from "./permissions";
import { ReorderImportsSheet } from "./reorder-imports-sheet";
import type { RowActionHostProps } from "./types";

export function ImportActions({
  action,
  onClose,
  scope,
  onApply,
  onToast
}: RowActionHostProps<"import">) {
  const blockFor = useManagedBlock(scope.project);
  const importBlock = (
    entry: { environment: string; path: string },
    importAction: ProjectPermissionActions,
    verb: string
  ) =>
    blockFor(
      ProjectPermissionSub.SecretImports,
      importAction,
      { environment: entry.environment, secretPath: entry.path },
      verb
    );
  const resync = action?.action === "resync" ? action.entry : undefined;
  useEffect(() => {
    if (!resync) return;
    const block = importBlock(resync, ProjectPermissionActions.Edit, "resync this secret import");
    if (block) {
      onToast("bad", { title: "重新同步已复制密钥失败", description: block });
      onClose();
      return;
    }
    onApply(
      (current) =>
        current.map((resource) =>
          resource.id === resync.id && resource.kind === "import"
            ? { ...resource, replicationRunning: true, resyncRequestedAt: Date.now() }
            : resource
        ),
      { title: "已开始重新同步复制的密钥" }
    );
    onClose();
  }, [resync]);
  const removing = action?.action === "delete" ? action.entry : undefined;
  const deleteBlock =
    removing && importBlock(removing, ProjectPermissionActions.Delete, "remove this secret import");
  return (
    <>
      <ReorderImportsSheet
        entry={action?.action === "reorder" ? action.entry : undefined}
        onClose={onClose}
      />
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>移除密钥导入</AlertDialogTitle>
            <AlertDialogDescription>
              {`取消关联从 ${removing ? environmentLabel(removing.source.environment) : ""} 导入的密钥。源密钥不受影响。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Gate reason={deleteBlock}>
              <AlertDialogAction
                variant="destructive"
                disabled={Boolean(deleteBlock)}
                onClick={() => {
                  if (!removing) return;
                  onApply((current) => current.filter((resource) => resource.id !== removing.id), {
                    title: "成功移除密钥链接"
                  });
                  onClose();
                }}
              >
                移除
              </AlertDialogAction>
            </Gate>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

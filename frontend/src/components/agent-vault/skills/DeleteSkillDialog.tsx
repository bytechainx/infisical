import { PackageIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { useProject } from "@app/context";
import { useDeleteAgentVaultSkill } from "@app/hooks/api/agentVault";
import { TAgentVaultSkill } from "@app/hooks/api/agentVault/types";

type Props = {
  skill: Pick<TAgentVaultSkill, "id" | "name" | "accessBundles"> | null;
  onOpenChange: (isOpen: boolean) => void;
  onDeleted?: () => void | Promise<void>;
};

export const DeleteSkillDialog = ({ skill, onOpenChange, onDeleted }: Props) => {
  const { projectId } = useProject();
  const deleteSkill = useDeleteAgentVaultSkill(projectId);
  const accessBundles = skill?.accessBundles ?? [];

  const handleDelete = async () => {
    if (!skill) return;
    try {
      await deleteSkill.mutateAsync(skill.id);
    } catch {
      return;
    }
    createNotification({ text: `已删除技能“${skill.name}”`, type: "success" });
    onOpenChange(false);
    await onDeleted?.();
  };

  return (
    <ConfirmationAlertDialog
      isOpen={Boolean(skill)}
      onOpenChange={onOpenChange}
      title={`删除“${skill?.name}”`}
      description={
        accessBundles.length > 0
          ? "删除后会将其从下方的所有访问包中移除，并删除所有版本。此操作无法撤销。"
          : "此技能未包含在任何访问包中。其所有版本都将被删除。此操作无法撤销。"
      }
      confirmKey={skill?.name ?? ""}
      isPending={deleteSkill.isPending}
      onConfirm={handleDelete}
    >
      {accessBundles.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">
            使用方 {accessBundles.length} 访问权限包{accessBundles.length === 1 ? "" : "s"}
          </p>
          <ul className="flex max-h-48 thin-scrollbar flex-col gap-2 overflow-y-auto rounded-md border border-border bg-container/50 p-3">
            {accessBundles.map((bundle) => (
              <li key={bundle.id} className="flex items-center gap-2 text-sm">
                <PackageIcon className="size-3.5 shrink-0 text-muted" />
                <span className="truncate">{bundle.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ConfirmationAlertDialog>
  );
};

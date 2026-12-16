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

import { ActorType } from "@app/hooks/api/auditLogs/enums";

import { useV4Adapter } from "../../data/adapters";
import { accessLinks } from "../links";
import { failed, saved } from "../toast";
import { accessThe } from "./product";
import { useProjectScope } from "./scope";

export type AssumeTarget = { id: string; type: ActorType.USER | ActorType.IDENTITY };

export const AssumePrivilegesDialog = ({
  projectId,
  target,
  onOpenChange
}: {
  projectId: string;
  target?: AssumeTarget;
  onOpenChange: (open: boolean) => void;
}) => {
  const scope = useProjectScope();
  const assume = useV4Adapter("access").useAssumeProjectPrivileges();
  const noun = target?.type === ActorType.IDENTITY ? "machine identity" : "user";
  const confirm = async () => {
    if (!target) return;
    try {
      await assume.mutateAsync({ actorId: target.id, actorType: target.type, projectId });
      saved(`${noun === "user" ? "User" : "Machine identity"} privilege assumption has started`);
      onOpenChange(false);
      window.location.assign(accessLinks.project(scope));
    } catch (error) {
      failed("Failed to assume privileges", error);
    }
  };
  return (
    <AlertDialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="neutral" confirmText="假设">
        <AlertDialogHeader>
          <AlertDialogTitle>{`获取此 ${noun} 的权限`}</AlertDialogTitle>
          <AlertDialogDescription>
            {`您的权限将在一小时内变为此 ${noun} 的权限。`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="accent"
            onClick={(event) => {
              event.preventDefault();
              confirm();
            }}
          >
            临时提权
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const RemoveMemberDialog = ({
  name,
  onOpenChange,
  onConfirm
}: {
  name?: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) => {
  const scope = useProjectScope();
  return (
    <AlertDialog open={Boolean(name)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="移除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`从 ${accessThe(scope.projectType)} 中移除 ${name ?? "this user"}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            他们将失去此成员身份授予的访问权限。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            移除用户
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

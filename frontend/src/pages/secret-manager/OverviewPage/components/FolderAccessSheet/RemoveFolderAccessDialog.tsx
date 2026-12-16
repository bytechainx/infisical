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

import { FOLDER_ROLE_TIER_LABELS } from "./folder-access.const";
import {
  formatExpirationTime,
  formatExpiryFull,
  grantStateOf,
  TFolderAccessActor
} from "./folder-access.utils";

type Props = {
  actor: TFolderAccessActor | null;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: (actor: TFolderAccessActor) => void;
  isPending: boolean;
  folderPath: string;
  environmentName: string;
  // callers that do not load the member's project roles cannot tell an override from a plain grant
  isRoleContextKnown?: boolean;
  isSelf?: boolean;
};

export const RemoveFolderAccessDialog = ({
  actor,
  onOpenChange,
  onConfirm,
  isPending,
  folderPath,
  environmentName,
  isRoleContextKnown = true,
  isSelf = false
}: Props) => {
  const isOpen = Boolean(actor);

  const tierLabel = actor?.access ? FOLDER_ROLE_TIER_LABELS[actor.access.permission] : null;
  // roles only lists the roles that grant access here, so a non-empty list means this grant overrides
  // access the member would keep without it
  const isOverride = Boolean(actor?.roles.length);
  const roleNames = actor?.roles.map((role) => role.name).join(", ");
  const actorKind = actor?.type === "identity" ? "identity" : "user";
  const grantState = grantStateOf(actor?.access ?? null);
  const endTime = actor?.access?.temporaryAccessEndTime;
  const expiry = endTime ? formatExpirationTime(endTime, Date.now()) : null;
  const isExpired = grantState === "expired";
  const isTemporary = grantState === "temporary";
  const isRecursive = Boolean(actor?.access?.isPermissionRecursive);
  const inheritedAccess = actor?.inheritedAccess ?? null;
  const inheritedTierLabel = inheritedAccess
    ? FOLDER_ROLE_TIER_LABELS[inheritedAccess.permission]
    : null;
  const noun = isOverride ? "Override" : "Access";

  const title = (() => {
    if (isExpired) return "Clear Expired Access";
    if (isTemporary) return `End Temporary ${noun}`;
    return isOverride ? "Remove Access Override" : "Remove Folder Access";
  })();
  const confirmLabel = (() => {
    if (isExpired) return "Clear Access";
    if (isTemporary) return `End ${noun}`;
    return isOverride ? "Remove Override" : "Remove Access";
  })();
  const confirmVariant = (() => {
    if (isExpired) return "outline" as const;
    return isOverride ? ("warning" as const) : ("danger" as const);
  })();

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {isExpired && expiry && (
            <AlertDialogDescription>
              此 {tierLabel} 授权给{" "}
              <span className="font-medium text-foreground">{actor?.name}</span> 过期于{" "}
              {formatExpiryFull(expiry.expiresAt)} 且不再适用于{" "}
              <span className="font-mono text-foreground">{folderPath}</span>。清除该项不会更改其访问权限。
            </AlertDialogDescription>
          )}
          {!isExpired && inheritedAccess && (
            <AlertDialogDescription>
              该 {actorKind} <span className="font-medium text-foreground">{actor?.name}</span>{" "}
              将回退至{" "}
              <span className="font-medium text-foreground">{inheritedTierLabel}</span>，继承自 <span className="font-mono text-foreground">{inheritedAccess.secretPath}</span>，位于 <span className="font-mono text-foreground">{folderPath}</span> 于{" "}
              {environmentName}.{tierLabel ? `此 ${tierLabel} 授权` : "此授权"} 当前在此处替换了它，因此移除它可能会扩大或缩小其访问权限。
            </AlertDialogDescription>
          )}
          {!isExpired && !inheritedAccess && isOverride && (
            <AlertDialogDescription>
              该 {actorKind} <span className="font-medium text-foreground">{actor?.name}</span>{" "}
              将回退至其{" "}
              <span className="font-medium text-foreground">{roleNames}</span> 项目角色位于{" "}
              <span className="font-mono text-foreground">{folderPath}</span> 于 {environmentName}.
              {tierLabel ? `此 ${tierLabel} 覆盖` : "此覆盖"} 当前在此处替换了该角色，因此移除它可能会扩大或缩小其访问权限。
            </AlertDialogDescription>
          )}
          {!isExpired && !inheritedAccess && isRoleContextKnown && !isOverride && (
            <AlertDialogDescription>
              该 {actorKind} <span className="font-medium text-foreground">{actor?.name}</span>{" "}
              将无法再访问 <span className="font-mono text-foreground">{folderPath}</span> 于{" "}
              {environmentName}。没有任何项目角色授予其访问此文件夹的权限。
            </AlertDialogDescription>
          )}
          {!isExpired && !inheritedAccess && !isRoleContextKnown && (
            <AlertDialogDescription>
              该 {actorKind} <span className="font-medium text-foreground">{actor?.name}</span>{" "}
              将回退至其在此位置的项目角色权限：{" "}
              <span className="font-mono text-foreground">{folderPath}</span> 于 {environmentName}.
              {tierLabel ? `此 ${tierLabel} 授权` : "此授权"} 当前在此处替换了这些权限，因此移除它可能会更改其访问权限。
            </AlertDialogDescription>
          )}
          {!isExpired && isRecursive && !inheritedAccess && (
            <AlertDialogDescription>
              此访问权限同样适用于以下文件夹的子文件夹：{" "}
              <span className="font-mono text-foreground">{folderPath}</span>。移除后，他们在这些子文件夹中的权限也将恢复为其项目角色，除非在子文件夹本身另行设置了角色。
            </AlertDialogDescription>
          )}
          {!isExpired && isRecursive && inheritedAccess && (
            <AlertDialogDescription>
              此访问权限同样适用于以下文件夹的子文件夹：{" "}
              <span className="font-mono text-foreground">{folderPath}</span>。移除后将使他们恢复为 <span className="font-medium text-foreground">{inheritedTierLabel}</span> 来自{" "}
              <span className="font-mono text-foreground">{inheritedAccess.secretPath}</span> 在这些子文件夹中也生效，除非在子文件夹本身上单独设置了角色。
            </AlertDialogDescription>
          )}
          {isTemporary && expiry && (
            <AlertDialogDescription>
              否则它将在 {expiry.value}，位于 {formatExpiryFull(expiry.expiresAt)}.
            </AlertDialogDescription>
          )}
          {!isExpired && isSelf && (
            <AlertDialogDescription>
              这是您自己的访问权限。移除它可能会导致您无法管理对此文件夹的访问。
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant={confirmVariant}
            isPending={isPending}
            onClick={(e) => {
              e.preventDefault();
              if (actor) onConfirm(actor);
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

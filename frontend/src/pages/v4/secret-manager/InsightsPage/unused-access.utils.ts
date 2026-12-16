import { SecretFolderRole } from "@app/hooks/api/folderAccess/types";
import {
  type TUnusedAccessPaths,
  UnusedAccessActorType
} from "@app/hooks/api/secretInsights/types";

export const ACTOR_TYPE: Record<
  UnusedAccessActorType,
  { icon: "user" | "machine"; label: string }
> = {
  [UnusedAccessActorType.User]: { icon: "user", label: "用户" },
  [UnusedAccessActorType.Identity]: {
    icon: "machine",
    label: "机器身份"
  }
};

const FOLDER_ROLE_LABELS: Record<SecretFolderRole, string> = {
  [SecretFolderRole.List]: "List",
  [SecretFolderRole.Read]: "Read",
  [SecretFolderRole.Edit]: "Edit",
  [SecretFolderRole.Manage]: "Manage",
  [SecretFolderRole.FullAccess]: "Full Access"
};

export const accessPathLabels = (
  { roles, additionalPrivileges, groups, folderAccess }: TUnusedAccessPaths,
  environmentName: (slug: string) => string
) => [
  ...roles.map((role) => ({
    key: `role:${role.slug}:${role.id ?? ""}`,
    label: `角色：${role.name}`
  })),
  ...additionalPrivileges.map((privilege) => ({
    key: `privilege:${privilege.id}`,
    label: `权限：${privilege.name}`
  })),
  ...groups.map((group) => ({
    key: `group:${group.id}`,
    label: group.roles.length
      ? `用户组：${group.name} (${group.roles.map((role) => role.name).join(", ")})`
      : `用户组：${group.name}`
  })),
  ...folderAccess.map((access) => ({
    key: `folder:${access.id}`,
    label: `文件夹：${environmentName(access.environment)} ${access.secretPath} (${FOLDER_ROLE_LABELS[access.role] ?? access.role})`
  }))
];

// Only reads 0 or 100 when it is exactly that.
export const unusedSharePercent = (unusedSecretCount: number, accessibleSecretCount: number) => {
  if (unusedSecretCount >= accessibleSecretCount) return 100;
  return Math.min(
    99,
    Math.max(1, Math.round((unusedSecretCount / Math.max(1, accessibleSecretCount)) * 100))
  );
};

export const unusedShareTone = (percent: number) => {
  if (percent >= 75) return "bad" as const;
  if (percent >= 25) return "warn" as const;
  return "ok" as const;
};

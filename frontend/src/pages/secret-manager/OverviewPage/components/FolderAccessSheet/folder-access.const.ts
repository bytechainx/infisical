import { SecretFolderRole } from "@app/hooks/api/folderAccess";

export type TFolderRoleTier = {
  value: SecretFolderRole;
  label: string;
  description: string;
};

// ordered least to most privileged; each tier is a superset of the one above it
export const FOLDER_ROLE_TIERS: TFolderRoleTier[] = [
  {
    value: SecretFolderRole.List,
    label: "列表",
    description: "可以查看密钥和导入名称，但无法查看值。"
  },
  {
    value: SecretFolderRole.Read,
    label: "读取",
    description: "可以读取密钥值并生成动态凭据。"
  },
  {
    value: SecretFolderRole.Edit,
    label: "编辑",
    description: "可以添加、编辑和删除密钥。"
  },
  {
    value: SecretFolderRole.Manage,
    label: "管理",
    description: "可以管理密钥轮换、动态密钥和蜜罐令牌。"
  },
  {
    value: SecretFolderRole.FullAccess,
    label: "完全访问",
    description:
      "包含“管理”的所有权限，外加删除该文件夹以及授予或撤销对其访问权限的能力。"
  }
];

export const FOLDER_ROLE_TIER_LABELS: Record<SecretFolderRole, string> = FOLDER_ROLE_TIERS.reduce(
  (acc, tier) => ({ ...acc, [tier.value]: tier.label }),
  {} as Record<SecretFolderRole, string>
);

export const TEMPORARY_RANGE_PRESETS = ["30m", "4h", "1d"];

export const DEFAULT_TEMPORARY_RANGE = "1h";

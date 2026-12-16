import { Project, ProjectType } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole, TOrgRole } from "@app/hooks/api/roles/types";

export enum OrgMembershipRole {
  Admin = "admin",
  Member = "member",
  NoAccess = "no-access"
}

export const isCustomOrgRole = (slug: string) =>
  !Object.values(OrgMembershipRole).includes(slug as OrgMembershipRole);

export const isCustomProjectRole = (slug: string) =>
  !Object.values(ProjectMembershipRole).includes(slug as ProjectMembershipRole);

export const findOrgMembershipRole = (roles: TOrgRole[], roleIdOrSlug: string) =>
  isCustomOrgRole(roleIdOrSlug)
    ? roles.find((r) => r.id === roleIdOrSlug)
    : roles.find((r) => r.slug === roleIdOrSlug);

export const findProjectDefaultRole = <T extends { id: string; slug: string }>(
  roles: T[],
  project?: Pick<Project, "type" | "defaultMembershipRole">
) => {
  if (project?.type !== ProjectType.SecretManager) return undefined;
  const { defaultMembershipRole } = project;
  return isCustomProjectRole(defaultMembershipRole)
    ? roles.find((r) => r.id === defaultMembershipRole)
    : roles.find((r) => r.slug === defaultMembershipRole);
};

// PAM has no externally visible project, so the generic project role copy ("...over a project") does
// not apply. These describe the product roles in PAM's own terms.
export const PAM_PRODUCT_ROLE_OPTIONS = [
  {
    value: ProjectMembershipRole.Admin,
    label: "管理员",
    description:
      "管理账户模板、文件夹和产品访问控制。对单个账户和文件夹的访问权限仍按资源单独授予。"
  },
  {
    value: ProjectMembershipRole.Member,
    label: "成员",
    description: "访问权限仅限于已授予的文件夹和账户。"
  }
];

export const AGENT_VAULT_PRODUCT_ROLE_OPTIONS = [
  {
    value: ProjectMembershipRole.Admin,
    label: "管理员",
    description: "此项目的完整管理访问权限"
  },
  {
    value: ProjectMembershipRole.Member,
    label: "成员",
    description: "使用其获授的访问包创建会话"
  }
];

export const IAC_PRODUCT_ROLE_OPTIONS = [
  {
    value: ProjectMembershipRole.Admin,
    label: "管理员",
    description: "此项目的完整管理访问权限"
  },
  {
    value: ProjectMembershipRole.IacOperator,
    label: "运算符",
    description: "启动、确认和取消运行，并管理 Terraform 变量与状态锁"
  },
  {
    value: ProjectMembershipRole.IacPlanner,
    label: "规划器",
    description: "启动计划并读取其结果，但不应用更改"
  },
  {
    value: ProjectMembershipRole.Viewer,
    label: "查看者",
    description: "读取运行、状态和设置"
  }
];

export const formatProjectRoleName = (role: string, customRoleName?: string) => {
  switch (role) {
    case ProjectMembershipRole.Admin:
      return "Admin";
    case ProjectMembershipRole.Member:
      return "Member";
    case ProjectMembershipRole.Viewer:
      return "Viewer";
    case ProjectMembershipRole.NoAccess:
      return "No Access";
    case ProjectMembershipRole.Custom:
      return customRoleName ?? role;
    case ProjectMembershipRole.KmsCryptographicOperator:
      return "Cryptographic Operator";
    case ProjectMembershipRole.IacOperator:
      return "Operator";
    case ProjectMembershipRole.IacPlanner:
      return "Planner";
    default:
      return role;
  }
};

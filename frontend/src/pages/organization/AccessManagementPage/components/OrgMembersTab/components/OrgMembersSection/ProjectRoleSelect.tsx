import { Combobox } from "@app/components/v3";
import { AGENT_VAULT_PRODUCT_ROLE_OPTIONS } from "@app/helpers/roles";
import { useGetProjectRoles } from "@app/hooks/api";
import { ProjectType } from "@app/hooks/api/projects/types";

export type TProjectRoleOption = {
  slug: string;
  name: string;
  description?: string;
};

export const DEFAULT_PROJECT_ROLE: TProjectRoleOption = { slug: "member", name: "Member" };

// Mirrors the backend's getPredefinedRoles: type-tagged roles are only valid for
// projects of that type.
const PREDEFINED_PROJECT_ROLES: (TProjectRoleOption & { type?: ProjectType })[] = [
  { slug: "admin", name: "Admin", description: "项目的完整管理访问权限" },
  { slug: "member", name: "Member", description: "项目中的受限读写角色" },
  {
    slug: "cryptographic-operator",
    name: "Cryptographic Operator",
    description: "在项目中执行加密和签名等密码学操作",
    type: ProjectType.KMS
  },
  { slug: "viewer", name: "Viewer", description: "项目中的只读角色" },
  { slug: "no-access", name: "No Access", description: "无权访问项目中的任何资源" }
];

const getBuiltInProjectRoles = (productType?: ProjectType) =>
  PREDEFINED_PROJECT_ROLES.filter((role) => !role.type || role.type === productType);

export const CERT_MANAGER_ROLES = [
  {
    slug: "admin",
    name: "Admin",
    description: "对证书管理器的完全管理权限"
  },
  {
    slug: "member",
    name: "Member",
    description: "访问范围限定为其已被添加到的应用程序和代码签名者"
  }
];

export const AGENT_VAULT_ROLES = AGENT_VAULT_PRODUCT_ROLE_OPTIONS.map(
  ({ value, label, description }) => ({ slug: value, name: label, description })
);

export const PAM_ROLES = [
  {
    slug: "admin",
    name: "Admin",
    description: "对特权访问管理器的完全管理权限"
  },
  {
    slug: "member",
    name: "Member",
    description: "访问范围限定为其已被添加到的文件夹和账户"
  }
];

export const getSingleSelectedProjectId = (selectedProjects: { id: string }[]) =>
  selectedProjects.length === 1 ? selectedProjects[0].id : undefined;

type Props = {
  inputId?: string;
  value?: TProjectRoleOption | null;
  onChange: (value: TProjectRoleOption | null) => void;
  isError?: boolean;
  selectedProjects: { id: string }[];
  fixedRoles?: TProjectRoleOption[];
  productType?: ProjectType;
};

// Shared by AddOrgMemberModal and AddSubOrgMemberModal: with fixed roles (singleton
// products) use those; with exactly one project selected offer that project's real
// roles (custom + type-filtered predefined); otherwise the built-in roles valid for
// the selected product type.
export const ProjectRoleSelect = ({
  inputId,
  value,
  onChange,
  isError,
  selectedProjects,
  fixedRoles,
  productType
}: Props) => {
  const singleSelectedProjectId = getSingleSelectedProjectId(selectedProjects);
  const { data: fetchedProjectRoles, isPending: isProjectRolesLoading } = useGetProjectRoles(
    singleSelectedProjectId ?? ""
  );

  const projectRoles: TProjectRoleOption[] =
    fixedRoles ??
    (fetchedProjectRoles?.length
      ? fetchedProjectRoles.map((role) => ({
          slug: role.slug,
          name: role.name,
          description: role.description ?? undefined
        }))
      : getBuiltInProjectRoles(productType));

  return (
    <Combobox
      id={inputId}
      isDisabled={!fixedRoles && selectedProjects.length === 0}
      isLoading={Boolean(singleSelectedProjectId) && isProjectRolesLoading}
      value={value}
      onValueChange={onChange}
      options={projectRoles}
      getOptionValue={(option) => option.slug}
      getOptionLabel={(option) => option.name}
      getOptionKeywords={(option) => (option.description ? [option.description] : [])}
      placeholder="选择角色..."
      searchPlaceholder="搜索角色..."
      searchAriaLabel="Search project roles"
      emptyMessage="未找到项目角色。"
      isError={isError}
      modal
      renderOption={(option) => (
        <div className="min-w-0">
          <p className="truncate">{option.name}</p>
          {option.description ? (
            <p className="text-xs leading-4 break-words whitespace-normal text-muted">
              {option.description}
            </p>
          ) : (
            <p className="text-xs leading-4 text-muted/65">暂无描述</p>
          )}
        </div>
      )}
    />
  );
};

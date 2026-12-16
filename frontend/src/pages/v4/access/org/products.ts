import {
  AGENT_VAULT_PRODUCT_ROLE_OPTIONS,
  IAC_PRODUCT_ROLE_OPTIONS,
  PAM_PRODUCT_ROLE_OPTIONS
} from "@app/helpers/roles";
import { ProjectType } from "@app/hooks/api/projects/types";

import { useV4Adapter } from "../../data/adapters";
import { useOrgId } from "../permissions";

export type RoleOption = { value: string; label: string; description?: string };

export type Product = {
  type: ProjectType;
  isSingleton: boolean;
  roles?: readonly RoleOption[];
  // The product's projects define their own roles, so one selected project offers those instead of `roles`.
  hasCustomRoles?: boolean;
};

const CERT_MANAGER_ROLES: RoleOption[] = [
  {
    value: "admin",
    label: "管理员",
    description: "对证书管理的完全管理权限"
  },
  {
    value: "member",
    label: "成员",
    description: "仅限已添加它们的应用和代码签名者"
  }
];

export const PRODUCTS: Product[] = [
  { type: ProjectType.SecretManager, isSingleton: false },
  { type: ProjectType.CertificateManager, isSingleton: true, roles: CERT_MANAGER_ROLES },
  { type: ProjectType.KMS, isSingleton: false },
  { type: ProjectType.SecretScanning, isSingleton: false },
  { type: ProjectType.PAM, isSingleton: true, roles: PAM_PRODUCT_ROLE_OPTIONS },
  { type: ProjectType.AgentVault, isSingleton: false, roles: AGENT_VAULT_PRODUCT_ROLE_OPTIONS },
  {
    type: ProjectType.InfraManager,
    isSingleton: false,
    roles: IAC_PRODUCT_ROLE_OPTIONS,
    hasCustomRoles: true
  }
];

export const builtInProjectRoles = (type?: ProjectType): RoleOption[] => [
  { value: "admin", label: "管理员", description: "项目的完整管理访问权限" },
  { value: "member", label: "成员", description: "受限的读写访问权限" },
  ...(type === ProjectType.KMS
    ? [
        {
          value: "cryptographic-operator",
          label: "加密操作员",
          description: "加密和签名等加密操作"
        }
      ]
    : []),
  { value: "viewer", label: "查看者", description: "只读访问权限" },
  {
    value: "no-access",
    label: "无访问权限",
    description: "无权访问项目资源"
  }
];

const SINGLE_PROJECT_PRODUCTS: string[] = [
  ProjectType.CertificateManager,
  ProjectType.SecretScanning,
  ProjectType.PAM
];

// Legacy orgs can still hold several Certificate Management or Secret Scanning projects, so a membership
// is named by its product only while the org has one of them.
export const useIsNamedByProduct = () => {
  const orgId = useOrgId();
  const { data: certManager } = useV4Adapter("certificates").useInstanceState(orgId);
  const { data: secretScanning } = useV4Adapter("secretScanning").useInstanceState(orgId);
  return (type: string) => {
    if (!SINGLE_PROJECT_PRODUCTS.includes(type)) return false;
    if (type === ProjectType.CertificateManager) return certManager?.isMultiInstance === false;
    if (type === ProjectType.SecretScanning) return secretScanning?.isMultiInstance === false;
    return true;
  };
};

import { useEffect, useMemo } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Info } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Combobox,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { getProjectLucideIcon, getProjectTitle } from "@app/helpers/project";
import { useGetUserProjects } from "@app/hooks/api";
import { ProjectType, ProjectVersion } from "@app/hooks/api/projects/types";

import {
  AGENT_VAULT_ROLES,
  CERT_MANAGER_ROLES,
  DEFAULT_PROJECT_ROLE,
  getSingleSelectedProjectId,
  PAM_ROLES,
  ProjectRoleSelect
} from "./ProjectRoleSelect";

type ProductDefinition = {
  type: ProjectType;
  name: string;
  isSingleton: boolean;
  roles?: { slug: string; name: string; description: string }[];
};

// Names come from the shared getProjectTitle util so the select matches the Projects pages.
export const PRODUCT_DEFINITIONS: ProductDefinition[] = [
  {
    type: ProjectType.SecretManager,
    name: getProjectTitle(ProjectType.SecretManager),
    isSingleton: false
  },
  {
    type: ProjectType.CertificateManager,
    name: getProjectTitle(ProjectType.CertificateManager),
    isSingleton: true,
    roles: CERT_MANAGER_ROLES
  },
  { type: ProjectType.KMS, name: getProjectTitle(ProjectType.KMS), isSingleton: false },
  {
    type: ProjectType.SecretScanning,
    name: getProjectTitle(ProjectType.SecretScanning),
    isSingleton: false
  },
  {
    type: ProjectType.PAM,
    name: getProjectTitle(ProjectType.PAM),
    isSingleton: true,
    roles: PAM_ROLES
  },
  {
    type: ProjectType.AgentVault,
    name: getProjectTitle(ProjectType.AgentVault),
    isSingleton: false,
    roles: AGENT_VAULT_ROLES
  }
];

const NONE_PRODUCT_VALUE = "none";

export const projectAssignmentSchema = z.object({
  product: z
    .object({
      type: z.nativeEnum(ProjectType),
      name: z.string(),
      isSingleton: z.boolean(),
      roles: z
        .object({
          slug: z.string(),
          name: z.string(),
          description: z.string()
        })
        .array()
        .optional()
    })
    .nullish(),
  projects: z
    .array(
      z.object({
        name: z.string(),
        id: z.string(),
        slug: z.string(),
        version: z.nativeEnum(ProjectVersion),
        type: z.nativeEnum(ProjectType).optional()
      })
    )
    .default([]),
  projectRole: z
    .object({
      slug: z.string().min(1),
      name: z.string().min(1)
    })
    .default(DEFAULT_PROJECT_ROLE)
});

export type TProjectAssignmentFields = z.infer<typeof projectAssignmentSchema>;

type TTargetProject = {
  id: string;
  name: string;
  version: ProjectVersion;
  type?: ProjectType | string;
};

// Resolves which projects the submitted users should be added to: the product's single
// project for singleton products, the selected projects otherwise. Returns null (after
// notifying) when a selected project is on an incompatible version.
export const resolveTargetProjects = (
  product: TProjectAssignmentFields["product"],
  selectedProjects: TTargetProject[],
  allProjects: TTargetProject[] | undefined
): TTargetProject[] | null => {
  if (product?.isSingleton) {
    const singletonProject = allProjects?.find((p) => p.type === product.type);
    return singletonProject ? [singletonProject] : [];
  }

  if (!product) return [];

  const incompatibleProject = selectedProjects.find((p) => p.version !== ProjectVersion.V3);
  if (incompatibleProject) {
    createNotification({
      type: "error",
      text: `无法将用户添加到项目“${incompatibleProject.name}”，因为该项目不兼容。请升级该项目。`
    });
    return null;
  }

  return selectedProjects;
};

export const ProjectAssignmentFields = () => {
  const { control, setValue } = useFormContext<TProjectAssignmentFields>();

  const { data: rawProjects, isPending: isProjectsLoading } = useGetUserProjects({
    includeRoles: true
  });

  const availableProducts = useMemo(
    () => PRODUCT_DEFINITIONS.filter((def) => rawProjects?.some((p) => p.type === def.type)),
    [rawProjects]
  );

  const selectedProduct = useWatch({ control, name: "product" });
  const isSingletonProduct = Boolean(selectedProduct?.isSingleton);

  const productProjects = useMemo(() => {
    if (!rawProjects || !selectedProduct || selectedProduct.isSingleton) return [];
    return rawProjects.filter((p) => p.type === selectedProduct.type);
  }, [rawProjects, selectedProduct]);

  const selectedProjects = useWatch({ control, name: "projects" }) ?? [];
  const singleSelectedProjectId = getSingleSelectedProjectId(selectedProjects);

  useEffect(() => {
    setValue("projectRole", DEFAULT_PROJECT_ROLE);
  }, [singleSelectedProjectId, selectedProduct?.type, setValue]);

  return (
    <>
      <Controller
        control={control}
        name="product"
        render={({ field: { value, onChange }, fieldState: { error } }) => {
          const handleProductChange = (productType: string) => {
            const product =
              productType === NONE_PRODUCT_VALUE
                ? undefined
                : availableProducts.find((option) => option.type === productType);
            onChange(product);
            setValue("projects", []);
            setValue("projectRole", DEFAULT_PROJECT_ROLE);
          };

          return (
            <Field>
              <FieldLabel htmlFor="assign-users-product" className="flex items-center gap-1.5">
                将用户分配到产品
                <span className="text-xs font-normal text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Info className="size-3 text-muted" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-md">
                    选择要向用户授予访问权限的产品。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                value={value?.type ?? NONE_PRODUCT_VALUE}
                onValueChange={handleProductChange}
                disabled={isProjectsLoading}
              >
                <SelectTrigger
                  id="assign-users-product"
                  className="w-full"
                  isError={Boolean(error?.message)}
                >
                  <SelectValue placeholder="选择产品..." />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectItem value={NONE_PRODUCT_VALUE}>无</SelectItem>
                  {availableProducts.map((product) => {
                    const Icon = getProjectLucideIcon(product.type);
                    return (
                      <SelectItem key={product.type} value={product.type}>
                        <span className="flex items-center gap-2">
                          <Icon />
                          {product.name}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <FieldError>{error?.message}</FieldError>
            </Field>
          );
        }}
      />

      {selectedProduct && !isSingletonProduct && (
        <Controller
          control={control}
          name="projects"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="assign-users-projects" className="flex items-center gap-1.5">
                将用户分配到项目
                <span className="text-xs font-normal text-muted">（可选）</span>
              </FieldLabel>
              <Combobox
                id="assign-users-projects"
                multiple
                value={value}
                onValueChange={onChange}
                isLoading={isProjectsLoading}
                getOptionLabel={(project) => project.name}
                getOptionValue={(project) => project.id}
                options={productProjects}
                placeholder="选择项目..."
                searchPlaceholder="搜索项目..."
                searchAriaLabel="Search projects"
                clearAriaLabel="Clear all projects"
                isError={Boolean(error?.message)}
                modal
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      )}

      {selectedProduct && (
        <Controller
          control={control}
          name="projectRole"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor="assign-users-project-role" className="flex items-center gap-1.5">
                {isSingletonProduct ? "产品角色" : "项目角色"}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Info className="size-3 text-muted" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-md whitespace-pre-line">
                    {isSingletonProduct ? (
                      "选择要为此产品中的用户分配的角色。"
                    ) : (
                      <>
                        选择要为所选项目中的用户分配的角色。
                        <br />
                        <br />
                        选择多个项目时，仅可选择内置角色。
                        <br />
                        <br />
                        邀请用户后，您可以将其分配到其他项目。
                      </>
                    )}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <ProjectRoleSelect
                inputId="assign-users-project-role"
                value={value}
                onChange={onChange}
                isError={Boolean(error)}
                selectedProjects={selectedProjects}
                fixedRoles={selectedProduct?.roles}
                productType={selectedProduct?.type}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      )}
    </>
  );
};

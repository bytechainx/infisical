import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon, Plus, Save, Trash2 } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  OrgIcon,
  ProjectIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { OrgPermissionActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useDebounce } from "@app/hooks";
import { useSearchOrgIdentityMemberships } from "@app/hooks/api";
import {
  TProjectTemplate,
  TProjectTemplateIdentity,
  TProjectTemplateProjectManagedIdentity,
  useUpdateProjectTemplate
} from "@app/hooks/api/projectTemplates";

type Props = {
  projectTemplate: TProjectTemplate;
};

const formSchema = z.object({
  identities: z
    .object({
      identityId: z.string().uuid(),
      identityName: z.string(),
      roles: z.array(z.string()).min(1, "至少需要一个角色")
    })
    .array(),
  projectManagedIdentities: z
    .object({
      name: z.string().trim().min(1),
      roles: z.array(z.string()).min(1, "至少需要一个角色")
    })
    .array()
});

type TFormSchema = z.infer<typeof formSchema>;

const addOrgIdentityFormSchema = z.object({
  selectedIdentity: z.object({
    id: z.string().uuid(),
    name: z.string()
  }),
  roles: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string()
      })
    )
    .min(1, "请至少选择一个角色")
});

type TAddOrgIdentityForm = z.infer<typeof addOrgIdentityFormSchema>;

const addProjectIdentityFormSchema = z.object({
  name: z.string().trim().min(1, "名称为必填项"),
  roles: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string()
      })
    )
    .min(1, "请至少选择一个角色")
});

type TAddProjectIdentityForm = z.infer<typeof addProjectIdentityFormSchema>;

enum AddIdentityType {
  CreateNew,
  AssignExisting
}

export const ProjectTemplateIdentitiesSection = ({ projectTemplate }: Props) => {
  const { currentOrg } = useOrganization();

  const [isAddIdentityModalOpen, setIsAddIdentityModalOpen] = useState(false);

  const [addMachineIdentityType, setAddMachineIdentityType] = useState<AddIdentityType>(
    AddIdentityType.CreateNew
  );

  const [identitySearchInput, setIdentitySearchInput] = useState("");
  const [debouncedIdentitySearch] = useDebounce(identitySearchInput, 300);

  const { data: searchedIdentitiesResponse, isPending: isSearchingIdentities } =
    useSearchOrgIdentityMemberships({
      orgId: currentOrg.id,
      limit: 100,
      search: debouncedIdentitySearch ? { name: { $contains: debouncedIdentitySearch } } : {}
    });
  const searchedIdentities = searchedIdentitiesResponse
    ? searchedIdentitiesResponse.identities.map((v) => v.identity)
    : [];

  const {
    control,
    handleSubmit,
    formState: { isDirty, errors },
    reset,
    watch
  } = useForm<TFormSchema>({
    defaultValues: {
      identities: (projectTemplate.identities || []) as TProjectTemplateIdentity[],
      projectManagedIdentities: (projectTemplate.projectManagedIdentities ||
        []) as TProjectTemplateProjectManagedIdentity[]
    },
    resolver: zodResolver(formSchema)
  });

  const {
    fields: identities,
    remove: removeIdentity,
    append: appendIdentity
  } = useFieldArray({ control, name: "identities" });

  const {
    fields: projectManagedIdentities,
    remove: removeProjectManagedIdentity,
    append: appendProjectManagedIdentity
  } = useFieldArray({ control, name: "projectManagedIdentities" });

  const updateProjectTemplate = useUpdateProjectTemplate();

  const onFormSubmit = async (form: TFormSchema) => {
    await updateProjectTemplate.mutateAsync({
      identities: form.identities.length > 0 ? form.identities : null,
      projectManagedIdentities:
        form.projectManagedIdentities.length > 0 ? form.projectManagedIdentities : null,
      templateId: projectTemplate.id
    });

    reset({
      identities: form.identities,
      projectManagedIdentities: form.projectManagedIdentities
    });

    createNotification({
      text: "项目模板身份更新成功",
      type: "success"
    });
  };

  const handleDiscard = () => {
    reset({
      identities: (projectTemplate.identities || []) as TProjectTemplateIdentity[],
      projectManagedIdentities: (projectTemplate.projectManagedIdentities ||
        []) as TProjectTemplateProjectManagedIdentity[]
    });
  };

  const availableRoles = useMemo(() => {
    const predefinedRoles = [
      { slug: "admin", name: "Admin" },
      { slug: "member", name: "Member" },
      { slug: "viewer", name: "Viewer" },
      { slug: "no-access", name: "No Access" }
    ];

    const customRoles = projectTemplate.roles
      .filter((role) => !["admin", "member", "viewer", "no-access", "custom"].includes(role.slug))
      .map((role) => ({ slug: role.slug, name: role.name }));

    return [...predefinedRoles, ...customRoles];
  }, [projectTemplate.roles]);

  const currentIdentities = watch("identities");
  const availableOrgIdentities = useMemo(() => {
    const addedIdentityIds = new Set(currentIdentities.map((i) => i.identityId));
    return searchedIdentities
      .filter((identity) => !addedIdentityIds.has(identity.id))
      .map((identity) => ({
        id: identity.id,
        name: identity.name
      }));
  }, [searchedIdentities, currentIdentities]);

  const {
    control: addOrgIdentityControl,
    handleSubmit: handleAddOrgIdentitySubmit,
    reset: resetAddOrgIdentityForm,
    watch: watchAddOrgIdentity,
    formState: { errors: addOrgIdentityErrors }
  } = useForm<TAddOrgIdentityForm>({
    resolver: zodResolver(addOrgIdentityFormSchema),
    defaultValues: {
      roles: []
    }
  });

  const selectedOrgIdentity = watchAddOrgIdentity("selectedIdentity");
  const selectedOrgRolesInModal = watchAddOrgIdentity("roles");

  const handleAddOrgIdentity = (form: TAddOrgIdentityForm) => {
    appendIdentity({
      identityId: form.selectedIdentity.id,
      identityName: form.selectedIdentity.name,
      roles: form.roles.map((r) => r.slug)
    });
    resetAddOrgIdentityForm();
    setIdentitySearchInput("");
    setIsAddIdentityModalOpen(false);
  };

  const {
    control: addProjectIdentityControl,
    handleSubmit: handleAddProjectIdentitySubmit,
    reset: resetAddProjectIdentityForm,
    watch: watchAddProjectIdentity,
    formState: { errors: addProjectIdentityErrors }
  } = useForm<TAddProjectIdentityForm>({
    resolver: zodResolver(addProjectIdentityFormSchema),
    defaultValues: {
      name: "",
      roles: []
    }
  });

  const projectIdentityName = watchAddProjectIdentity("name");
  const selectedProjectRolesInModal = watchAddProjectIdentity("roles");

  const handleAddProjectIdentity = (form: TAddProjectIdentityForm) => {
    appendProjectManagedIdentity({
      name: form.name,
      roles: form.roles.map((r) => r.slug)
    });
    resetAddProjectIdentityForm();
    setIsAddIdentityModalOpen(false);
  };

  const handleCloseAddIdentityModal = () => {
    resetAddOrgIdentityForm();
    resetAddProjectIdentityForm();
    setIdentitySearchInput("");
    setIsAddIdentityModalOpen(false);
  };

  const allIdentitiesForTable = useMemo(() => {
    const orgManaged = identities.map((identity, index) => ({
      type: "org" as const,
      index,
      id: identity.id,
      identityId: identity.identityId,
      name: identity.identityName,
      roles: currentIdentities[index]?.roles || []
    }));

    const projectManaged = projectManagedIdentities.map((identity, index) => ({
      type: "project" as const,
      index,
      id: identity.id,
      name: identity.name,
      roles: watch(`projectManagedIdentities.${index}.roles`) || []
    }));

    return [...projectManaged, ...orgManaged];
  }, [identities, projectManagedIdentities, currentIdentities, watch]);

  return (
    <>
      <form onSubmit={handleSubmit(onFormSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle>项目机器身份</CardTitle>
            <CardDescription>
              添加将自动加入到基于此模板创建的项目中的机器身份。
            </CardDescription>
            <CardAction>
              <OrgPermissionCan
                I={OrgPermissionActions.Edit}
                a={OrgPermissionSubjects.ProjectTemplates}
              >
                {(isAllowed) => (
                  <div className="flex gap-3">
                    {isAllowed && isDirty && (
                      <>
                        <Button onClick={handleDiscard} variant="ghost" type="button">
                          放弃
                        </Button>
                        <Button type="submit" variant="outline">
                          <Save className="size-4" />
                          保存更改
                        </Button>
                      </>
                    )}
                    <Button
                      onClick={() => setIsAddIdentityModalOpen(true)}
                      variant="project"
                      isDisabled={!isAllowed}
                      type="button"
                    >
                      <Plus className="size-4" />
                      添加机器身份
                    </Button>
                  </div>
                )}
              </OrgPermissionCan>
            </CardAction>
          </CardHeader>
          <CardContent>
            {errors.identities && (
              <span className="my-4 text-sm text-danger">{errors.identities.message}</span>
            )}
            {errors.projectManagedIdentities && (
              <span className="my-4 text-sm text-danger">
                {errors.projectManagedIdentities.message}
              </span>
            )}
            {allIdentitiesForTable.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>身份</TableHead>
                    <TableHead>角色</TableHead>
                    <TableHead className="w-40">管理者</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allIdentitiesForTable.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="py-2">
                        <p className="truncate">
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.name}
                          </span>
                        </p>
                      </TableCell>
                      <TableCell className="py-2">
                        <OrgPermissionCan
                          I={OrgPermissionActions.Edit}
                          a={OrgPermissionSubjects.ProjectTemplates}
                        >
                          {(isAllowed) => (
                            <Controller
                              control={control}
                              name={
                                item.type === "org"
                                  ? `identities.${item.index}.roles`
                                  : `projectManagedIdentities.${item.index}.roles`
                              }
                              render={({ field, fieldState: { error } }) => {
                                const availableRoleSlugs = new Set(
                                  availableRoles.map((r) => r.slug)
                                );
                                const orphanedRoles = field.value
                                  .filter((slug) => !availableRoleSlugs.has(slug))
                                  .map((slug) => ({ slug, name: slug }));
                                const allOptions = [...availableRoles, ...orphanedRoles];

                                const selectedValues = allOptions.filter((role) =>
                                  field.value.includes(role.slug)
                                );

                                return (
                                  <Field className="mb-0 max-w-[786px]">
                                    <Combobox
                                      multiple
                                      isDisabled={!isAllowed}
                                      options={allOptions}
                                      value={selectedValues}
                                      onValueChange={(selected) => {
                                        field.onChange(selected.map((s) => s.slug));
                                      }}
                                      getOptionValue={(option) => option.slug}
                                      getOptionKeywords={(option) => [option.slug]}
                                      getOptionLabel={(option) => option.name}
                                      placeholder="选择角色..."
                                      searchAriaLabel="Search roles"
                                    />
                                    {error?.message && <FieldError>{error.message}</FieldError>}
                                  </Field>
                                );
                              }}
                            />
                          )}
                        </OrgPermissionCan>
                      </TableCell>
                      <TableCell className="py-2">
                        <Badge variant={item.type === "project" ? "project" : "org"}>
                          {item.type === "project" ? <ProjectIcon /> : <OrgIcon />}
                          {item.type === "project" ? "项目" : "组织"}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex justify-end">
                          <OrgPermissionCan
                            I={OrgPermissionActions.Edit}
                            a={OrgPermissionSubjects.ProjectTemplates}
                          >
                            {(isAllowed) => (
                              <IconButton
                                onClick={() => {
                                  if (item.type === "org") {
                                    removeIdentity(item.index);
                                  } else {
                                    removeProjectManagedIdentity(item.index);
                                  }
                                }}
                                variant="ghost-muted"
                                size="xs"
                                aria-label="移除身份"
                                isDisabled={!isAllowed}
                              >
                                <Trash2 className="size-4" />
                              </IconButton>
                            )}
                          </OrgPermissionCan>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Empty className="border border-dashed">
                <EmptyHeader>
                  <EmptyTitle>尚未向此模板分配机器身份</EmptyTitle>
                </EmptyHeader>
              </Empty>
            )}
          </CardContent>
        </Card>
      </form>

      <Dialog open={isAddIdentityModalOpen} onOpenChange={setIsAddIdentityModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>将机器身份添加到模板</DialogTitle>
            <DialogDescription>
              创建新的机器身份或分配现有机器身份
            </DialogDescription>
          </DialogHeader>
          <div className="mb-4 flex items-center justify-center gap-x-2">
            <Tabs
              value={String(addMachineIdentityType)}
              onValueChange={(val) => setAddMachineIdentityType(Number(val) as AddIdentityType)}
              className="w-3/4"
            >
              <TabsList variant="filled" className="w-full">
                <TabsTrigger value={String(AddIdentityType.CreateNew)}>新建</TabsTrigger>
                <TabsTrigger value={String(AddIdentityType.AssignExisting)}>
                  分配已有
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Tooltip>
              <TooltipTrigger asChild>
                <InfoIcon size={16} className="text-muted" />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm" side="right" align="start">
                <p className="mb-2 text-label">
                  您可以通过以下两种方式之一向模板添加机器身份：
                </p>
                <ul className="ml-3.5 flex list-disc flex-col gap-y-4">
                  <li className="text-foreground-secondary">
                    <strong className="font-medium text-foreground">新建</strong> - 定义一个将在基于此模板创建项目时同步创建的新机器身份。
                    <p className="mt-2">
                      对于需要在项目级别管理机器身份认证的自治团队，推荐使用此方式。
                    </p>
                  </li>
                  <li>
                    <strong className="font-medium text-foreground">分配已有</strong> - 从您的组织中分配一个现有的机器身份。
                    <p className="mt-2">
                      对于需要维持集中控制的组织，推荐使用此方式。
                    </p>
                  </li>
                </ul>
              </TooltipContent>
            </Tooltip>
          </div>
          {addMachineIdentityType === AddIdentityType.CreateNew && (
            <form onSubmit={handleAddProjectIdentitySubmit(handleAddProjectIdentity)}>
              <Controller
                control={addProjectIdentityControl}
                name="name"
                render={({ field, fieldState: { error } }) => (
                  <Field className="mb-4">
                    <FieldLabel>名称</FieldLabel>
                    <Input
                      {...field}
                      autoFocus
                      placeholder="机器身份 1"
                      autoComplete="off"
                      name="project-template-identity-name"
                    />
                    {error?.message && <FieldError>{error.message}</FieldError>}
                  </Field>
                )}
              />
              <Controller
                control={addProjectIdentityControl}
                name="roles"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>选择角色</FieldLabel>
                    <Combobox
                      multiple
                      options={availableRoles}
                      value={field.value}
                      onValueChange={field.onChange}
                      getOptionValue={(option) => option.slug}
                      getOptionKeywords={(option) => [option.slug]}
                      getOptionLabel={(option) => option.name}
                      placeholder="选择角色..."
                      searchAriaLabel="Search roles"
                    />
                    {addProjectIdentityErrors.roles?.message && (
                      <FieldError>{addProjectIdentityErrors.roles.message}</FieldError>
                    )}
                  </Field>
                )}
              />
              <DialogFooter className="mt-4">
                <Button type="button" variant="ghost" onClick={handleCloseAddIdentityModal}>
                  取消
                </Button>
                <Button
                  size="sm"
                  type="submit"
                  variant="project"
                  isDisabled={!projectIdentityName || selectedProjectRolesInModal.length === 0}
                >
                  添加到模板
                </Button>
              </DialogFooter>
            </form>
          )}
          {addMachineIdentityType === AddIdentityType.AssignExisting && (
            <form onSubmit={handleAddOrgIdentitySubmit(handleAddOrgIdentity)}>
              <Controller
                control={addOrgIdentityControl}
                name="selectedIdentity"
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel>机器身份</FieldLabel>
                    <Combobox
                      value={value}
                      isClearable={false}
                      onValueChange={onChange}
                      isLoading={isSearchingIdentities}
                      placeholder="选择机器身份..."
                      searchAriaLabel="Search machine identities"
                      autoFocus
                      options={availableOrgIdentities}
                      getOptionValue={(option) => option.id}
                      getOptionLabel={(option) => option.name}
                      onSearchChange={(newValue) => setIdentitySearchInput(newValue)}
                    />
                    {error?.message && <FieldError>{error.message}</FieldError>}
                  </Field>
                )}
              />
              <Controller
                control={addOrgIdentityControl}
                name="roles"
                render={({ field }) => (
                  <Field className="mt-4">
                    <FieldLabel>选择角色</FieldLabel>
                    <Combobox
                      multiple
                      options={availableRoles}
                      value={field.value}
                      onValueChange={field.onChange}
                      getOptionValue={(option) => option.slug}
                      getOptionKeywords={(option) => [option.slug]}
                      getOptionLabel={(option) => option.name}
                      placeholder="选择角色..."
                      searchAriaLabel="Search roles"
                    />
                    {addOrgIdentityErrors.roles?.message && (
                      <FieldError>{addOrgIdentityErrors.roles.message}</FieldError>
                    )}
                  </Field>
                )}
              />
              <DialogFooter className="mt-4">
                <Button type="button" variant="ghost" onClick={handleCloseAddIdentityModal}>
                  取消
                </Button>
                <Button
                  size="sm"
                  type="submit"
                  variant="project"
                  isDisabled={!selectedOrgIdentity || selectedOrgRolesInModal.length === 0}
                >
                  分配到模板
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

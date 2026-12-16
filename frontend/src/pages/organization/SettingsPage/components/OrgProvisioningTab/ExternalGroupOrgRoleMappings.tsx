import { useEffect } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, Plus, Trash2 } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { isCustomOrgRole } from "@app/helpers/roles";
import { useGetOrgRoles } from "@app/hooks/api";
import {
  useGetExternalGroupOrgRoleMappings,
  useUpdateExternalGroupOrgRoleMappings
} from "@app/hooks/api/externalGroupOrgRoleMappings";

const formSchema = z.object({
  mappings: z
    .object({
      groupName: z.string().trim().min(1, { message: "用户组名称为必填项" }),
      roleSlug: z.string()
    })
    .array()
});

type TForm = z.infer<typeof formSchema>;

export const ExternalGroupOrgRoleMappings = () => {
  const { currentOrg } = useOrganization();
  const { data: roles, isPending: isRolesLoading } = useGetOrgRoles(currentOrg.id);
  const { data: mappings } = useGetExternalGroupOrgRoleMappings();
  const updateMappings = useUpdateExternalGroupOrgRoleMappings();
  const { permission } = useOrgPermission();

  const {
    control,
    formState: { isDirty },
    handleSubmit,
    reset
  } = useForm<TForm>({
    defaultValues: { mappings: [] },
    resolver: zodResolver(formSchema)
  });

  useEffect(() => {
    if (!mappings || !roles) return;

    reset({
      mappings: mappings.map((mapping) => ({
        groupName: mapping.groupName,
        roleSlug:
          mapping.role === "custom"
            ? roles.find((role) => mapping.roleId === role.id)!.slug
            : mapping.role
      }))
    });
  }, [mappings, roles]);

  const mappingField = useFieldArray({ control, name: "mappings" });

  const handleUpdateMappings = async (form: TForm) => {
    await updateMappings.mutateAsync(form);
    createNotification({
      text: "用户组组织角色映射已更新。",
      type: "success"
    });
  };

  const disableScimEdit = permission.cannot(OrgPermissionActions.Edit, OrgPermissionSubjects.Scim);

  return (
    <div>
      <h3 className="text-sm font-normal text-foreground">
        SCIM 用户组到组织角色的映射
      </h3>
      <p className="text-xs text-muted">
        根据新置备用户的 SCIM 用户组为其分配默认组织角色。
      </p>
      <form onSubmit={handleSubmit(handleUpdateMappings)} className="pt-4">
        {isRolesLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 2 }).map((_, idx) => (
              // eslint-disable-next-line react/no-array-index-key
              <Skeleton key={`mapping-skeleton-${idx}`} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {mappingField.fields.map(({ id: scopeFieldId }, i) => (
              <div key={scopeFieldId} className="flex items-start gap-2">
                <Controller
                  control={control}
                  name={`mappings.${i}.groupName`}
                  render={({ field, fieldState: { error } }) => (
                    <Field className="flex-1">
                      {i === 0 && (
                        <FieldLabel
                          htmlFor={`mappings.${i}.groupName`}
                          className="flex items-center gap-1.5"
                        >
                          SCIM 用户组名称
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <Info className="size-3 text-muted" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md whitespace-pre-line">
                              您的 SCIM 提供商中与此用户组关联的名称
                            </TooltipContent>
                          </Tooltip>
                        </FieldLabel>
                      )}
                      <Input
                        id={`mappings.${i}.groupName`}
                        isError={Boolean(error?.message)}
                        disabled={disableScimEdit}
                        placeholder="SCIM 用户组标识符..."
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name={`mappings.${i}.roleSlug`}
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <Field className="flex-1">
                      {i === 0 && (
                        <FieldLabel htmlFor={`mappings.${i}.roleSlug`}>
                          分配给此用户组中用户的角色
                        </FieldLabel>
                      )}
                      <Select value={value} onValueChange={onChange} disabled={disableScimEdit}>
                        <SelectTrigger
                          id={`mappings.${i}.roleSlug`}
                          isError={Boolean(error?.message)}
                          className="w-full"
                        >
                          <SelectValue placeholder="选择角色" />
                        </SelectTrigger>
                        <SelectContent>
                          {roles?.map((role) => (
                            <SelectItem value={role.slug} key={`role-${role.id}`}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <IconButton
                  variant="outline"
                  className={i === 0 ? "mt-6" : ""}
                  aria-label="删除映射"
                  isDisabled={disableScimEdit}
                  onClick={() => {
                    mappingField.remove(i);
                  }}
                >
                  <Trash2 />
                </IconButton>
              </div>
            ))}
            <div>
              <Button
                size="xs"
                variant="outline"
                isDisabled={disableScimEdit}
                onClick={() =>
                  mappingField.append({
                    groupName: "",
                    roleSlug: isCustomOrgRole(currentOrg!.defaultMembershipRole)
                      ? roles?.find((role) => currentOrg?.defaultMembershipRole === role.id)
                          ?.slug || ""
                      : currentOrg!.defaultMembershipRole
                  })
                }
              >
                <Plus />
                添加映射
              </Button>
            </div>
            {isDirty && (
              <div className="flex w-full justify-end">
                <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Scim}>
                  {(isAllowed) => (
                    <Button
                      isDisabled={!isAllowed}
                      variant="org"
                      type="submit"
                      isPending={updateMappings.isPending}
                    >
                      更新映射
                    </Button>
                  )}
                </OrgPermissionCan>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
};

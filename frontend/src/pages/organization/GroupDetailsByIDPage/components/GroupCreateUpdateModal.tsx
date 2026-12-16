import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import slugify from "@sindresorhus/slugify";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { RoleOptionContent } from "@app/components/roles";
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { findOrgMembershipRole } from "@app/helpers/roles";
import { useScopeVariant } from "@app/hooks";
import { useCreateGroup, useGetOrgRoles, useUpdateGroup } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const GroupFormSchema = z.object({
  name: z.string().min(1, "名称不能为空").max(255, "名称不能超过 255 个字符"),
  slug: z
    .string()
    .min(5, "Slug 至少需要 5 个字符")
    .max(255, "Slug 不能超过 255 个字符")
    .regex(/^[a-z0-9-]+$/, "标识只能包含小写字母、数字和连字符"),
  role: z.object({ name: z.string(), slug: z.string() })
});

export type TGroupFormData = z.infer<typeof GroupFormSchema>;

type Props = {
  popUp: UsePopUpState<["groupCreateUpdate"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["groupCreateUpdate"]>) => void;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["groupCreateUpdate"]>,
    state?: boolean
  ) => void;
};

export const GroupCreateUpdateModal = ({ popUp, handlePopUpClose, handlePopUpToggle }: Props) => {
  const scopeVariant = useScopeVariant();
  const { currentOrg } = useOrganization();
  const { data: roles } = useGetOrgRoles(currentOrg?.id || "");
  const { mutateAsync: createMutateAsync, isPending: createIsLoading } = useCreateGroup();
  const { mutateAsync: updateMutateAsync, isPending: updateIsLoading } = useUpdateGroup();

  const { control, handleSubmit, reset, setValue, getFieldState } = useForm<TGroupFormData>({
    resolver: zodResolver(GroupFormSchema)
  });

  useEffect(() => {
    const group = popUp?.groupCreateUpdate?.data as {
      groupId: string;
      name: string;
      slug: string;
      role: string;
      customRole: {
        name: string;
        slug: string;
      };
    };

    if (!roles?.length) return;

    if (group) {
      reset({
        name: group.name,
        slug: group.slug,
        role: group?.customRole ?? findOrgMembershipRole(roles, group.role)
      });
    } else {
      reset({
        name: "",
        slug: "",
        role: findOrgMembershipRole(roles, currentOrg!.defaultMembershipRole)
      });
    }
  }, [popUp?.groupCreateUpdate?.data, roles]);

  const onGroupModalSubmit = async ({ name, slug, role }: TGroupFormData) => {
    if (!currentOrg?.id) return;

    const group = popUp?.groupCreateUpdate?.data as {
      groupId: string;
      name: string;
      slug: string;
    };

    if (group) {
      await updateMutateAsync({
        id: group.groupId,
        name,
        slug,
        role: role.slug || undefined
      });
    } else {
      await createMutateAsync({
        name,
        slug,
        organizationId: currentOrg.id,
        role: role.slug || undefined
      });
    }
    handlePopUpToggle("groupCreateUpdate", false);
    reset();

    createNotification({
      text: `已成功${popUp?.groupCreateUpdate?.data ? "updated" : "created"}用户组`,
      type: "success"
    });
  };

  const isCreateMode = !popUp?.groupCreateUpdate?.data;

  return (
    <Dialog
      open={popUp?.groupCreateUpdate?.isOpen}
      onOpenChange={(isOpen) => {
        handlePopUpToggle("groupCreateUpdate", isOpen);
        if (!isOpen) reset();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isCreateMode ? "创建用户组" : "更新用户组"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onGroupModalSubmit)} className="flex flex-col gap-4">
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="name">名称</FieldLabel>
                <Input
                  id="name"
                  placeholder="工程"
                  isError={Boolean(error)}
                  {...field}
                  onChange={(e) => {
                    field.onChange(e);
                    const slugState = getFieldState("slug");
                    if (!isCreateMode || slugState.isDirty) return;
                    setValue("slug", slugify(e.target.value, { lowercase: true }), {
                      shouldValidate: Boolean(slugState.error)
                    });
                  }}
                  autoComplete="off"
                  name="org-group-name"
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="slug"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="slug">标识</FieldLabel>
                <Input id="slug" placeholder="工程" isError={Boolean(error)} {...field} />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="role"
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="role">角色</FieldLabel>
                <Combobox
                  id="role"
                  options={roles}
                  placeholder="选择角色..."
                  searchAriaLabel="Search roles"
                  isClearable={false}
                  onValueChange={onChange}
                  value={roles?.find((role) => role.slug === value?.slug) ?? value}
                  isError={Boolean(error)}
                  getOptionValue={(option) => option.slug}
                  getOptionKeywords={(option) => [option.slug]}
                  getOptionLabel={(option) => option.name}
                  renderOption={(option) => <RoleOptionContent role={option} />}
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          <DialogFooter>
            <Button
              variant="ghost"
              type="button"
              onClick={() => handlePopUpClose("groupCreateUpdate")}
            >
              取消
            </Button>
            <Button
              variant={scopeVariant}
              type="submit"
              isPending={createIsLoading || updateIsLoading}
              isDisabled={createIsLoading || updateIsLoading}
            >
              {isCreateMode ? "创建" : "更新"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

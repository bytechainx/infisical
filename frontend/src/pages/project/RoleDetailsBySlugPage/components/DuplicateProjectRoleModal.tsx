import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import slugify from "@sindresorhus/slugify";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { CustomRolesUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Button,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton
} from "@app/components/v3";
import { useOrganization, useProject, useSubscription } from "@app/context";
import { getProjectBaseURL } from "@app/helpers/project";
import { useScopeVariant } from "@app/hooks";
import { useCreateProjectRole, useGetProjectRoleBySlug } from "@app/hooks/api";
import { TProjectRole } from "@app/hooks/api/roles/types";
import { usePopUp } from "@app/hooks/usePopUp";
import { slugSchema } from "@app/lib/schemas";

import { sanitizeDuplicateRolePermissions } from "./DuplicateProjectRoleModal.utils";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  roleSlug?: string;
};

const schema = z
  .object({
    name: z.string().min(1, "名称为必填项"),
    description: z.string(),
    slug: slugSchema({ min: 1 })
  })
  .required();

export type FormData = z.infer<typeof schema>;

type ContentProps = {
  role: TProjectRole;
  onClose: () => void;
};

const Content = ({ role, onClose }: ContentProps) => {
  const scopeVariant = useScopeVariant();
  const {
    control,
    handleSubmit,
    setValue,
    getFieldState,
    formState: { isSubmitting }
  } = useForm<FormData>({
    defaultValues: {
      name: `${role.name} Duplicate`,
      description: "",
      slug: slugify(`${role.name} Duplicate`, { lowercase: true })
    },
    resolver: zodResolver(schema)
  });

  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const { subscription } = useSubscription();
  const {
    popUp: upgradePlanPopUp,
    handlePopUpOpen: handleUpgradePlanPopUpOpen,
    handlePopUpToggle: handleUpgradePlanPopUpToggle
  } = usePopUp(["upgradePlan"] as const);

  const createRole = useCreateProjectRole();
  const navigate = useNavigate();

  const handleDuplicateRole = async (form: FormData) => {
    if (subscription && !subscription.rbac) {
      handleUpgradePlanPopUpOpen("upgradePlan");
      return;
    }

    const sanitizedPermission = sanitizeDuplicateRolePermissions(role.permissions);

    const newRole = await createRole.mutateAsync({
      projectId: currentProject.id,
      permissions: sanitizedPermission,
      ...form
    });

    createNotification({
      type: "success",
      text: `已复制项目角色“${form.name}”`
    });

    navigate({
      to: `${getProjectBaseURL(currentProject.type)}/roles/$roleSlug` as const,
      params: {
        orgId: currentOrg.id,
        roleSlug: newRole.slug,
        projectId: currentProject.id
      }
    });

    onClose();
  };

  return (
    <>
      <form
        onSubmit={handleSubmit(handleDuplicateRole)}
        autoComplete="off"
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetHeader>
          <SheetTitle>复制角色</SheetTitle>
          <SheetDescription>
            创建一个新角色，其权限与以下角色相同： {role.name}.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 thin-scrollbar flex-1 flex-col overflow-y-auto p-4">
          <FieldGroup>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, ...field }, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="duplicate-project-role-name">名称</FieldLabel>
                  <Input
                    {...field}
                    id="duplicate-project-role-name"
                    placeholder="账单团队"
                    autoComplete="off"
                    data-1p-ignore
                    isError={Boolean(error)}
                    onChange={(e) => {
                      onChange(e);
                      if (getFieldState("slug").isDirty) return;
                      setValue("slug", slugify(e.target.value, { lowercase: true }), {
                        shouldValidate: true
                      });
                    }}
                    name="duplicate-project-role-name"
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="slug"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="duplicate-project-role-slug">标识</FieldLabel>
                  <Input
                    {...field}
                    id="duplicate-project-role-slug"
                    placeholder="账单"
                    autoComplete="off"
                    data-1p-ignore
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="duplicate-project-role-description">描述</FieldLabel>
                  <Input
                    {...field}
                    id="duplicate-project-role-description"
                    placeholder="管理账单设置"
                    autoComplete="off"
                    data-1p-ignore
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
          </FieldGroup>
        </div>
        <SheetFooter className="justify-end border-t">
          <SheetClose asChild>
            <Button variant="ghost" isDisabled={isSubmitting}>
              取消
            </Button>
          </SheetClose>
          <Button type="submit" variant={scopeVariant} isPending={isSubmitting}>
            复制角色
          </Button>
        </SheetFooter>
      </form>
      <UpgradeGate
        paywallKey="project.duplicate-project-role"
        isOpen={upgradePlanPopUp.upgradePlan.isOpen}
        onOpenChange={(open) => handleUpgradePlanPopUpToggle("upgradePlan", open)}
        intent={{
          ...CustomRolesUpgradeIntent,
          isEnterpriseFeature: false
        }}
      />
    </>
  );
};

export const DuplicateProjectRoleModal = ({ isOpen, onOpenChange, roleSlug }: Props) => {
  const { currentProject } = useProject();
  const { data: role, isPending } = useGetProjectRoleBySlug(currentProject.id, roleSlug ?? "");

  if (!roleSlug) return null;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent>
        {/* eslint-disable-next-line no-nested-ternary */}
        {isPending ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <SheetHeader>
              <SheetTitle>复制角色</SheetTitle>
              <SheetDescription>
                创建一个与所选角色权限相同的新角色。
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4 p-4" aria-label="正在加载角色" aria-busy="true">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          </div>
        ) : role ? (
          <Content role={role} onClose={() => onOpenChange(false)} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <SheetHeader>
              <SheetTitle>复制角色</SheetTitle>
              <SheetDescription>无法加载所选角色。</SheetDescription>
            </SheetHeader>
            <p className="p-4 text-sm text-danger">
              未找到 Slug 为 "{roleSlug}&quot;.
            </p>
            <SheetFooter className="justify-end border-t">
              <SheetClose asChild>
                <Button variant="ghost">关闭</Button>
              </SheetClose>
            </SheetFooter>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

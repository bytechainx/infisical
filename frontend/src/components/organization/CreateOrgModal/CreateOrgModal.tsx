import { FC } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import z from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useCreateOrg, useLogoutUser, useSelectOrganization } from "@app/hooks/api";
import { GenericResourceNameSchema } from "@app/lib/schemas";

const schema = z
  .object({
    name: GenericResourceNameSchema.nonempty({ message: "Name is required" })
  })
  .required();

export type FormData = z.infer<typeof schema>;

interface CreateOrgModalProps {
  isOpen: boolean;
  onClose?: () => void;
  logoutOnClose?: boolean;
}

export const CreateOrgModal: FC<CreateOrgModalProps> = ({ isOpen, onClose, logoutOnClose }) => {
  const navigate = useNavigate();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: ""
    }
  });

  const { mutateAsync: createOrg } = useCreateOrg({
    invalidate: false
  });
  const { mutateAsync: selectOrg } = useSelectOrganization();
  const logout = useLogoutUser();

  const onFormSubmit = async ({ name }: FormData) => {
    const organization = await createOrg({ name });

    await selectOrg({ organizationId: organization.id });

    createNotification({
      text: "组织创建成功",
      type: "success"
    });

    navigate({
      to: "/organizations/$orgId/projects",
      params: { orgId: organization.id }
    });

    localStorage.setItem("orgData.id", organization.id);

    reset();
    onClose?.();
  };

  const handleOpenChange = async (open: boolean) => {
    if (!open) {
      reset();
      if (logoutOnClose) {
        await logout.mutateAsync();
        navigate({ to: "/login" });
      } else {
        onClose?.();
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>创建组织</DialogTitle>
          <DialogDescription>
            欢迎！您似乎尚未加入或创建任何组织。创建一个组织即可开始使用。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onFormSubmit)}>
          <Controller
            control={control}
            defaultValue=""
            name="name"
            render={({ field, fieldState: { error } }) => (
              <div className="mb-4">
                <FieldLabel>名称</FieldLabel>
                <Input
                  {...field}
                  placeholder="Acme Corp"
                  className="h-10"
                  autoComplete="off"
                  name="organization-name"
                />
                {error && <FieldError>{error.message}</FieldError>}
              </div>
            )}
          />
          <DialogFooter>
            {onClose && (
              <Button type="button" variant="outline" onClick={onClose}>
                取消
              </Button>
            )}
            <Button
              type="submit"
              variant="project"
              isPending={isSubmitting}
              isDisabled={isSubmitting}
            >
              创建
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

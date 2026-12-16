import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import slugify from "@sindresorhus/slugify";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { TSubOrganization, useCreateSubOrganization } from "@app/hooks/api";
import { GenericResourceNameSchema, slugSchema } from "@app/lib/schemas";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreated?: (organization: TSubOrganization) => void | Promise<void>;
};

const AddOrgSchema = z.object({
  name: GenericResourceNameSchema,
  // Optional: server auto-generates slug from name when not provided
  slug: z.union([slugSchema(), z.literal("")]).optional()
});

type FormData = z.infer<typeof AddOrgSchema>;

export const NewSubOrganizationModal = ({ isOpen, onOpenChange, onCreated }: Props) => {
  const { isSubOrganization } = useOrganization();
  const createSubOrg = useCreateSubOrganization();

  const {
    handleSubmit,
    control,
    setValue,
    getFieldState,
    reset,
    formState: { isSubmitting }
  } = useForm({
    defaultValues: {
      name: "",
      slug: ""
    },
    resolver: zodResolver(AddOrgSchema)
  });

  const handleOpenChange = (open: boolean) => {
    onOpenChange(open);
    if (!open) reset();
  };

  const onSubmit = async ({ name, slug }: FormData) => {
    if (isSubOrganization) return;

    const { organization } = await createSubOrg.mutateAsync({
      name,
      ...(slug?.trim() && { slug: slug.trim() })
    });

    createNotification({
      type: "success",
      text: "子组织创建成功"
    });
    handleOpenChange(false);

    await onCreated?.(organization);
  };

  return (
    <Dialog open={isOpen && !isSubOrganization} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建子组织</DialogTitle>
          <DialogDescription>
            在您的组织下创建新的子组织。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <FieldGroup>
            <Controller
              control={control}
              name="name"
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="sub-org-name">显示名称</FieldLabel>
                  <Input
                    id="sub-org-name"
                    autoFocus
                    value={value}
                    onChange={(e) => {
                      onChange(e);
                      if (getFieldState("slug").isDirty) return;
                      setValue("slug", slugify(e.target.value, { lowercase: true }), {
                        shouldValidate: true
                      });
                    }}
                    placeholder="Acme Corp"
                    isError={Boolean(error)}
                    autoComplete="off"
                    name="sub-org-name"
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
                  <FieldLabel htmlFor="sub-org-slug">标识</FieldLabel>
                  <Input
                    id="sub-org-slug"
                    placeholder="acme-corp"
                    isError={Boolean(error)}
                    {...field}
                  />
                  <FieldDescription>
                    留空时将根据名称自动生成。若手动设置，必须符合 slug 格式要求。
                  </FieldDescription>
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                取消
              </Button>
            </DialogClose>
            <Button type="submit" variant="org" isPending={isSubmitting} isDisabled={isSubmitting}>
              创建子组织
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

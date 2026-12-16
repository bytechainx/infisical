import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import { isValidEmail } from "@app/helpers/email";
import { useDebounce } from "@app/hooks";
import { useAdminGetUsers, useServerAdminCreateOrganization } from "@app/hooks/api";
import { GenericResourceNameSchema } from "@app/lib/schemas";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

type ContentProps = {
  onClose: () => void;
};

type Invitee = {
  id: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
};

const getUserLabel = ({ firstName, lastName, username, email }: Invitee) => {
  const name = `${firstName ?? ""} ${lastName ?? ""}`.trim();
  const userEmail = email || username;

  if (!name) return userEmail ?? "Unnamed user";

  return `${name}${userEmail ? ` (${userEmail})` : ""}`;
};

const AddOrgSchema = z.object({
  name: GenericResourceNameSchema.nonempty("Organization name required"),
  invitees: z
    .object({
      id: z.string(),
      firstName: z.string().nullish(),
      lastName: z.string().nullish(),
      email: z.string().nullish(),
      username: z.string().nullish()
    })
    .array()
    .min(1, "至少需要一名管理员")
});

type FormData = z.infer<typeof AddOrgSchema>;

const Content = ({ onClose }: ContentProps) => {
  const adminSelectId = useId();
  const createOrg = useServerAdminCreateOrganization();

  const {
    handleSubmit,
    control,
    formState: { isSubmitting }
  } = useForm<FormData>({
    defaultValues: {
      name: "",
      invitees: []
    },
    resolver: zodResolver(AddOrgSchema)
  });

  const [searchUserFilter, setSearchUserFilter] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useDebounce(searchUserFilter, 500);

  const { data, isPending } = useAdminGetUsers({
    limit: 20,
    searchTerm: debouncedSearchTerm,
    adminsOnly: false
  });

  const { users = [] } = data ?? {};

  const onSubmit = async ({ name, invitees }: FormData) => {
    await createOrg.mutateAsync({
      name,
      inviteAdminEmails: invitees
        .filter((user) => Boolean(user.email))
        .map((user) => user.email) as string[]
    });

    createNotification({
      type: "success",
      text: "组织创建成功"
    });
    onClose();
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel htmlFor="new-organization-name">名称</FieldLabel>
            <Input
              id="new-organization-name"
              autoFocus
              value={value}
              onChange={onChange}
              placeholder="我的组织"
              isError={Boolean(error)}
              autoComplete="off"
              name="new-organization-name"
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
        control={control}
        name="name"
      />
      <Controller
        render={({ field, fieldState: { error } }) => {
          const isKnownEmail = (email: string, user: Invitee) =>
            (user.email || user.username)?.toLowerCase() === email.toLowerCase();
          const isSearching = searchUserFilter !== debouncedSearchTerm || isPending;
          // Results for an earlier query would sit above the Invite row and take Enter.
          const isStaleForEmail = isSearching && isValidEmail(searchUserFilter.trim());

          return (
            <Field>
              <FieldLabel htmlFor={adminSelectId}>分配组织管理员</FieldLabel>
              <Combobox<Invitee>
                id={adminSelectId}
                multiple
                options={isStaleForEmail ? [] : users}
                value={field.value}
                onValueChange={field.onChange}
                onClear={() => field.onChange([])}
                getOptionLabel={getUserLabel}
                getOptionValue={(user) => user.id}
                creation={{
                  isValid: (email) => isValidEmail(email),
                  isDuplicate: isKnownEmail,
                  formatLabel: (email) => `Invite "${email}"`,
                  emptyLabel: "Type an email to invite",
                  onCreate: (email) =>
                    field.onChange([
                      ...field.value,
                      { id: `invite:${email.toLowerCase()}`, email: email.toLowerCase() }
                    ])
                }}
                placeholder="搜索用户或通过邮箱邀请..."
                searchPlaceholder="搜索用户或输入邮箱..."
                searchAriaLabel="Search users or enter an email to invite"
                emptyMessage="未找到用户。请输入有效的邮箱地址以邀请新用户。"
                isLoading={isSearching}
                isError={Boolean(error)}
                shouldFilter={false}
                includeMissingSelectedOptions={false}
                modal
                onInputValueChange={(value) => {
                  setSearchUserFilter(value);
                  if (!value) setDebouncedSearchTerm("");
                }}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          );
        }}
        control={control}
        name="invitees"
      />
      <DialogFooter>
        <Button variant="ghost" type="button" onClick={() => onClose()}>
          取消
        </Button>
        <Button variant="neutral" type="submit" isPending={isSubmitting}>
          添加组织
        </Button>
      </DialogFooter>
    </form>
  );
};

export const AddOrganizationModal = ({ isOpen, onOpenChange }: Props) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle>添加组织</DialogTitle>
          <DialogDescription>
            创建组织并分配初始管理员。
          </DialogDescription>
        </DialogHeader>
        <Content onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};

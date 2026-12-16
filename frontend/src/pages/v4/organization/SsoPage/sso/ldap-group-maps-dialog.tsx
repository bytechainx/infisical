import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { z } from "zod";

import type { LDAPGroupMap } from "@app/hooks/api/ldapConfig/types";

import { useOrgId } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import { orgHref, useGo } from "../../../links";

const schema = z.object({
  ldapGroupCN: z.string().min(1, "LDAP 用户组 CN 为必填项"),
  groupSlug: z.string().min(1, "Infisical 用户组为必填项")
});

type TFormData = z.infer<typeof schema>;

const columns: DataTableColumn<LDAPGroupMap>[] = [
  {
    id: "ldapGroupCN",
    header: "LDAP 用户组 CN",
    primary: true,
    grow: true,
    text: (row) => row.ldapGroupCN,
    render: (row) => row.ldapGroupCN
  },
  {
    id: "group",
    header: "Infisical 用户组",
    grow: true,
    text: (row) => row.group.name,
    render: (row) => row.group.name
  }
];

export const LdapGroupMapsDialog = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const orgId = useOrgId();
  const go = useGo();
  const sso = useV4Adapter("sso");
  const { data: ldapConfig } = sso.useLdapConfig(orgId);
  const { data: groups } = sso.useOrgGroups(orgId);
  const { data: groupMaps, isPending } = sso.useLdapGroupMaps(ldapConfig?.id ?? "");
  const createMapping = sso.useCreateLdapGroupMap();
  const deleteMapping = sso.useDeleteLdapGroupMap();
  const formId = useId();
  const [removing, setRemoving] = useState<LDAPGroupMap | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { control, handleSubmit, reset, setValue } = useForm<TFormData>({
    resolver: zodResolver(schema),
    defaultValues: { ldapGroupCN: "", groupSlug: "" }
  });

  useEffect(() => {
    if (groups && groups.length > 0) setValue("groupSlug", groups[0].slug);
  }, [groups, open]);

  const onFormSubmit = async ({ groupSlug, ldapGroupCN }: TFormData) => {
    if (!ldapConfig) return;
    try {
      await createMapping.mutateAsync({ ldapConfigId: ldapConfig.id, groupSlug, ldapGroupCN });
      reset();
      if (groups && groups.length > 0) setValue("groupSlug", groups[0].slug);
      saved(`Successfully added LDAP group mapping for ${ldapGroupCN}`);
    } catch (error) {
      failed(`Failed to add LDAP group mapping for ${ldapGroupCN}`, error);
    }
  };

  const onDeleteGroupMap = async (groupMap: LDAPGroupMap) => {
    setDeleting(true);
    try {
      await deleteMapping.mutateAsync({
        ldapConfigId: ldapConfig?.id ?? "",
        ldapGroupMapId: groupMap.id
      });
      saved(`Successfully deleted LDAP group mapping ${groupMap.ldapGroupCN}`);
      setRemoving(null);
    } catch (error) {
      failed(`Failed to delete LDAP group mapping ${groupMap.ldapGroupCN}`, error);
    } finally {
      setDeleting(false);
    }
  };

  let body = (
    <Stack gap={8}>
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
    </Stack>
  );
  if (groups && groups.length === 0)
    body = (
      <EmptyState
        size="sm"
        icon="user"
        title="暂无 Infisical 用户组"
        description="映射 LDAP 用户组前，请先在您的组织中创建 Infisical 用户组。"
        actions={
          <Button
            onClick={() => {
              onOpenChange(false);
              go(orgHref(orgId, "/access-management"));
            }}
          >
            创建用户组
          </Button>
        }
      />
    );
  if (groups && groups.length > 0)
    body = (
      <Stack gap={24}>
        <form id={formId} noValidate onSubmit={handleSubmit(onFormSubmit)}>
          <Stack gap={16}>
            <Grid columns={2}>
              <Controller
                control={control}
                name="ldapGroupCN"
                render={({ field, fieldState: { error } }) => (
                  <Field wide label="LDAP 用户组 CN" error={error?.message}>
                    <Input
                      placeholder="工程"
                      autoComplete="off"
                      invalid={Boolean(error)}
                      {...field}
                    />
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="groupSlug"
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <Field wide label="Infisical 用户组" error={error?.message}>
                    <Combobox
                      label="Infisical 用户组"
                      placeholder="选择用户组"
                      invalid={Boolean(error)}
                      options={groups.map(({ name, slug }) => ({ value: slug, label: name }))}
                      value={value}
                      onChange={onChange}
                    />
                  </Field>
                )}
              />
            </Grid>
            <Inline justify="end">
              <Button type="submit" form={formId} loading={createMapping.isPending}>
                添加映射
              </Button>
            </Inline>
          </Stack>
        </form>
        {isPending || (groupMaps && groupMaps.length > 0) ? (
          <DataTable
            label="LDAP 用户组映射"
            rows={groupMaps ?? []}
            columns={columns}
            loading={isPending}
            getRowId={(row) => row.id}
            rowLabel={(row) => row.ldapGroupCN}
            rowActions={{
              renderMenu: (row) => (
                <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(row)}>
                  <Icon name="trash" />
                  删除映射
                </DropdownMenuItem>
              )
            }}
          />
        ) : (
          <EmptyState
            size="sm"
            title="暂无 LDAP 用户组映射"
            description="在上方添加映射，将 LDAP 用户组分配至 Infisical 用户组。"
          />
        )}
      </Stack>
    );

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          reset();
        }}
      >
        <SheetContent size="lg">
          <SheetHeader>
            <SheetTitle>管理 LDAP 用户组映射</SheetTitle>
          </SheetHeader>
          <SheetBody>{body}</SheetBody>
        </SheetContent>
      </Sheet>

      <AlertDialog open={Boolean(removing)} onOpenChange={(next) => !next && setRemoving(null)}>
        <AlertDialogContent tone="danger" pending={deleting}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除用户组映射 "{removing?.ldapGroupCN ?? ""}&quot;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              此 LDAP 用户组的成员将不再被添加到映射的 Infisical 用户组。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button
              variant="destructive"
              loading={deleting}
              onClick={() => {
                if (removing) onDeleteGroupMap(removing);
              }}
            >
              删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

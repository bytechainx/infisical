import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  useCreateLDAPGroupMapping,
  useDeleteLDAPGroupMapping,
  useGetLDAPConfig,
  useGetLDAPGroupMaps,
  useGetOrganizationGroups
} from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const schema = z.object({
  ldapGroupCN: z.string().min(1, "LDAP 用户组 CN 为必填项"),
  groupSlug: z.string().min(1, "用户组 Slug 为必填项")
});

export type TFormData = z.infer<typeof schema>;

type Props = {
  popUp: UsePopUpState<["ldapGroupMap", "deleteLdapGroupMap"]>;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteLdapGroupMap"]>,
    data?: {
      ldapGroupMapId: string;
      ldapGroupCN: string;
    }
  ) => void;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["ldapGroupMap", "deleteLdapGroupMap"]>,
    state?: boolean
  ) => void;
};

export const LDAPGroupMapModal = ({ popUp, handlePopUpOpen, handlePopUpToggle }: Props) => {
  const { currentOrg } = useOrganization();

  const { data: ldapConfig } = useGetLDAPConfig(currentOrg?.id ?? "");
  const { data: groups } = useGetOrganizationGroups(currentOrg?.id ?? "");
  const { data: groupMaps, isPending } = useGetLDAPGroupMaps(ldapConfig?.id ?? "");
  const { mutateAsync: createLDAPGroupMapping, isPending: createIsLoading } =
    useCreateLDAPGroupMapping();
  const { mutateAsync: deleteLDAPGroupMapping } = useDeleteLDAPGroupMapping();
  const navigate = useNavigate();

  const { control, handleSubmit, reset, setValue } = useForm<TFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      ldapGroupCN: "",
      groupSlug: ""
    }
  });

  const onFormSubmit = async ({ groupSlug, ldapGroupCN }: TFormData) => {
    if (!ldapConfig) return;

    await createLDAPGroupMapping({
      ldapConfigId: ldapConfig.id,
      groupSlug,
      ldapGroupCN
    });

    reset();

    createNotification({
      text: `已成功为 ${ldapGroupCN} 添加 LDAP 用户组映射`,
      type: "success"
    });
  };

  const onDeleteGroupMapSubmit = async ({
    ldapConfigId,
    ldapGroupMapId,
    ldapGroupCN
  }: {
    ldapConfigId: string;
    ldapGroupMapId: string;
    ldapGroupCN: string;
  }) => {
    await deleteLDAPGroupMapping({
      ldapConfigId,
      ldapGroupMapId
    });

    handlePopUpToggle("deleteLdapGroupMap", false);

    createNotification({
      text: `已成功删除 LDAP 用户组映射 ${ldapGroupCN}`,
      type: "success"
    });
  };

  useEffect(() => {
    if (groups && groups.length > 0) {
      setValue("groupSlug", groups[0].slug);
    }
  }, [groups, popUp.ldapGroupMap.isOpen]);

  return (
    <>
      <Sheet
        open={popUp?.ldapGroupMap?.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("ldapGroupMap", isOpen);
          reset();
        }}
      >
        <SheetContent className="sm:max-w-2xl">
          <div className="flex h-full min-h-0 flex-col">
            <SheetHeader>
              <SheetTitle>管理 LDAP 用户组映射</SheetTitle>
            </SheetHeader>
            <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4">
              {groups && groups.length > 0 && (
                <>
                  <form onSubmit={handleSubmit(onFormSubmit)} className="mb-6">
                    <div className="flex items-end gap-3">
                      <Controller
                        control={control}
                        name="ldapGroupCN"
                        render={({ field, fieldState: { error } }) => (
                          <Field className="flex-1">
                            <FieldLabel htmlFor="ldap-group-cn">LDAP 用户组 CN</FieldLabel>
                            <Input
                              id="ldap-group-cn"
                              placeholder="工程"
                              isError={Boolean(error)}
                              {...field}
                            />
                            <FieldError>{error?.message}</FieldError>
                          </Field>
                        )}
                      />
                      <Controller
                        control={control}
                        name="groupSlug"
                        defaultValue=""
                        render={({ field: { onChange, value }, fieldState: { error } }) => (
                          <Field className="flex-1">
                            <FieldLabel htmlFor="ldap-group-slug">Infisical 用户组</FieldLabel>
                            <Select value={value} onValueChange={onChange}>
                              <SelectTrigger
                                id="ldap-group-slug"
                                isError={Boolean(error)}
                                className="w-full"
                              >
                                <SelectValue placeholder="选择用户组" />
                              </SelectTrigger>
                              <SelectContent>
                                {(groups || []).map(({ name, id, slug }) => (
                                  <SelectItem value={slug} key={`internal-group-${id}`}>
                                    {name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FieldError>{error?.message}</FieldError>
                          </Field>
                        )}
                      />
                      <Button type="submit" variant="org" isPending={createIsLoading}>
                        添加映射
                      </Button>
                    </div>
                  </form>
                  {(isPending || (groupMaps && groupMaps.length > 0)) && (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>LDAP 用户组 CN</TableHead>
                          <TableHead>Infisical 用户组</TableHead>
                          <TableHead className="w-px text-right" aria-label="操作" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isPending &&
                          Array.from({ length: 3 }).map((_, idx) => (
                            // eslint-disable-next-line react/no-array-index-key
                            <TableRow key={`ldap-group-map-skeleton-${idx}`}>
                              <TableCell colSpan={3}>
                                <Skeleton className="h-5 w-full" />
                              </TableCell>
                            </TableRow>
                          ))}
                        {!isPending &&
                          groupMaps?.map(({ id, ldapGroupCN, group }) => (
                            <TableRow key={`ldap-group-map-${id}`}>
                              <TableCell className="font-medium text-foreground">
                                {ldapGroupCN}
                              </TableCell>
                              <TableCell>{group.name}</TableCell>
                              <TableCell className="text-right">
                                <IconButton
                                  variant="ghost"
                                  size="xs"
                                  aria-label={`删除 ${ldapGroupCN} 的映射`}
                                  onClick={() =>
                                    handlePopUpOpen("deleteLdapGroupMap", {
                                      ldapGroupMapId: id,
                                      ldapGroupCN
                                    })
                                  }
                                >
                                  <Trash2 />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  )}
                  {!isPending && groupMaps?.length === 0 && (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyTitle>暂无 LDAP 用户组映射</EmptyTitle>
                        <EmptyDescription>
                          在上方添加映射，将 LDAP 用户组分配至 Infisical 用户组。
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </>
              )}
              {groups && groups.length === 0 && (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>暂无 Infisical 用户组</EmptyTitle>
                    <EmptyDescription>
                      映射 LDAP 用户组前，请先在您的组织中创建 Infisical 用户组。
                    </EmptyDescription>
                    <EmptyContent>
                      <Button
                        variant="org"
                        onClick={() =>
                          navigate({
                            to: "/organizations/$orgId/access-management",
                            params: { orgId: currentOrg.id }
                          })
                        }
                      >
                        创建用户组
                      </Button>
                    </EmptyContent>
                  </EmptyHeader>
                </Empty>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={popUp.deleteLdapGroupMap.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteLdapGroupMap", isOpen)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>
              删除用户组映射 "
              {(popUp?.deleteLdapGroupMap?.data as { ldapGroupCN: string })?.ldapGroupCN || ""}
              &quot;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              此 LDAP 用户组的成员将不再被添加到映射的 Infisical 用户组。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                const data = popUp?.deleteLdapGroupMap?.data as {
                  ldapGroupMapId: string;
                  ldapGroupCN: string;
                };
                return onDeleteGroupMapSubmit({
                  ldapConfigId: ldapConfig?.id ?? "",
                  ldapGroupMapId: data.ldapGroupMapId,
                  ldapGroupCN: data.ldapGroupCN
                });
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

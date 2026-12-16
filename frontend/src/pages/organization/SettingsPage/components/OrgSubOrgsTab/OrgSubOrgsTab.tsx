import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  CheckIcon,
  ChevronDownIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";
import { z } from "zod";

import { Mfa } from "@app/components/auth/Mfa";
import { createNotification } from "@app/components/notifications";
import { NewSubOrganizationModal } from "@app/components/organization/NewSubOrganizationModal";
import { OrgPermissionCan } from "@app/components/permissions";
import SecurityClient from "@app/components/utilities/SecurityClient";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { OrgPermissionSubjects, useOrgPermission, useUser } from "@app/context";
import { OrgPermissionSubOrgActions } from "@app/context/OrgPermissionContext/types";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, usePagination, useResetPageHelper, useToggle } from "@app/hooks";
import { authKeys, selectOrganization } from "@app/hooks/api/auth/queries";
import { MfaMethod } from "@app/hooks/api/auth/types";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import {
  subOrganizationsQuery,
  SubOrgOrderBy,
  TSubOrganization,
  useDeleteSubOrganization,
  useJoinSubOrganization,
  useUpdateSubOrganization
} from "@app/hooks/api/subOrganizations";
import { usePopUp } from "@app/hooks/usePopUp";
import { navigateUserToOrg } from "@app/pages/auth/LoginPage/Login.utils";

const editSubOrgSchema = z.object({
  name: z.string().trim().min(1, "名称为必填项"),
  slug: z.string().trim().optional()
});

type EditSubOrgFormData = z.infer<typeof editSubOrgSchema>;

type SubOrgWithMember = TSubOrganization & { isMember: boolean };

export const OrgSubOrgsTab = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { permission } = useOrgPermission();
  const { user } = useUser();
  const [requiredMfaMethod, setRequiredMfaMethod] = useState(MfaMethod.EMAIL);
  const [mfaSuccessCallback, setMfaSuccessCallback] = useState<() => void>(() => {});
  const [shouldShowMfa, toggleShowMfa] = useToggle(false);

  const canManageSubOrgs =
    permission.can(OrgPermissionSubOrgActions.Edit, OrgPermissionSubjects.SubOrganization) ||
    permission.can(OrgPermissionSubOrgActions.Delete, OrgPermissionSubjects.SubOrganization);

  const [searchFilter, setSearchFilter] = useState("");
  const [debouncedSearch] = useDebounce(searchFilter);
  const [selectedSubOrg, setSelectedSubOrg] = useState<TSubOrganization | null>(null);

  const { popUp, handlePopUpOpen, handlePopUpToggle, handlePopUpClose } = usePopUp([
    "addSubOrg",
    "editSubOrg",
    "deleteSubOrg"
  ] as const);

  const {
    setPage,
    perPage,
    setPerPage,
    page,
    offset,
    limit,
    toggleOrderDirection,
    orderDirection
  } = usePagination(SubOrgOrderBy.Name, {
    initPerPage: getUserTablePreference("subOrgsTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("subOrgsTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data: allSubOrgsData, isPending: isLoading } = useQuery(
    subOrganizationsQuery.list({
      search: debouncedSearch || undefined,
      orderBy: SubOrgOrderBy.Name,
      orderDirection,
      limit,
      offset
    })
  );

  const { data: mySubOrgIds = new Set<string>() } = useQuery({
    ...subOrganizationsQuery.list({ isAccessible: true }),
    select: (data) => new Set(data.organizations.map((o) => o.id))
  });

  const totalCount = allSubOrgsData?.totalCount ?? 0;
  const paginatedSubOrgs: SubOrgWithMember[] = (allSubOrgsData?.organizations ?? []).map((o) => ({
    ...o,
    isMember: mySubOrgIds.has(o.id)
  }));

  const { mutateAsync: updateSubOrg, isPending: isUpdating } = useUpdateSubOrganization();
  const { mutateAsync: deleteSubOrg } = useDeleteSubOrganization();
  const { mutateAsync: joinSubOrg, isPending: isJoining } = useJoinSubOrganization();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<EditSubOrgFormData>({
    resolver: zodResolver(editSubOrgSchema)
  });

  useResetPageHelper({ setPage, offset, totalCount });

  const location = useLocation();

  const handleLoginSubOrg = async (subOrgId: string) => {
    const { token, isMfaEnabled, mfaMethod } = await selectOrganization({
      organizationId: subOrgId
    });

    if (isMfaEnabled) {
      SecurityClient.setMfaToken(token);
      if (mfaMethod) {
        setRequiredMfaMethod(mfaMethod);
      }
      toggleShowMfa.on();
      setMfaSuccessCallback(() => async () => {
        await handleLoginSubOrg(subOrgId);
      });
      return;
    }

    SecurityClient.setToken(token);
    queryClient.removeQueries({ queryKey: authKeys.getAuthToken });
    await queryClient.refetchQueries({ queryKey: authKeys.getAuthToken });
    await navigateUserToOrg({
      navigate,
      organizationId: subOrgId,
      switchFrom: location,
      isSubOrganization: true
    });
  };

  const handleOpenEditModal = (subOrg: TSubOrganization) => {
    setSelectedSubOrg(subOrg);
    reset({ name: subOrg.name, slug: subOrg.slug });
    handlePopUpOpen("editSubOrg");
  };

  const handleOpenDeleteModal = (subOrg: TSubOrganization) => {
    setSelectedSubOrg(subOrg);
    handlePopUpOpen("deleteSubOrg");
  };

  const handleEditSubmit = async (data: EditSubOrgFormData) => {
    if (!selectedSubOrg) return;
    await updateSubOrg({
      subOrgId: selectedSubOrg.id,
      name: data.name,
      slug: data.slug || undefined
    });
    handlePopUpClose("editSubOrg");
    createNotification({ type: "success", text: "子组织更新成功" });
  };

  const handleDeleteApproved = async () => {
    if (!selectedSubOrg) return;
    await deleteSubOrg({ subOrgId: selectedSubOrg.id });
    handlePopUpClose("deleteSubOrg");
    createNotification({ type: "success", text: "子组织删除成功" });
  };

  if (shouldShowMfa) {
    return (
      <Mfa
        email={user.email as string}
        method={requiredMfaMethod}
        successCallback={mfaSuccessCallback}
        closeMfa={() => toggleShowMfa.off()}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>子组织</CardTitle>
          <CardDescription>管理此组织下的子组织。</CardDescription>
          <CardAction>
            <OrgPermissionCan
              I={OrgPermissionSubOrgActions.Create}
              a={OrgPermissionSubjects.SubOrganization}
            >
              {(isAllowed) => (
                <Button
                  variant="org"
                  onClick={() => handlePopUpOpen("addSubOrg")}
                  isDisabled={!isAllowed}
                >
                  <PlusIcon />
                  添加子组织
                </Button>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex gap-2">
            <InputGroup className="flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="搜索子组织..."
              />
            </InputGroup>
          </div>
          {!isLoading && paginatedSubOrgs.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {searchFilter
                    ? "没有符合搜索条件的子组织"
                    : "未找到子组织"}
                </EmptyTitle>
                <EmptyDescription>
                  {searchFilter
                    ? "请调整搜索条件。"
                    : "创建子组织即可开始。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead onClick={toggleOrderDirection} className="w-1/3">
                      名称
                      <ChevronDownIcon
                        className={twMerge(
                          orderDirection === OrderByDirection.DESC && "rotate-180",
                          "transition-transform"
                        )}
                      />
                    </TableHead>
                    <TableHead className="w-1/4">标识</TableHead>
                    <TableHead className="w-1/4">已创建</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="w-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading &&
                    Array.from({ length: perPage }).map((_, i) => (
                      <TableRow key={`skeleton-${i + 1}`}>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-16" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-4" />
                        </TableCell>
                      </TableRow>
                    ))}
                  {!isLoading &&
                    paginatedSubOrgs.map((subOrg) => (
                      <TableRow
                        key={subOrg.id}
                        className="group"
                        onClick={
                          subOrg.isMember
                            ? () => {
                                handleLoginSubOrg(subOrg.id);
                              }
                            : undefined
                        }
                      >
                        <TableCell isTruncatable>{subOrg.name}</TableCell>
                        <TableCell isTruncatable className="text-muted">
                          {subOrg.slug}
                        </TableCell>
                        <TableCell>{format(new Date(subOrg.createdAt), "MMM d, yyyy")}</TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {subOrg.isMember ? (
                            <Badge variant="info">
                              <CheckIcon />
                              已加入
                            </Badge>
                          ) : (
                            <OrgPermissionCan
                              I={OrgPermissionSubOrgActions.DirectAccess}
                              a={OrgPermissionSubjects.SubOrganization}
                            >
                              {(isAllowed) =>
                                isAllowed ? (
                                  <Button
                                    size="xs"
                                    variant="org"
                                    isDisabled={isJoining}
                                    onClick={() => joinSubOrg({ subOrgId: subOrg.id })}
                                  >
                                    加入
                                  </Button>
                                ) : null
                              }
                            </OrgPermissionCan>
                          )}
                        </TableCell>
                        <TableCell>
                          {canManageSubOrgs && (
                            <div
                              className="flex items-center justify-end"
                              onClick={(e) => e.stopPropagation()}
                              role="none"
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <IconButton variant="ghost" size="xs">
                                    <MoreHorizontalIcon />
                                  </IconButton>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent sideOffset={2} align="end">
                                  <OrgPermissionCan
                                    I={OrgPermissionSubOrgActions.Edit}
                                    a={OrgPermissionSubjects.SubOrganization}
                                  >
                                    {(isAllowed) =>
                                      isAllowed ? (
                                        <DropdownMenuItem
                                          onClick={() => handleOpenEditModal(subOrg)}
                                        >
                                          <PencilIcon />
                                          编辑
                                        </DropdownMenuItem>
                                      ) : null
                                    }
                                  </OrgPermissionCan>
                                  <OrgPermissionCan
                                    I={OrgPermissionSubOrgActions.Delete}
                                    a={OrgPermissionSubjects.SubOrganization}
                                  >
                                    {(isAllowed) =>
                                      isAllowed ? (
                                        <DropdownMenuItem
                                          variant="danger"
                                          onClick={() => handleOpenDeleteModal(subOrg)}
                                        >
                                          <TrashIcon />
                                          删除
                                        </DropdownMenuItem>
                                      ) : null
                                    }
                                  </OrgPermissionCan>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
              {Boolean(totalCount) && (
                <Pagination
                  count={totalCount}
                  page={page}
                  perPage={perPage}
                  onChangePage={setPage}
                  onChangePerPage={handlePerPageChange}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      <NewSubOrganizationModal
        isOpen={popUp.addSubOrg.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("addSubOrg", isOpen)}
      />

      <Dialog
        open={popUp.editSubOrg.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("editSubOrg", isOpen)}
      >
        <DialogContent isPending={isUpdating}>
          <DialogHeader>
            <DialogTitle>编辑子组织</DialogTitle>
            <DialogDescription>
              更新此子组织的名称和 Slug。
            </DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit(handleEditSubmit)}>
            <Field>
              <FieldLabel htmlFor="edit-sub-org-name">名称</FieldLabel>
              <Input
                id="edit-sub-org-name"
                {...register("name")}
                placeholder="我的子组织"
                autoComplete="off"
                isError={Boolean(errors.name)}
              />
              <FieldError>{errors.name?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="edit-sub-org-slug">Slug（可选）</FieldLabel>
              <Input
                id="edit-sub-org-slug"
                {...register("slug")}
                placeholder="my-sub-organization"
                isError={Boolean(errors.slug)}
              />
              <FieldError>{errors.slug?.message}</FieldError>
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">取消</Button>
              </DialogClose>
              <Button variant="org" type="submit" isPending={isUpdating}>
                保存更改
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationAlertDialog
        isOpen={popUp.deleteSubOrg.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteSubOrg", isOpen)}
        title="确定要删除此子组织吗？"
        description={`永久移除 ${selectedSubOrg?.name} 及其所有数据。此操作不可撤销，请谨慎操作。`}
        confirmKey="confirm"
        onConfirm={handleDeleteApproved}
      />
    </>
  );
};

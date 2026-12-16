import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, CircleAlertIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { RoleOptionContent } from "@app/components/roles";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Skeleton
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { getProjectLabel, hidesProjects } from "@app/helpers/project";
import { useDebounce, useScopeVariant } from "@app/hooks";
import {
  useAddGroupToWorkspace,
  useGetProjectRoles,
  useListWorkspaceGroups,
  useSearchOrganizationGroups
} from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

const schema = z.object({
  group: z.object({ id: z.string(), name: z.string() }),
  role: z.object({ slug: z.string(), name: z.string() })
});

export type FormData = z.infer<typeof schema>;

const GROUP_PAGE_SIZE = 20;

type Props = {
  popUp: UsePopUpState<["group"]>;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["group"]>, state?: boolean) => void;
};

// TODO: update backend to support adding multiple roles at once

const Content = ({ onClose }: { onClose: () => void }) => {
  const scopeVariant = useScopeVariant();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const productLabel = getProjectLabel(currentProject?.type);

  const orgId = currentOrg?.id || "";

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch] = useDebounce(searchInput);

  const {
    data: orgGroupsData,
    isError: isGroupsError,
    isFetching: isGroupsFetching,
    isPending: isGroupsPending,
    refetch: refetchGroups
  } = useSearchOrganizationGroups({
    organizationId: orgId,
    search: debouncedSearch,
    limit: GROUP_PAGE_SIZE
  });
  const {
    data: groupMemberships,
    isError: isGroupMembershipsError,
    isFetching: isGroupMembershipsFetching,
    isPending: isGroupMembershipsPending,
    refetch: refetchGroupMemberships
  } = useListWorkspaceGroups(currentProject?.id || "", currentProject?.type);

  const {
    data: roles,
    isError: isRolesError,
    isFetching: isRolesFetching,
    isPending: isRolesPending,
    refetch: refetchRoles
  } = useGetProjectRoles(currentProject?.id || "", currentProject?.type);

  const { mutateAsync: addGroupToWorkspaceMutateAsync } = useAddGroupToWorkspace();

  const filteredGroupMembershipOrgs = useMemo(() => {
    const wsGroupIds = new Map();

    groupMemberships?.forEach((groupMembership) => {
      wsGroupIds.set(groupMembership.group.id, true);
    });

    return (orgGroupsData?.groups || []).filter(({ id }) => !wsGroupIds.has(id));
  }, [orgGroupsData?.groups, groupMemberships]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema)
  });

  const onFormSubmit = async ({ group, role }: FormData) => {
    await addGroupToWorkspaceMutateAsync({
      projectId: currentProject?.id || "",
      projectType: currentProject?.type,
      groupId: group.id,
      role: role.slug || undefined
    });

    reset();
    onClose();

    createNotification({
      text: `已成功将用户组添加到 ${productLabel.toLowerCase()}`,
      type: "success"
    });
  };

  const isDataPending = isGroupsPending || isGroupMembershipsPending || isRolesPending;
  const isDataError = isGroupsError || isGroupMembershipsError || isRolesError;
  const isRetrying = isGroupsFetching || isGroupMembershipsFetching || isRolesFetching;

  if (isDataPending) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-label="正在加载用户组和角色">
        <Field>
          <FieldLabel>组</FieldLabel>
          <Skeleton className="h-9 w-full" />
        </Field>
        <Field>
          <FieldLabel>角色</FieldLabel>
          <Skeleton className="h-9 w-full" />
        </Field>
        <DialogFooter>
          <Button variant="ghost" type="button" onClick={onClose}>
            取消
          </Button>
          <Button variant={scopeVariant} type="button" isPending isDisabled>
            添加
          </Button>
        </DialogFooter>
      </div>
    );
  }

  if (isDataError) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="danger">
          <CircleAlertIcon />
          <AlertTitle>无法加载用户组和角色</AlertTitle>
          <AlertDescription>
            无法加载添加用户组所需的信息。请重试。
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button variant="ghost" type="button" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="outline"
            type="button"
            isPending={isRetrying}
            isDisabled={isRetrying}
            onClick={async () => {
              await Promise.all([refetchGroups(), refetchGroupMemberships(), refetchRoles()]);
            }}
          >
            重试
          </Button>
        </DialogFooter>
      </div>
    );
  }

  const totalOrgGroups = orgGroupsData?.totalCount ?? 0;
  const assignedCount = groupMemberships?.length ?? 0;
  // totalCount is scoped to the active search, so only trust it against the project's group count
  // once both the input and the debounced query it drives are clear.
  const hasSearchTerm = Boolean(searchInput || debouncedSearch);
  const hasNoAvailableGroups = !hasSearchTerm && assignedCount >= totalOrgGroups;
  const isGroupListTruncated = totalOrgGroups > GROUP_PAGE_SIZE;

  const noOptionsMessage = () => {
    if (hasSearchTerm) return "No groups match your search";
    return `The first ${GROUP_PAGE_SIZE} groups are already added. Search by name to find others.`;
  };

  return !hasNoAvailableGroups ? (
    <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col gap-4">
      <Controller
        control={control}
        name="group"
        render={({ field: { onChange, value }, fieldState: { error } }) => (
          <Field>
            <FieldLabel htmlFor="group">组</FieldLabel>
            <Combobox
              id="group"
              value={value}
              isClearable={false}
              onValueChange={onChange}
              placeholder="选择用户组..."
              searchAriaLabel="Search groups"
              autoFocus
              isError={Boolean(error)}
              isLoading={isGroupsFetching || searchInput !== debouncedSearch}
              options={isGroupsFetching ? [] : filteredGroupMembershipOrgs}
              onSearchChange={setSearchInput}
              getOptionValue={(option) => option.id}
              getOptionLabel={(option) => option.name}
              emptyMessage={noOptionsMessage}
            />
            <FieldDescription>
              {isGroupListTruncated ? "按名称搜索未列出的用户组。" : null}
            </FieldDescription>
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
              value={value}
              isClearable={false}
              onValueChange={onChange}
              options={roles ?? []}
              placeholder="选择角色..."
              searchAriaLabel="Search roles"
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
        <Button variant="ghost" type="button" onClick={onClose}>
          取消
        </Button>
        <Button
          variant={scopeVariant}
          type="submit"
          isPending={isSubmitting}
          isDisabled={isSubmitting}
        >
          添加
        </Button>
      </DialogFooter>
    </form>
  ) : (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {totalOrgGroups === 0
          ? `您的组织尚无用户组。请先在组织级别创建一个用户组，然后再将其添加到 ${hidesProjects(currentProject?.type) ? productLabel : "this project"}。`
          : "您组织中的所有用户组均已添加。要添加其他用户组，请先在组织级别创建一个。"}
      </p>
      <DialogFooter>
        <Button asChild variant="outline">
          <Link
            to={"/organizations/$orgId/access-management" as const}
            params={{ orgId }}
            search={{ selectedTab: "groups" }}
          >
            前往组织用户组 <ArrowRightIcon />
          </Link>
        </Button>
      </DialogFooter>
    </div>
  );
};

export const GroupModal = ({ popUp, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();
  const productLabel = getProjectLabel(currentProject?.type);

  return (
    <Dialog
      open={popUp?.group?.isOpen}
      onOpenChange={(isOpen) => handlePopUpToggle("group", isOpen)}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{`将用户组添加到 ${productLabel}`}</DialogTitle>
          <DialogDescription>
            选择一个组织用户组并分配其 {productLabel.toLowerCase()} 角色。
          </DialogDescription>
        </DialogHeader>
        <Content onClose={() => handlePopUpToggle("group", false)} />
      </DialogContent>
    </Dialog>
  );
};

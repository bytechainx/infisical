import { useMemo, useState } from "react";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";

import { GroupsUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionGroupActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { TGroupOrgMembership } from "@app/hooks/api/groups/types";

import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useOrgId, useOrgPermission } from "../permissions";
import { usePlanGate } from "../plan-gate";
import { failed, saved, toast } from "../toast";
import { RESTRICTED, type Sort } from "../ui";
import { type GroupDraft, GroupDialog } from "./group-dialog";
import { useDebounced } from "./use-debounced";

import styles from "../access.module.css";

const groupRoleSlug = (group: TGroupOrgMembership) =>
  group.role === "custom" ? (group.customRole?.slug ?? group.role) : group.role;

const draftOf = (group: TGroupOrgMembership): GroupDraft => ({
  id: group.id,
  name: group.name,
  slug: group.slug,
  roleSlug: groupRoleSlug(group)
});

const managedByColumn = (orgId: string): DataTableColumn<TGroupOrgMembership> => ({
  id: "managedBy",
  header: "管理者",
  render: (group) => (
    <Badge tone="outline">
      <Icon name="building" />
      {group.orgId !== orgId ? "根组织" : "子组织"}
    </Badge>
  )
});

const editReason = (linked: boolean, canEdit: boolean) => {
  if (linked) return "Managed by the root organization";
  return canEdit ? undefined : RESTRICTED;
};

const GroupRowMenu = ({
  group,
  linked,
  canEdit,
  canDelete,
  onManage,
  onDelete
}: {
  group: TGroupOrgMembership;
  linked: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onManage: () => void;
  onDelete: () => void;
}) => (
  <>
    <DropdownMenuItem
      onSelect={async () => {
        if (await copyText(group.id))
          toast({ tone: "neutral", title: "已将用户组 ID 复制到剪贴板" });
      }}
    >
      <Icon name="copy" />
      复制组 ID
    </DropdownMenuItem>
    {!linked && (
      <DropdownMenuItem disabledReason={canEdit ? undefined : RESTRICTED} onSelect={onManage}>
        <Icon name="user" />
        管理成员
      </DropdownMenuItem>
    )}
    <DropdownMenuSeparator />
    <DropdownMenuItem
      variant="destructive"
      disabledReason={canDelete ? undefined : RESTRICTED}
      onSelect={onDelete}
    >
      <Icon name="trash" />
      {linked ? "取消关联用户组" : "删除用户组"}
    </DropdownMenuItem>
  </>
);

const RemoveGroupDialog = ({
  group,
  onClose
}: {
  group: TGroupOrgMembership | undefined;
  onClose: () => void;
}) => {
  const orgId = useOrgId();
  const remove = useV4Adapter("access").useDeleteGroup();
  const linked = Boolean(group && group.orgId !== orgId);
  return (
    <AlertDialog open={Boolean(group)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText={linked ? "取消关联" : "删除"}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {linked
              ? `确定要取消用户组“${group?.name ?? ""}”与此子组织的关联吗？`
              : `确定要删除名为 ${group?.name ?? ""} 的用户组吗？`}
          </AlertDialogTitle>
          <AlertDialogDescription>此操作不可逆。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!group) return;
              try {
                await remove.mutateAsync({ id: group.id, organizationId: orgId });
                saved(
                  linked
                    ? "Successfully unlinked group from sub-organization"
                    : `Successfully deleted the group named ${group.name}`
                );
              } catch (error) {
                failed("Failed to delete group", error);
              }
              onClose();
            }}
          >
            {linked ? "取消关联" : "删除"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const OrgGroupsTab = () => {
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const go = useGo();
  const { permission } = useOrgPermission();
  const isSubOrg = useV4Session().organization.isSubOrganization;
  const groupsGate = usePlanGate("groups", GroupsUpgradeIntent, "organization.org-groups");
  const orgWord = isSubOrg ? "sub-organization" : "organization";
  const can = (action: OrgPermissionGroupActions) =>
    permission.can(action, OrgPermissionSubjects.Groups);
  const { data: roles = [] } = access.useOrgRoles(orgId);
  const update = access.useUpdateGroup();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const roleFilter = useMemo(
    () => filters.find((filter) => filter.field === "role")?.values ?? [],
    [filters]
  );
  const [sort, setSort] = useState<Sort>({ columnId: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("orgGroupsTable", 20);
  const [dialog, setDialog] = useState<{ group?: GroupDraft }>();
  const [deleting, setDeleting] = useState<TGroupOrgMembership>();
  const debouncedSearch = useDebounced(search.trim());
  const { data, isPending } = access.useOrgGroups({
    organizationId: orgId,
    offset: (page - 1) * perPage,
    limit: perPage,
    search: debouncedSearch,
    roles: roleFilter.length ? roleFilter : undefined,
    orderBy: sort.columnId,
    orderDirection: sort.direction
  });
  const groups = data?.groups ?? [];
  const totalCount = data?.totalCount ?? 0;
  const openDetail = (group: TGroupOrgMembership) => go(accessLinks.orgGroup(orgId, group.id));
  const canEdit = can(OrgPermissionGroupActions.Edit);

  const columns: DataTableColumn<TGroupOrgMembership>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      grow: true,
      render: (group) => (
        <RowLink link={go.link(accessLinks.orgGroup(orgId, group.id))}>{group.name}</RowLink>
      )
    },
    {
      id: "slug",
      header: "标识",
      sortable: true,
      grow: true,
      render: (group) => <span>{group.slug}</span>
    },
    {
      id: "role",
      header: "组织角色",
      sortable: true,
      render: (group) => (
        <span
          className={styles.roleSelect}
          onClick={(event) => event.stopPropagation()}
          role="presentation"
        >
          <Combobox
            label={`${group.name} 的组织角色`}
            value={groupRoleSlug(group)}
            disabledReason={canEdit ? undefined : RESTRICTED}
            options={roles.map((role) => ({ value: role.slug, label: role.name }))}
            onChange={async (role) => {
              try {
                await update.mutateAsync({ id: group.id, role, organizationId: orgId });
                saved("Successfully updated group role");
              } catch (error) {
                failed("Failed to update group role", error);
              }
            }}
          />
        </span>
      )
    },
    ...(isSubOrg ? [managedByColumn(orgId)] : [])
  ];

  const rowActions: DataTableRowActions<TGroupOrgMembership> = {
    inline: [
      {
        label: "编辑用户组",
        icon: "pencil",
        disabledReason: (group) => editReason(group.orgId !== orgId, canEdit),
        onSelect: (group) => setDialog({ group: draftOf(group) })
      }
    ],
    renderMenu: (group) => (
      <GroupRowMenu
        group={group}
        linked={group.orgId !== orgId}
        canEdit={canEdit}
        canDelete={can(OrgPermissionGroupActions.Delete)}
        onManage={() => openDetail(group)}
        onDelete={() => setDeleting(group)}
      />
    )
  };

  const searching = Boolean(debouncedSearch);
  const canCreate = can(OrgPermissionGroupActions.Create);
  return (
    <Stack gap="toolbar">
      <FilterBar
        label="组织用户组筛选器"
        editor="batched"
        fields={[
          {
            key: "role",
            label: "组织角色",
            type: "multi-select",
            options: roles.map((role) => ({ value: role.slug, label: role.name }))
          }
        ]}
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        search={
          <Input
            icon="search"
            aria-label={`搜索 ${orgWord} 用户组...`}
            placeholder={`搜索 ${orgWord} 用户组...`}
            slashShortcut
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        }
        actions={
          <Button
            variant="accent"
            icon="plus"
            disabledReason={canCreate ? undefined : RESTRICTED}
            onClick={() => !groupsGate.blocked() && setDialog({})}
          >
            {isSubOrg ? "添加" : "创建"}
          </Button>
        }
      />
      <DataTable
        label="组织用户组"
        rows={groups}
        columns={columns}
        rowActions={rowActions}
        getRowId={(group) => group.id}
        rowLabel={(group) => group.name}
        loading={isPending}
        loadingRows={10}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        empty={
          searching || roleFilter.length ? (
            <NoResultsState
              filters={roleFilter.length > 0}
              onClear={() => {
                setSearch("");
                setFilters([]);
                setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="user" title={`未找到 ${orgWord} 用户组`} />
          )
        }
        pagination={
          !isPending && totalCount > 0 ? (
            <Pagination
              label="组织用户组页面"
              variant="compact"
              page={page}
              total={totalCount}
              pageSize={perPage}
              pageSizeOptions={[10, 20, 50, 100]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPerPage(size);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      {dialog && (
        <GroupDialog
          key={dialog.group?.id ?? "new"}
          group={dialog.group}
          open
          onOpenChange={(open) => !open && setDialog(undefined)}
        />
      )}
      {groupsGate.upgradeGate}
      <RemoveGroupDialog group={deleting} onClose={() => setDeleting(undefined)} />
    </Stack>
  );
};

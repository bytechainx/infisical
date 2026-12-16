import { useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { UserRoundXIcon } from "lucide-react";

import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type { TGroupMembership } from "@app/hooks/api/groups/types";

import { useV4Adapter } from "../../data/adapters";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useProjectPermission } from "../permissions";
import { useProjectPlanGates } from "../plan-gate";
import { formatDate } from "../roles";
import { RESTRICTED, usePagedList } from "../ui";
import { GroupModal, RemoveGroupDialog } from "./group-modal";
import { GroupRoles } from "./group-roles";
import { accessLabel, accessNoun } from "./product";
import { useProjectScope } from "./scope";

export const ProjectGroupsTab = () => {
  const go = useGo();
  const scope = useProjectScope();
  const { projectId } = scope;
  const { permission } = useProjectPermission(projectId);
  const groups = useV4Adapter("access").useProjectGroups(projectId, scope.projectType);
  const gates = useProjectPlanGates();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TGroupMembership>();
  const canCreate = permission.can(ProjectPermissionActions.Create, ProjectPermissionSub.Groups);
  const canDelete = permission.can(ProjectPermissionActions.Delete, ProjectPermissionSub.Groups);

  const rows = useMemo(() => groups.data ?? [], [groups.data]);
  const list = usePagedList({
    table: "projectGroupsTable",
    rows,
    initialSort: { columnId: "name", direction: "asc" },
    matches: (row, needle) =>
      row.group.name.toLowerCase().includes(needle) ||
      row.group.slug.toLowerCase().includes(needle),
    compare: (a, b) => a.group.name.toLowerCase().localeCompare(b.group.name.toLowerCase())
  });

  const columns: DataTableColumn<TGroupMembership>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      grow: true,
      render: (row) => (
        <RowLink link={go.link(accessLinks.projectGroup(scope, row.group.id))}>
          {row.group.name}
        </RowLink>
      )
    },
    {
      id: "role",
      header: `${accessLabel(scope.projectType, "role")}`,
      render: (row) => (
        <GroupRoles
          projectId={projectId}
          groupId={row.group.id}
          groupName={row.group.name}
          roles={row.roles}
        />
      )
    },
    {
      id: "added",
      header: "添加于",
      render: (row) => <span>{formatDate(row.createdAt)}</span>
    }
  ];

  const rowActions: DataTableRowActions<TGroupMembership> = {
    renderMenu: (group) => (
      <DropdownMenuItem
        variant="destructive"
        disabledReason={canDelete ? undefined : RESTRICTED}
        onSelect={() => setRemoving(group)}
      >
        <Icon icon={UserRoundXIcon} />
        {`从 ${accessNoun(scope.projectType)} 移除用户组`}
      </DropdownMenuItem>
    )
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        editor="batched"
        label={`${accessLabel(scope.projectType, "group")} 筛选条件`}
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label={`搜索 ${accessLabel(scope.projectType, "groups").toLowerCase()}...`}
            placeholder={`搜索 ${accessLabel(scope.projectType, "groups").toLowerCase()}...`}
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={
          <Button
            variant="accent"
            icon="plus"
            disabledReason={canCreate ? undefined : RESTRICTED}
            onClick={() => {
              if (!gates.groupsBlocked()) setAdding(true);
            }}
          >
            {`将用户组添加到 ${accessNoun(scope.projectType)}`}
          </Button>
        }
      />
      <DataTable
        label={`${accessLabel(scope.projectType, "groups")}`}
        rows={list.pageRows}
        columns={columns}
        rowActions={rowActions}
        getRowId={(row) => row.group.id}
        rowLabel={(row) => row.group.name}
        loading={groups.isPending}
        loadingRows={10}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={
          (Boolean(groups.error) && (
            <EmptyState ghost={false} size="sm" icon="alert" title="无法加载用户组" />
          )) ||
          (list.search.trim() ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState
              size="sm"
              icon="user"
              title={`未找到 ${accessLabel(scope.projectType, "groups").toLowerCase()}`}
            />
          ))
        }
        pagination={groups.isPending ? undefined : list.pagination}
      />
      <GroupModal projectId={projectId} open={adding} onOpenChange={setAdding} />
      <RemoveGroupDialog
        projectId={projectId}
        group={removing?.group}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      />
      {gates.upgradeGate}
    </Stack>
  );
};

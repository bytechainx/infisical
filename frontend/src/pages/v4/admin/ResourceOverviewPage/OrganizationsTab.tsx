import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { OrgMembershipRole } from "@app/helpers/roles";
import type { OrganizationWithProjects } from "@app/hooks/api/admin/types";
import { OrgMembershipStatus } from "@app/hooks/api/organization/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { saved } from "../../access/toast";
import { useV4Adapter, useV4Mode } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { useGo, v4Path } from "../../links";
import { AddOrganizationDialog } from "./AddOrganizationDialog";
import { OrganizationMembersSheet } from "./OrganizationMembersSheet";
import { ConfirmDialog, Muted, pagination, plural, usePageReset, usePaging } from "./shared";

const hasAcceptedAdmin = (organization: OrganizationWithProjects) =>
  organization.members.some(
    (member) =>
      member.role === OrgMembershipRole.Admin && member.status === OrgMembershipStatus.Accepted
  );

export const OrganizationsTab = () => {
  const admin = useV4Adapter("admin");
  const session = useV4Session();
  const live = useV4Mode() === "live";
  const go = useGo();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 500);
  const paging = usePaging("ResourceOverviewOrgsTable", 10);
  const { data, isPending, error } = admin.useOrganizations({
    limit: paging.perPage,
    offset: paging.offset,
    searchTerm: debouncedSearch
  });
  const organizations = data?.organizations ?? [];
  const totalCount = data?.totalCount ?? 0;
  usePageReset(paging, totalCount);
  const accessOrganization = admin.useAccessOrganization();
  const deleteOrganization = admin.useDeleteOrganization();
  const [creating, setCreating] = useState(false);
  const [viewingId, setViewingId] = useState<string>();
  const [deleting, setDeleting] = useState<OrganizationWithProjects>();

  if (error) throw error;

  const isMember = (organization: OrganizationWithProjects) =>
    organization.members.some((member) => member.user.id === session.user.id);

  const join = async (organization: OrganizationWithProjects) => {
    try {
      await accessOrganization.mutateAsync(organization.id);
    } catch {
      return;
    }
    if (live) go(`${v4Path("/login/select-organization")}?org_id=${organization.id}`);
    saved("Successfully joined organization");
  };

  const columns: DataTableColumn<OrganizationWithProjects>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (organization) => organization.name,
      render: (organization) => (
        <RowButton
          title={organization.name || undefined}
          onClick={() => setViewingId(organization.id)}
        >
          {organization.name || <Muted>未设置</Muted>}
        </RowButton>
      )
    },
    {
      id: "members",
      header: "成员",
      width: 200,
      render: (organization) => (
        <Inline gap={8} align="center" wrap={false}>
          <span>{plural(organization.members.length, "member")}</span>
          {!hasAcceptedAdmin(organization) && (
            <Tooltip content="尚无管理员接受邀请。">
              <span role="img" aria-label="尚无管理员接受邀请">
                <Icon name="alert" size="var(--cipher-size-icon-small)" />
              </span>
            </Tooltip>
          )}
        </Inline>
      )
    },
    {
      id: "projects",
      header: "项目",
      width: 200,
      render: (organization) => plural(organization.projects.length, "project")
    }
  ];

  const rowActions: DataTableRowActions<OrganizationWithProjects> = {
    menuLabel: "Organization options",
    inline: [
      {
        label: "加入组织",
        icon: "user-plus",
        disabledReason: (organization) =>
          isMember(organization) ? "You are a member of this organization" : undefined,
        onSelect: join
      }
    ],
    renderMenu: (organization) => (
      <>
        <DropdownMenuItem onSelect={() => setViewingId(organization.id)}>
          <Icon name="user" />
          查看成员
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(organization)}>
          <Icon name="trash" />
          删除组织
        </DropdownMenuItem>
      </>
    )
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="组织筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索组织"
            placeholder="搜索组织..."
            slashShortcut
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              paging.setPage(1);
            }}
          />
        }
        actions={
          <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
            添加组织
          </Button>
        }
      />
      <DataTable
        label="组织"
        rows={organizations}
        columns={columns}
        loading={isPending}
        loadingRows={paging.perPage > 10 ? 10 : paging.perPage}
        getRowId={(organization) => organization.id}
        rowLabel={(organization) => organization.name}
        rowActions={rowActions}
        empty={
          debouncedSearch ? (
            <NoResultsState
              onClear={() => {
                setSearch("");
                paging.setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="building" title="未找到组织" />
          )
        }
        pagination={pagination(paging, totalCount, "Organization pages")}
      />
      <AddOrganizationDialog open={creating} onOpenChange={setCreating} />
      <OrganizationMembersSheet
        organization={organizations.find((organization) => organization.id === viewingId)}
        onOpenChange={(open) => !open && setViewingId(undefined)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={`删除组织 ${deleting?.name ?? ""}？`}
        confirmText="删除"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteOrganization.mutateAsync(deleting.id);
          saved("Successfully deleted organization");
        }}
      />
    </Stack>
  );
};

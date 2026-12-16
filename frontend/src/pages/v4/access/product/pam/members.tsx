import { useEffect, useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { useSearch } from "@tanstack/react-router";
import { UserXIcon } from "lucide-react";

import {
  ProjectPermissionMemberActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import type { TWorkspaceUser } from "@app/hooks/api/users/types";

import { useV4Adapter } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import { accessLinks } from "../../links";
import { useGo } from "../../navigation";
import { useProjectPermission } from "../../permissions";
import { personName } from "../../project/member-access";
import { useProjectScope } from "../../project/scope";
import { failed, saved } from "../../toast";
import { Muted, RESTRICTED, RoleBadges, usePagedList } from "../../ui";
import { ProductRemoveDialog, ProductRoleDialog, ProductRoleField } from "./product-dialogs";

const SELF_REASON = "You cannot modify your own membership";

const displayName = (member: TWorkspaceUser) =>
  personName(member.user) ?? (member.user.username || member.inviteEmail);

const AddMemberDialog = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const go = useGo();
  const scope = useProjectScope();
  const { projectId } = scope;
  const access = useV4Adapter("access");
  const addUsers = useV4Adapter("pam").useAddProductUserMember();
  const members = access.useProjectUsers(projectId);
  const candidates = access.useAvailableProjectUsers(projectId, scope.projectType);
  const requesterEmail = useSearch({
    strict: false,
    select: (search) => (search as { requesterEmail?: string })?.requesterEmail
  });
  const [users, setUsers] = useState<string[]>([]);
  const [role, setRole] = useState<string>(ProjectMembershipRole.Member);
  const [pending, setPending] = useState(false);

  const available = useMemo(() => candidates.data ?? [], [candidates.data]);
  const requesterIsMember = Boolean(
    requesterEmail && members.data?.some((member) => member.user.username === requesterEmail)
  );
  const requester = requesterEmail
    ? available.find((user) => user.username === requesterEmail)
    : undefined;
  const requesterId = requester?.id;

  useEffect(() => {
    if (requesterId && !requesterIsMember) setUsers([requesterId]);
  }, [requesterId, requesterIsMember]);

  const close = () => {
    setUsers([]);
    setRole(ProjectMembershipRole.Member);
    if (requesterEmail) go(accessLinks.project(scope));
    onOpenChange(false);
  };

  const submit = async () => {
    setPending(true);
    try {
      await addUsers.mutateAsync({ userIds: users, role, projectId });
      saved(`Successfully added ${users.length === 1 ? "member" : "members"}`);
      close();
    } catch (error) {
      failed("Failed to add members", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>添加成员</DialogTitle>
        </DialogHeader>
        <form
          id="add-pam-members"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="用户">
              <Combobox
                multiple
                label="用户"
                placeholder="选择一个或多个用户..."
                disabled={candidates.isPending}
                emptyText="所有组织成员均已添加。"
                options={available.map((user) => ({
                  value: user.id,
                  label: personName(user) ?? user.email ?? user.username
                }))}
                value={users}
                onChange={setUsers}
              />
            </Field>
            <Field label="产品角色">
              <ProductRoleField id="pam-add-member-role" value={role} onChange={setRole} />
            </Field>
            {requesterEmail && requesterIsMember && (
              <Alert tone="bad">请求的用户已是此产品的成员。</Alert>
            )}
            {requesterEmail && !requesterIsMember && requester && (
              <Alert tone="info">
                {`分配角色以向 ${personName(requester) ?? requester.email ?? requester.username} 授予访问权限。`}
              </Alert>
            )}
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            取消
          </Button>
          <Button
            variant="accent"
            type="submit"
            form="add-pam-members"
            loading={pending}
            disabledReason={users.length ? undefined : "Select at least one user first"}
          >
            {users.length > 1 ? "添加成员" : "添加成员"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const PamMembersTab = () => {
  const scope = useProjectScope();
  const { projectId } = scope;
  const pam = useV4Adapter("pam");
  const session = useV4Session();
  const { permission } = useProjectPermission(projectId);
  const members = useV4Adapter("access").useProjectUsers(projectId);
  const removeMember = pam.useRemoveProductUserMember();
  const updateMember = pam.useUpdateProductUserMember();
  const requesterEmail = useSearch({
    strict: false,
    select: (search) => (search as { requesterEmail?: string })?.requesterEmail
  });
  const [adding, setAdding] = useState(Boolean(requesterEmail));
  const [editing, setEditing] = useState<TWorkspaceUser>();
  const [removing, setRemoving] = useState<TWorkspaceUser>();

  useEffect(() => {
    if (requesterEmail) setAdding(true);
  }, [requesterEmail]);

  const canCreate = permission.can(
    ProjectPermissionMemberActions.Create,
    ProjectPermissionSub.Member
  );
  const canEdit = permission.can(ProjectPermissionMemberActions.Edit, ProjectPermissionSub.Member);
  const canDelete = permission.can(
    ProjectPermissionMemberActions.Delete,
    ProjectPermissionSub.Member
  );
  const isSelf = (member: TWorkspaceUser) => member.user.email === session.user.email;

  const rows = useMemo(() => members.data ?? [], [members.data]);
  const list = usePagedList({
    table: "pamMembersTable",
    rows,
    initialSort: { columnId: "name", direction: "asc" },
    matches: (member, needle) =>
      [
        member.user.firstName,
        member.user.lastName,
        member.user.username,
        member.user.email,
        member.inviteEmail
      ].some((value) => value?.toLowerCase().includes(needle)),
    compare: (a, b, column) => {
      const value = (member: TWorkspaceUser) =>
        (column === "email" ? member.user.email : displayName(member))?.toLowerCase();
      const [left, right] = [value(a), value(b)];
      if (!left) return 1;
      if (!right) return -1;
      return left.localeCompare(right);
    }
  });

  const columns: DataTableColumn<TWorkspaceUser>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      grow: true,
      render: (member) => (
        <Inline gap={8} align="center">
          <span title={displayName(member) ?? undefined}>
            {displayName(member) ?? <Muted>-</Muted>}
          </span>
          {member.user.isOrgMembershipPending && (
            <Badge
              reason="Access begins once they accept their organization invitation."
              tone="outline"
            >
              待接受邀请
            </Badge>
          )}
        </Inline>
      )
    },
    {
      id: "email",
      header: "邮箱",
      sortable: true,
      grow: true,
      render: (member) => (
        <span>{member.user.email || member.inviteEmail || member.user.username}</span>
      )
    },
    {
      id: "role",
      header: "产品角色",
      render: (member) => <RoleBadges roles={member.roles} />
    }
  ];

  const rowActions: DataTableRowActions<TWorkspaceUser> = {
    menuDisabledReason: (member) => (isSelf(member) ? SELF_REASON : undefined),
    renderMenu: (member) => (
      <>
        <DropdownMenuItem
          disabledReason={canEdit ? undefined : RESTRICTED}
          onSelect={() => setEditing(member)}
        >
          <Icon name="pencil" />
          编辑产品角色
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={canDelete ? undefined : RESTRICTED}
          onSelect={() => setRemoving(member)}
        >
          <Icon icon={UserXIcon} />
          移除成员
        </DropdownMenuItem>
      </>
    )
  };

  const remove = async () => {
    const member = removing;
    setRemoving(undefined);
    if (!member) return;
    try {
      await removeMember.mutateAsync({ projectId, userId: member.user.id });
      saved("Member removed");
    } catch (error) {
      failed("Failed to remove member", error);
    }
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="成员筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索成员..."
            placeholder="搜索成员..."
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={
          <Button
            variant="accent"
            icon="user-plus"
            disabledReason={canCreate ? undefined : RESTRICTED}
            onClick={() => setAdding(true)}
          >
            添加成员
          </Button>
        }
      />
      <DataTable
        label="成员"
        rows={list.pageRows}
        columns={columns}
        rowActions={rowActions}
        getRowId={(member) => member.id}
        rowLabel={(member) => displayName(member) ?? member.id}
        loading={members.isPending}
        loadingRows={10}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={
          (Boolean(members.error) && (
            <EmptyState ghost={false} size="sm" icon="alert" title="无法加载成员" />
          )) ||
          (list.search.trim() ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState size="sm" icon="user" title="未找到成员" />
          ))
        }
        pagination={members.isPending ? undefined : list.pagination}
      />
      <AddMemberDialog open={adding} onOpenChange={setAdding} />
      <ProductRoleDialog
        key={editing?.id}
        open={Boolean(editing)}
        onOpenChange={(next) => !next && setEditing(undefined)}
        name={editing ? (displayName(editing) ?? "this member") : ""}
        currentRole={editing?.roles[0]?.role ?? ProjectMembershipRole.Member}
        onSave={(role) =>
          updateMember.mutateAsync({ projectId, userId: editing?.user.id ?? "", role })
        }
        successMessage="Role updated"
        failureMessage="Failed to update role"
      />
      <ProductRemoveDialog
        open={Boolean(removing)}
        onOpenChange={(next) => !next && setRemoving(undefined)}
        title={`移除 ${removing ? (displayName(removing) ?? "this member") : ""}？`}
        description="他们将失去对此产品的访问权限。"
        confirmText="移除"
        actionLabel="移除成员"
        onConfirm={remove}
      />
    </Stack>
  );
};

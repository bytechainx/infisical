import { useEffect, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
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
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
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
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultProductMemberOf } from "@app/hooks/api/agentVault/types";

import { useV4Adapter } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import { useProjectPermission } from "../../permissions";
import { useProjectScope } from "../../project/scope";
import { failed, saved } from "../../toast";
import { RESTRICTED } from "../../ui";
import { InviteMembersDialog } from "./members-invite-dialog";
import {
  ChangeRoleDialog,
  memberDisplayName,
  PendingInvitationBadge,
  ProductRoleBadge,
  useMemberList
} from "./shared";

type UserMember = TAgentVaultProductMemberOf<AgentVaultMemberType.User>;

const SELF_REASON = "You cannot modify your own membership";

export const AgentVaultMembersTab = () => {
  const { projectId } = useProjectScope();
  const session = useV4Session();
  const { permission } = useProjectPermission(projectId);
  const revoke = useV4Adapter("agentVault").useRevokeMembers(projectId);
  const list = useMemberList(projectId, AgentVaultMemberType.User);
  const requesterEmail = useSearch({
    strict: false,
    select: (search) => (search as { requesterEmail?: string }).requesterEmail
  });
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<UserMember>();
  const [removing, setRemoving] = useState<UserMember>();

  const canAdd = permission.can(ProjectPermissionMemberActions.Create, ProjectPermissionSub.Member);

  useEffect(() => {
    if (requesterEmail && canAdd) setInviting(true);
  }, [requesterEmail, canAdd]);

  const columns: DataTableColumn<UserMember>[] = [
    {
      id: "name",
      header: "名称",
      grow: true,
      render: (member) => {
        const name = [member.firstName, member.lastName].filter(Boolean).join(" ");
        return name ? <span title={name}>{name}</span> : null;
      }
    },
    {
      id: "email",
      header: "邮箱",
      grow: true,
      render: (member) => <span>{member.email || member.username}</span>
    },
    {
      id: "role",
      header: "产品角色",
      render: (member) => (
        <Inline gap={8}>
          <ProductRoleBadge role={member.role} />
          {member.isOrgMembershipPending && <PendingInvitationBadge />}
        </Inline>
      )
    }
  ];

  const remove = async () => {
    const member = removing;
    setRemoving(undefined);
    if (!member) return;
    try {
      await revoke.mutateAsync({ userIds: [member.id] });
      saved(`${memberDisplayName(member)} removed`);
    } catch (error) {
      failed("Failed to remove user", error);
    }
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="用户筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索用户..."
            placeholder="搜索用户..."
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={
          <Button
            variant="accent"
            icon="user-plus"
            disabledReason={canAdd ? undefined : RESTRICTED}
            onClick={() => setInviting(true)}
          >
            添加用户
          </Button>
        }
      />
      <DataTable
        label="用户"
        rows={list.rows}
        columns={columns}
        rowActions={{
          menuDisabledReason: (member) => (member.id === session.user.id ? SELF_REASON : undefined),
          renderMenu: (member) => (
            <>
              <DropdownMenuItem onSelect={() => setEditing(member)}>
                <Icon name="user" />
                更改角色
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(member)}>
                <Icon icon={UserXIcon} />
                移除
              </DropdownMenuItem>
            </>
          )
        }}
        getRowId={(member) => member.id}
        rowLabel={memberDisplayName}
        loading={list.isPending}
        loadingRows={10}
        empty={
          (Boolean(list.error) && (
            <EmptyState ghost={false} size="sm" icon="alert" title="无法加载用户" />
          )) ||
          (list.searching ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState size="sm" icon="user" title="暂无用户" />
          ))
        }
        pagination={list.pagination}
      />
      <InviteMembersDialog projectId={projectId} open={inviting} onOpenChange={setInviting} />
      <ChangeRoleDialog
        projectId={projectId}
        member={editing}
        onOpenChange={(open) => !open && setEditing(undefined)}
      />
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="移除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`移除 ${removing ? memberDisplayName(removing) : "user"}？`}</AlertDialogTitle>
            <AlertDialogDescription>
              他们将失去获授的所有访问包、服务和技能。其持有的任何活动会话将在下次代理轮询时停止访问对应主机。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              移除用户
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};

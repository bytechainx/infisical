import { useState } from "react";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Trash2Icon } from "lucide-react";

import {
  ProjectPermissionIdentityActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultProductMemberOf } from "@app/hooks/api/agentVault/types";

import { useV4Adapter } from "../../../data/adapters";
import { useV4Session } from "../../../data/session/contract";
import { accessLinks } from "../../links";
import { useGo } from "../../navigation";
import { useProjectPermission } from "../../permissions";
import { AddProjectIdentitySheet } from "../../project/identity-add-sheet";
import { useProjectScope } from "../../project/scope";
import { failed, saved } from "../../toast";
import { RESTRICTED } from "../../ui";
import { ChangeRoleDialog, ProductRoleBadge, useMemberList } from "./shared";

type IdentityMember = TAgentVaultProductMemberOf<AgentVaultMemberType.MachineIdentity>;

const ManagedByBadge = ({ identity }: { identity: IdentityMember }) => {
  const { organization } = useV4Session();
  if (identity.isManagedByAgentVault)
    return (
      <Badge tone="accent">
        <Icon name="agent-lock" />
        代理保险库
      </Badge>
    );
  return (
    <Badge tone="outline">
      <Icon name="building" />
      {organization.isSubOrganization && organization.id === identity.orgId
        ? "子组织"
        : "组织"}
    </Badge>
  );
};

export const AgentVaultIdentitiesTab = () => {
  const go = useGo();
  const scope = useProjectScope();
  const { projectId } = scope;
  const av = useV4Adapter("agentVault");
  const { permission } = useProjectPermission(projectId);
  const revoke = av.useRevokeMembers(projectId);
  const deleteManaged = av.useDeleteManagedIdentity(projectId);
  const list = useMemberList(projectId, AgentVaultMemberType.MachineIdentity);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<IdentityMember>();
  const [removing, setRemoving] = useState<IdentityMember>();

  const canAdd = permission.can(
    ProjectPermissionIdentityActions.Create,
    ProjectPermissionSub.Identity
  );

  const columns: DataTableColumn<IdentityMember>[] = [
    {
      id: "name",
      header: "名称",
      grow: true,
      render: (identity) => (
        <RowLink link={go.link(accessLinks.projectIdentity(scope, identity.id))}>
          {identity.name}
        </RowLink>
      )
    },
    {
      id: "role",
      header: "产品角色",
      render: (identity) => <ProductRoleBadge role={identity.role} />
    },
    {
      id: "managed",
      header: "管理者",
      render: (identity) => <ManagedByBadge identity={identity} />
    }
  ];

  const remove = async () => {
    const identity = removing;
    setRemoving(undefined);
    if (!identity) return;
    try {
      if (identity.isManagedByAgentVault) {
        await deleteManaged.mutateAsync({ identityId: identity.id });
        saved(`${identity.name} deleted`);
      } else {
        await revoke.mutateAsync({ machineIdentityIds: [identity.id] });
        saved(`${identity.name} removed`);
      }
    } catch (error) {
      failed(
        identity.isManagedByAgentVault
          ? "Failed to delete machine identity"
          : "Failed to remove machine identity",
        error
      );
    }
  };

  const managed = Boolean(removing?.isManagedByAgentVault);
  const verb = managed ? "Delete" : "Remove";

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="机器身份筛选条件"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索机器身份..."
            placeholder="搜索机器身份..."
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={
          <Button
            variant="accent"
            icon="plus"
            disabledReason={canAdd ? undefined : RESTRICTED}
            onClick={() => setAdding(true)}
          >
            添加机器身份
          </Button>
        }
      />
      <DataTable
        label="机器身份"
        rows={list.rows}
        columns={columns}
        rowActions={{
          renderMenu: (identity) => (
            <>
              <DropdownMenuItem onSelect={() => setEditing(identity)}>
                <Icon name="user" />
                更改角色
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(identity)}>
                <Icon icon={Trash2Icon} />
                {identity.isManagedByAgentVault ? "删除" : "移除"}
              </DropdownMenuItem>
            </>
          )
        }}
        getRowId={(identity) => identity.id}
        rowLabel={(identity) => identity.name}
        loading={list.isPending}
        loadingRows={10}
        empty={
          (Boolean(list.error) && (
            <EmptyState
              ghost={false}
              size="sm"
              icon="alert"
              title="无法加载机器身份"
            />
          )) ||
          (list.searching ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState size="sm" icon="machine" title="暂无机器身份" />
          ))
        }
        pagination={list.pagination}
      />
      <AddProjectIdentitySheet projectId={projectId} open={adding} onOpenChange={setAdding} />
      <ChangeRoleDialog
        projectId={projectId}
        member={editing}
        onOpenChange={(open) => !open && setEditing(undefined)}
      />
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText={verb.toLowerCase()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`${verb} ${removing?.name ?? "machine identity"}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {managed
                ? "此机器身份由 Agent Vault 管理。删除它将同时移除该身份及其访问权限。此操作无法撤销。"
                : "它将失去对此项目以及授予它的所有访问包、服务和技能的访问权限。由于机器身份不由 Agent Vault 管理，因此不会被删除。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              {verb}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};

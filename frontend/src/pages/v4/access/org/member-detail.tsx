import { useState } from "react";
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
import { Card } from "@infisical/cipher/ui/card";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { DetailLayout, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { CopyValue } from "@infisical/cipher/ui/sensitive-editor";
import { useParams } from "@tanstack/react-router";
import { BanIcon, MailIcon, UserCheckIcon } from "lucide-react";

import {
  OrgPermissionGroupActions,
  OrgPermissionMemberActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { TGroupWithProjectMemberships } from "@app/hooks/api/groups/types";
import type { OrgUser } from "@app/hooks/api/users/types";
import { OrgAccessControlTabSections } from "@app/types/org";

import { copyText } from "../../clipboard";
import { RoleSelect } from "../../components/role-select";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { TruncatedValue } from "../../networking/truncated-value";
import { AuditLogsTab } from "../../organization/AuditLogsPage/AuditLogsPage";
import { useOrgPageScope } from "../../shell/page-scope";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useOrgId, useOrgPermission } from "../permissions";
import { formatDateTime, orgRoleName, orgRoleSlug } from "../roles";
import { failed, saved, toast } from "../toast";
import {
  AccessRestricted,
  EditDetailsButton,
  ListToolbar,
  usePagedList,
  RESTRICTED,
  orgPermission
} from "../ui";
import { useCustomRoleGate } from "./custom-role-gate";
import { Dash, MetadataBadges, VerifiedMark } from "./detail-parts";
import { type InviteLink, InviteUsersSheet } from "./invite-users-sheet";
import { type MetadataEntry, MetadataEditor, metadataErrors } from "./metadata-editor";
import { ProjectMembershipsSection } from "./project-memberships";
import { displayName, useIsSelf } from "./users";

import css from "./org.module.css";

const statusOf = (membership: OrgUser) => {
  if (!membership.isActive)
    return { label: "已停用", tone: "outline" as const, icon: BanIcon };
  return membership.status === "invited"
    ? { label: "已邀请", tone: "info" as const, icon: MailIcon }
    : { label: "启用", tone: "ok" as const, icon: UserCheckIcon };
};

const EditMembershipDialog = ({
  membership,
  open,
  onOpenChange
}: {
  membership: OrgUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const { data: roles = [] } = access.useOrgRoles(orgId);
  const update = access.useUpdateOrgMembership();
  const customRoleGate = useCustomRoleGate("organization.user-details-by-id");
  const [role, setRole] = useState(() => orgRoleSlug(roles, membership));
  const [metadata, setMetadata] = useState<MetadataEntry[]>(() =>
    membership.metadata.map(({ key, value }) => ({ key, value }))
  );
  const [errors, setErrors] = useState<{ key?: string; value?: string }[]>();
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>更新成员关系</DialogTitle>
        </DialogHeader>
        <form
          id="update-org-membership"
          onSubmit={async (event) => {
            event.preventDefault();
            const next = metadataErrors(metadata);
            setErrors(next);
            if (next.some((e) => e.key || e.value) || customRoleGate.blocked(role)) return;
            setPending(true);
            try {
              await update.mutateAsync({
                organizationId: orgId,
                membershipId: membership.id,
                role,
                metadata: metadata.map((m) => ({ key: m.key.trim(), value: m.value.trim() }))
              });
              saved("Successfully updated user organization role");
              onOpenChange(false);
            } catch (error) {
              failed("Failed to update user", error);
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={24}>
            <Field label="更新组织角色">
              <RoleSelect
                label="更新组织角色"
                placeholder="选择角色..."
                value={role}
                roles={roles}
                onChange={(next) => !customRoleGate.blocked(next) && setRole(next)}
              />
            </Field>
            <MetadataEditor
              addLabel="Add key"
              entries={metadata}
              errors={errors}
              onChange={setMetadata}
            />
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="primary" type="submit" form="update-org-membership" loading={pending}>
            更新
          </Button>
        </DialogFooter>
      </DialogContent>
      {customRoleGate.upgradeGate}
    </Dialog>
  );
};

const UserGroupsSection = ({ username }: { username: string }) => {
  const go = useGo();
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const canEdit = permission.can(OrgPermissionGroupActions.Edit, OrgPermissionSubjects.Groups);
  const { data: groups = [], isPending } = access.useUserGroupMemberships(username);
  const removeUser = access.useRemoveUserFromGroup();
  const [removing, setRemoving] = useState<TGroupWithProjectMemberships>();
  const list = usePagedList({
    table: "userGroupsTable",
    rows: groups,
    perPage: 10,
    initialSort: { columnId: "name", direction: "asc" },
    matches: (group, needle) => group.name.toLowerCase().includes(needle),
    compare: (a, b) => a.name.localeCompare(b.name)
  });
  const columns: DataTableColumn<TGroupWithProjectMemberships>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      render: (group) => (
        <RowLink link={go.link(accessLinks.orgGroup(orgId, group.id))}>{group.name}</RowLink>
      )
    }
  ];

  const rowActions: DataTableRowActions<TGroupWithProjectMemberships> = {
    renderMenu: (group) => (
      <DropdownMenuItem
        variant="destructive"
        disabledReason={canEdit ? undefined : RESTRICTED}
        onSelect={() => setRemoving(group)}
      >
        <Icon name="trash" />
        从用户组取消分配
      </DropdownMenuItem>
    )
  };

  return (
    <>
      <Card
        variant="framed"
        title="组"
        action={
          <ListToolbar search={list.search} onSearch={list.setSearch} placeholder="搜索组" />
        }
      >
        <DataTable
          label={`${username} 的用户组`}
          rows={list.pageRows}
          columns={columns}
          rowActions={rowActions}
          getRowId={(group) => group.id}
          rowLabel={(group) => group.name}
          loading={isPending}
          sort={list.sort}
          onSortChange={list.setSort}
          pagination={list.pagination}
          empty={
            groups.length ? (
              <NoResultsState onClear={() => list.setSearch("")} />
            ) : (
              <EmptyState
                size="sm"
                icon="user"
                title="此用户尚未被分配到任何用户组"
                description="从用户组页面添加此用户。"
              />
            )
          }
        />
      </Card>
      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>确定要将用户从用户组中取消分配吗？</AlertDialogTitle>
            <AlertDialogDescription>
              他们将失去通过此用户组获得的所有访问权限。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!removing) return;
                try {
                  await removeUser.mutateAsync({
                    groupId: removing.id,
                    slug: removing.slug,
                    username
                  });
                  saved("User removed from group successfully");
                } catch (error) {
                  failed("Failed to remove user from group", error);
                }
                setRemoving(undefined);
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

const MemberAuditLogs = ({ userId }: { userId: string }) => {
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const { data: plan } = useV4Adapter("auditLogs").usePlan(orgId);
  if (
    !plan?.auditLogs ||
    !permission.can(OrgPermissionMemberActions.Read, OrgPermissionSubjects.Member)
  )
    return null;
  return <AuditLogsTab actorId={userId} />;
};

export const OrgMemberDetail = () => {
  const scope = useOrgPageScope();
  const { membershipId } = useParams({ from: "/v4/organizations/$orgId/members/$membershipId" });
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const go = useGo();
  const isSelf = useIsSelf();
  const isSubOrg = useV4Session().organization.isSubOrganization;
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: membership, isPending } = access.useOrgMembership(orgId, membershipId);
  const { data: roles = [] } = access.useOrgRoles(orgId);
  const update = access.useUpdateOrgMembership();
  const remove = access.useDeleteOrgMembership();
  const resendInvite = access.useResendOrgInvite();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [resending, setResending] = useState(false);
  const [inviteLinks, setInviteLinks] = useState<readonly InviteLink[]>();
  const backHref = accessLinks.org(orgId, OrgAccessControlTabSections.Member);
  const back = () => go(backHref);
  if (permissionPending || isPending) return <Loader size="page" label="正在加载用户" />;
  if (!permission.can(OrgPermissionMemberActions.Read, OrgPermissionSubjects.Member))
    return (
      <AccessRestricted
        missing={[orgPermission(OrgPermissionMemberActions.Read, OrgPermissionSubjects.Member)]}
      />
    );
  if (!membership)
    return (
      <EmptyState
        icon="user"
        title="未找到用户"
        actions={
          <Button variant="outline" onClick={back}>
            返回用户
          </Button>
        }
      />
    );
  const { user } = membership;
  const self = isSelf(user);
  const name = displayName(user);
  const status = statusOf(membership);
  const canEdit = permission.can(OrgPermissionMemberActions.Edit, OrgPermissionSubjects.Member);
  const canCreate = permission.can(OrgPermissionMemberActions.Create, OrgPermissionSubjects.Member);
  const email = user.email ?? membership.inviteEmail;

  const setActive = async (isActive: boolean) => {
    try {
      await update.mutateAsync({ organizationId: orgId, membershipId, isActive });
      saved(
        isActive
          ? "Successfully activated user in organization"
          : "Successfully deactivated user in organization"
      );
    } catch (error) {
      failed("Failed to update user", error);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const signupToken = await resendInvite.mutateAsync({ membershipId });
      if (signupToken) setInviteLinks([signupToken]);
      else saved("Successfully resent org invitation");
    } catch (error) {
      failed("Failed to resend org invitation", error);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className={css.detailPage}>
      <Stack gap={24}>
        <PageHeader
          scope={scope}
          breadcrumb={[{ label: "组织用户", link: go.link(backHref) }]}
          title={name ?? user.username}
          actions={
            !self && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" iconRight="more">
                    选项
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={async () => {
                      if (await copyText(user.id))
                        toast({ tone: "neutral", title: "用户 ID 已复制到剪贴板" });
                    }}
                  >
                    <Icon name="copy" />
                    复制用户 ID
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabledReason={canEdit ? undefined : RESTRICTED}
                    onSelect={() => setEditing(true)}
                  >
                    <Icon name="pencil" />
                    编辑用户
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabledReason={canEdit ? undefined : RESTRICTED}
                    onSelect={() => (membership.isActive ? setDeactivating(true) : setActive(true))}
                  >
                    <Icon name="user" />
                    {membership.isActive ? "停用用户" : "激活用户"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabledReason={
                      permission.can(
                        OrgPermissionMemberActions.Delete,
                        OrgPermissionSubjects.Member
                      )
                        ? undefined
                        : RESTRICTED
                    }
                    onSelect={() => setRemoving(true)}
                  >
                    <Icon name="trash" />
                    移除用户
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          }
        />
        <DetailLayout
          asideLabel="Details"
          aside={
            <Card
              variant="framed"
              title="详情"
              action={
                !self && (
                  <EditDetailsButton
                    label="编辑用户"
                    allowed={canEdit}
                    onClick={() => setEditing(true)}
                  />
                )
              }
            >
              <Stack gap={16}>
                <DataList
                  variant="props"
                  density="compact"
                  items={[
                    ["Name", name ?? <Dash key="name" />],
                    [
                      "ID",
                      <TruncatedValue
                        key="id"
                        value={user.id}
                        copyLabel="Copy user ID to clipboard"
                      />
                    ],
                    [
                      "Email",
                      email ? (
                        <CopyValue key="email" value={email} label="复制用户邮箱">
                          {email} <VerifiedMark verified={user.isEmailVerified} />
                        </CopyValue>
                      ) : (
                        <Dash key="email" />
                      )
                    ],
                    ...(user.username !== email ? [["Username", user.username] as const] : []),
                    ["Organization role", orgRoleName(roles, membership)],
                    [
                      "Status",
                      <Badge key="status" tone={status.tone}>
                        <Icon icon={status.icon} />
                        {status.label}
                      </Badge>
                    ],
                    ["Last login method", membership.lastLoginAuthMethod ?? <Dash key="method" />],
                    [
                      "Last logged in",
                      membership.lastLoginTime ? (
                        formatDateTime(membership.lastLoginTime)
                      ) : (
                        <Dash key="time" />
                      )
                    ],
                    ["Metadata", <MetadataBadges key="metadata" items={membership.metadata} />]
                  ]}
                />
                {membership.isActive &&
                  !isSubOrg &&
                  (membership.status === "invited" || membership.status === "verified") && (
                    <Button
                      variant="primary"
                      loading={resending}
                      disabledReason={canCreate ? undefined : RESTRICTED}
                      onClick={resend}
                    >
                      重新发送邀请
                    </Button>
                  )}
              </Stack>
            </Card>
          }
        >
          <div className={css.column}>
            <ProjectMembershipsSection
              subject="user"
              subjectId={membership.id}
              subjectName={user.username}
              username={user.username}
              canEdit={canEdit}
              canAdd={!self}
              addAllowed
            />
            <UserGroupsSection username={user.username} />
            <MemberAuditLogs userId={user.id} />
          </div>
        </DetailLayout>
      </Stack>
      {editing && <EditMembershipDialog membership={membership} open onOpenChange={setEditing} />}
      <InviteUsersSheet
        open={Boolean(inviteLinks)}
        links={inviteLinks}
        onOpenChange={(open) => !open && setInviteLinks(undefined)}
      />
      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`确定要移除用户名为 ${user.username} 的成员吗？`}
            </AlertDialogTitle>
            <AlertDialogDescription>他们将失去对该组织的访问权限。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                try {
                  await remove.mutateAsync({ orgId, membershipId });
                  saved("Successfully removed user from org");
                  back();
                } catch (error) {
                  failed("Failed to remove user from org", error);
                  setRemoving(false);
                }
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={deactivating} onOpenChange={setDeactivating}>
        <AlertDialogContent tone="danger" confirmText="停用">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {`确定要停用用户名为 ${user.username} 的成员吗？`}
            </AlertDialogTitle>
            <AlertDialogDescription>在重新激活前，他们将失去访问权限。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                await setActive(false);
                setDeactivating(false);
              }}
            >
              停用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

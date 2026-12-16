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
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon, type IconName } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, InlineItem, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { formatDistanceToNow } from "date-fns";

import {
  OrgPermissionIdentityActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import type { IdentityAuthMethod } from "@app/hooks/api/identities/enums";
import {
  type IdentityMembershipSearchResult,
  SearchIdentitiesScope
} from "@app/hooks/api/identities/types";
import { OrgIdentityOrderBy } from "@app/hooks/api/organization/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectAccessControlTabs } from "@app/types/project";

import { ProviderLabel } from "../../components/provider-label";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { orgHref } from "../../links";
import { projectBase } from "../../shell/navigation";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useOrgId, useOrgPermission } from "../permissions";
import { DELETE_PROTECTED } from "../project/identity-common";
import { formatDateTime } from "../roles";
import { failed, saved } from "../toast";
import { Muted, RoleBadges, type Sort, RESTRICTED } from "../ui";
import {
  type AuthIdentity,
  AuthMethodFormSheet,
  AuthMethodViewSheet,
  authMethodName,
  LockBadge,
  RemoveAuthMethodDialog,
  sortedMethods
} from "./auth-methods";
import { AuthTemplatesSection } from "./auth-templates";
import { CreateIdentitySheet } from "./create-identity-sheet";
import { useDebounced } from "./use-debounced";

import styles from "../access.module.css";

type ScopeTab = "organization" | "project" | "all";
type Row = IdentityMembershipSearchResult;

const TAB_TO_SCOPE: Record<ScopeTab, SearchIdentitiesScope[]> = {
  all: [SearchIdentitiesScope.OrganizationScope, SearchIdentitiesScope.ProjectScope],
  organization: [SearchIdentitiesScope.OrganizationScope],
  project: [SearchIdentitiesScope.ProjectScope]
};

const ORDER_BY: Record<string, OrgIdentityOrderBy> = {
  name: OrgIdentityOrderBy.Name,
  role: OrgIdentityOrderBy.Role,
  lastUsed: OrgIdentityOrderBy.LastLogin
};

export const lastUsedLabel = (lastLoginTime?: string | null) => {
  if (!lastLoginTime) return "Never";
  const date = new Date(lastLoginTime);
  if (Number.isNaN(date.getTime())) return "Never";
  if (Date.now() - date.getTime() < 60_000) return "Just now";
  return `${formatDistanceToNow(date)} ago`;
};

const signInOf = (
  row: Row
): { tone: "ok" | "bad" | "warn" | "neutral"; icon: IconName; label: string } => {
  const locked = row.identity.activeLockoutAuthMethods;
  if (locked.length)
    return {
      tone: "bad",
      icon: "lock",
      label: `${locked.map(authMethodName).join(", ")} 已被锁定`
    };
  if (!row.identity.authMethods.length)
    return { tone: "warn", icon: "alert", label: "无身份验证方式" };
  if (!row.lastLoginTime) return { tone: "neutral", icon: "info", label: "从未登录" };
  return { tone: "ok", icon: "check-c", label: "已登录" };
};

const authIdentityOf = (row: Row): AuthIdentity => ({
  id: row.identity.id,
  name: row.identity.name,
  authMethods: row.identity.authMethods,
  activeLockoutAuthMethods: row.identity.activeLockoutAuthMethods
});

const managedByLabel = (isSubOrg: boolean, owned: boolean) => {
  if (!isSubOrg) return "Organization";
  return owned ? "Sub-organization" : "Root organization";
};

const deleteLabel = (deleteProtected: boolean, owned: boolean) => {
  if (deleteProtected) return "Delete is blocked by delete protection";
  return owned ? "Delete machine identity" : "Remove from sub-organization";
};

export const DeleteIdentityLabel = ({
  owned,
  deleteProtected
}: {
  owned: boolean;
  deleteProtected: boolean;
}) => <>{deleteLabel(owned && deleteProtected, owned)}</>;

const AuthMethodsSubmenu = ({
  identity,
  canEditAuth,
  onView,
  onAdd
}: {
  identity: Row["identity"];
  canEditAuth: boolean;
  onView: (method: IdentityAuthMethod) => void;
  onAdd: () => void;
}) => {
  const locked = new Set(identity.activeLockoutAuthMethods);
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Icon name="key" />
        管理身份验证方式
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {sortedMethods(identity.authMethods).map((method) => (
          <DropdownMenuItem key={method} onSelect={() => onView(method)}>
            <ProviderLabel kind="identity-auth" value={method} size="sm" />
            {locked.has(method) && <Icon name="lock" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem disabledReason={canEditAuth ? undefined : RESTRICTED} onSelect={onAdd}>
          <Icon name="plus" />
          添加认证方式
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
};

export const RemoveIdentityDialog = ({
  identity,
  owned,
  onClose,
  onRemoved
}: {
  identity: { id: string; name: string } | undefined;
  owned: boolean;
  onClose: () => void;
  onRemoved?: () => void;
}) => {
  const orgId = useOrgId();
  const deleteIdentity = useV4Adapter("access").useDeleteOrgIdentity();
  const name = identity?.name ?? "machine identity";
  return (
    <AlertDialog open={Boolean(identity)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText={owned ? "删除" : "移除"}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {owned ? `删除 ${name}？` : `确定要从此子组织中移除 ${name} 吗？`}
          </AlertDialogTitle>
          <AlertDialogDescription>此操作无法撤销。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!identity) return;
              onClose();
              try {
                await deleteIdentity.mutateAsync({ identityId: identity.id, orgId });
                saved(
                  owned
                    ? "Successfully deleted machine identity"
                    : "Successfully removed machine identity from sub-organization"
                );
                onRemoved?.();
              } catch (error) {
                failed("Failed to delete machine identity", error);
              }
            }}
          >
            {owned ? "删除" : "移除"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const OrgIdentitiesTab = () => {
  const access = useV4Adapter("access");
  const orgId = useOrgId();
  const go = useGo();
  const { permission } = useOrgPermission();
  const isSubOrg = useV4Session().organization.isSubOrganization;
  const can = (action: OrgPermissionIdentityActions) =>
    permission.can(action, OrgPermissionSubjects.Identity);
  const canCreate = can(OrgPermissionIdentityActions.Create);
  const canEdit = can(OrgPermissionIdentityActions.Edit);
  const canEditAuth = can(OrgPermissionIdentityActions.EditAuth);
  const canDelete = can(OrgPermissionIdentityActions.Delete);
  const [scope, setScope] = useState<ScopeTab>("organization");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("identityTable", 10);
  const [sort, setSort] = useState<Sort>({ columnId: "name", direction: "asc" });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Row>();
  const [authForm, setAuthForm] = useState<{
    identity: AuthIdentity;
    method?: IdentityAuthMethod;
  }>();
  const [authView, setAuthView] = useState<{
    identity: AuthIdentity;
    method: IdentityAuthMethod;
  }>();
  const [removingAuth, setRemovingAuth] = useState<{
    identity: AuthIdentity;
    method: IdentityAuthMethod;
  }>();
  const debouncedSearch = useDebounced(search.trim());
  const searchPayload = debouncedSearch
    ? { $or: [{ name: { $contains: debouncedSearch } }, { role: { $contains: debouncedSearch } }] }
    : {};
  const { data, isPending } = access.useSearchOrgIdentities({
    orgId,
    offset: (page - 1) * perPage,
    limit: perPage,
    orderBy: ORDER_BY[sort.columnId] ?? OrgIdentityOrderBy.Name,
    orderDirection: sort.direction === "asc" ? OrderByDirection.ASC : OrderByDirection.DESC,
    scope: TAB_TO_SCOPE[scope],
    search: searchPayload
  });
  const { data: counts } = access.useCountOrgIdentities({
    orgId,
    scope: TAB_TO_SCOPE.all,
    search: searchPayload
  });
  const rows = data?.identities ?? [];
  const totalCount = data?.totalCount ?? 0;
  const searching = Boolean(debouncedSearch);
  const live = (identity: AuthIdentity) => {
    const row = rows.find((entry) => entry.identity.id === identity.id);
    return row ? authIdentityOf(row) : identity;
  };

  const projectHref = (row: Row) => {
    if (!row.project) return accessLinks.org(orgId);
    if (row.project.type === ProjectType.SecretManager || row.project.type === ProjectType.KMS)
      return accessLinks.projectIdentity(
        { orgId, projectId: row.project.id, projectType: row.project.type },
        row.identity.id
      );
    return orgHref(
      orgId,
      `${projectBase(row.project.type, row.project.id)}/access-management?selectedTab=${ProjectAccessControlTabs.Identities}`
    );
  };
  const isProjectScoped = (row: Row) => row.scope === SearchIdentitiesScope.ProjectScope;
  const isOwned = (row: Row) => row.identity.orgId === orgId;
  const openDetail = (row: Row) =>
    go(isProjectScoped(row) ? projectHref(row) : accessLinks.orgIdentity(orgId, row.identity.id));

  const columns: DataTableColumn<Row>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      primary: true,
      grow: true,
      minWidth: 160,
      text: (row) => row.identity.name,
      render: (row) => {
        const locked = row.identity.activeLockoutAuthMethods;
        return (
          <RowLink
            link={go.link(
              isProjectScoped(row)
                ? projectHref(row)
                : accessLinks.orgIdentity(orgId, row.identity.id)
            )}
          >
            {row.identity.name}
            {locked.length > 0 && (
              <span className={styles.linkBadges}>
                <LockBadge label={`已锁定：${locked.map(authMethodName).join(", ")}`} />
              </span>
            )}
          </RowLink>
        );
      }
    },
    {
      id: "role",
      header: "角色",
      sortable: true,
      grow: true,
      render: (row) => <RoleBadges roles={row.roles} />
    },
    {
      id: "managedBy",
      header: "管理者",
      grow: true,
      render: (row) =>
        isProjectScoped(row) ? (
          <Badge tone="outline">
            <Icon name="folder" />
            {row.project?.name ?? "项目"}
          </Badge>
        ) : (
          <Badge tone="outline">
            <Icon name="building" />
            {managedByLabel(isSubOrg, isOwned(row))}
          </Badge>
        )
    },
    {
      id: "authMethods",
      header: "认证方式",
      grow: true,
      maxWidth: 320,
      text: (row) => sortedMethods(row.identity.authMethods).map(authMethodName).join(", "),
      render: (row) => {
        const methods = sortedMethods(row.identity.authMethods);
        const [first, ...rest] = methods;
        if (!first) return <Muted>无</Muted>;
        if (!rest.length) return <ProviderLabel kind="identity-auth" value={first} />;
        return (
          <Tooltip content={methods.map(authMethodName).join(", ")}>
            <Inline gap={6} align="center" wrap={false}>
              <InlineItem truncate>
                <ProviderLabel kind="identity-auth" value={first} />
              </InlineItem>
              <InlineItem shrink={false}>
                <Badge tone="soft">+{rest.length} 更多</Badge>
              </InlineItem>
            </Inline>
          </Tooltip>
        );
      }
    },
    {
      id: "signIn",
      header: "登录",
      text: (row) => signInOf(row).label,
      render: (row) => {
        const { tone, icon, label } = signInOf(row);
        return (
          <StatusText tone={tone} icon={icon}>
            {label}
          </StatusText>
        );
      }
    },
    {
      id: "lastUsed",
      header: "上次使用",
      sortable: true,
      text: (row) => lastUsedLabel(row.lastLoginTime),
      render: (row) =>
        row.lastLoginTime && row.lastLoginAuthMethod ? (
          <Tooltip
            content={`上次使用 ${authMethodName(row.lastLoginAuthMethod)} 登录，${formatDateTime(row.lastLoginTime)}`}
          >
            <span>{lastUsedLabel(row.lastLoginTime)}</span>
          </Tooltip>
        ) : (
          <Muted>{lastUsedLabel(row.lastLoginTime)}</Muted>
        )
    }
  ];

  const rowActions: DataTableRowActions<Row> = {
    renderMenu: (row) =>
      isProjectScoped(row) ? (
        <DropdownMenuItem onSelect={() => openDetail(row)}>
          <Icon name="external" />
          在项目中打开
        </DropdownMenuItem>
      ) : (
        <>
          <DropdownMenuItem
            disabledReason={canEdit ? undefined : RESTRICTED}
            onSelect={() => openDetail(row)}
          >
            <Icon name="pencil" />
            {isOwned(row) ? "编辑机器身份" : "编辑成员资格"}
          </DropdownMenuItem>
          {isOwned(row) && (
            <AuthMethodsSubmenu
              identity={row.identity}
              canEditAuth={canEditAuth}
              onView={(method) => setAuthView({ identity: authIdentityOf(row), method })}
              onAdd={() => setAuthForm({ identity: authIdentityOf(row) })}
            />
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabledReason={
              (!canDelete && RESTRICTED) ||
              (isOwned(row) && row.identity.hasDeleteProtection ? DELETE_PROTECTED : undefined)
            }
            onSelect={() => setDeleting(row)}
          >
            <Icon name="trash" />
            {deleteLabel(isOwned(row) && row.identity.hasDeleteProtection, isOwned(row))}
          </DropdownMenuItem>
        </>
      )
  };

  let empty = { title: "尚未向此组织添加任何机器身份" };
  if (scope === "project") empty = { title: "未找到项目机器身份" };
  const allCount = (counts?.organization ?? 0) + (counts?.project ?? 0) || undefined;

  return (
    <Stack gap={32}>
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
              placeholder="按名称或角色搜索机器身份..."
              aria-label="按名称或角色搜索机器身份"
              slashShortcut
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          }
          actions={
            <>
              <Tabs
                variant="segmented"
                label="机器身份作用域"
                value={scope}
                onChange={(value) => {
                  setScope(value as ScopeTab);
                  setPage(1);
                }}
                tabs={[
                  { value: "organization", label: "组织", count: allCount && counts?.organization },
                  { value: "project", label: "项目", count: allCount && counts?.project },
                  { value: "all", label: "全部", count: allCount }
                ]}
              />
              <Button
                variant="accent"
                icon="plus"
                disabledReason={canCreate ? undefined : RESTRICTED}
                onClick={() => setCreating(true)}
              >
                {isSubOrg ? "添加" : "创建"}
              </Button>
            </>
          }
        />
        <DataTable
          label="组织机器身份"
          rows={rows}
          columns={columns}
          rowActions={rowActions}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.identity.name}
          loading={isPending}
          loadingRows={perPage}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          empty={
            searching ? (
              <NoResultsState
                onClear={() => {
                  setSearch("");
                  setPage(1);
                }}
              />
            ) : (
              <EmptyState size="sm" icon="machine" title={empty.title} />
            )
          }
          pagination={
            !isPending && totalCount > 0 ? (
              <Pagination
                label="机器身份页面"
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
      </Stack>
      <AuthTemplatesSection />
      <CreateIdentitySheet open={creating} onOpenChange={setCreating} />
      {authForm && (
        <AuthMethodFormSheet
          key={`${authForm.identity.id}-${authForm.method ?? "new"}`}
          identity={live(authForm.identity)}
          method={authForm.method}
          open
          onOpenChange={(open) => !open && setAuthForm(undefined)}
        />
      )}
      {authView && (
        <AuthMethodViewSheet
          identity={live(authView.identity)}
          method={authView.method}
          open
          onOpenChange={(open) => !open && setAuthView(undefined)}
          onEdit={() => {
            setAuthForm(authView);
            setAuthView(undefined);
          }}
          onRemove={() => {
            setRemovingAuth(authView);
            setAuthView(undefined);
          }}
        />
      )}
      {removingAuth && (
        <RemoveAuthMethodDialog
          identity={removingAuth.identity}
          method={removingAuth.method}
          onClose={() => setRemovingAuth(undefined)}
        />
      )}
      <RemoveIdentityDialog
        identity={deleting?.identity}
        owned={Boolean(deleting && isOwned(deleting))}
        onClose={() => setDeleting(undefined)}
      />
    </Stack>
  );
};

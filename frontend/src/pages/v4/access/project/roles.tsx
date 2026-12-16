import { useCallback, useEffect, useState } from "react";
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
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { WrenchIcon } from "lucide-react";

import { CustomRolesUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import { FolderAccessControlsUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  ProjectPermissionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { findProjectDefaultRole, isCustomProjectRole } from "@app/helpers/roles";
import { ProjectType } from "@app/hooks/api/projects/types";
import type { TProjectRole } from "@app/hooks/api/roles/types";

import { useV4Adapter } from "../../data/adapters";
import { UpgradeGate } from "../../license";
import { useBillingSubscription } from "../../license/product-icon";
import { accessLinks } from "../links";
import { useGo } from "../navigation";
import { useProjectPermission } from "../permissions";
import { failed, saved } from "../toast";
import { RESTRICTED, usePagedList } from "../ui";
import { accessLabel } from "./product";
import { RoleListRoleSheet, type RoleSheetMode } from "./role-list-role-sheet";
import { useProjectScope } from "./scope";

import accessStyles from "../access.module.css";
import styles from "./tokens-roles.module.css";

type ProjectRoleRow = Omit<TProjectRole, "permissions">;

const DEFAULT_REASON =
  "Cannot delete the project's default role. Set a different default role to allow deletion.";

export const ProjectRolesTab = () => {
  const scope = useProjectScope();
  const { projectId } = scope;
  const go = useGo();
  const access = useV4Adapter("access");
  const { permission } = useProjectPermission(projectId);
  const { data: roles = [], isPending } = access.useProjectRoles(projectId, scope.projectType);
  const deleteRole = access.useDeleteProjectRole();
  const projectSettings = useV4Adapter("projectSettings");
  const project = projectSettings.useProject(projectId).data;
  const updateProject = projectSettings.useUpdateProject();
  const navigate = useNavigate();
  const createRequested = useSearch({
    strict: false,
    select: (search) => Boolean((search as { createRole?: boolean }).createRole)
  });
  const [sheet, setSheet] = useState<{ open: boolean; mode: RoleSheetMode; key: number }>({
    open: false,
    mode: { kind: "create" },
    key: 0
  });
  const [deleting, setDeleting] = useState<ProjectRoleRow>();
  const [upgrade, setUpgrade] = useState<"rbac" | "folder-access">();
  const subscription = useBillingSubscription();
  const isCertManager = scope.projectType === ProjectType.CertificateManager;
  const canOfferFolderAccess =
    scope.projectType === ProjectType.SecretManager && !subscription?.secretsFolderRbac;
  const canCreate = permission.can(ProjectPermissionActions.Create, ProjectPermissionSub.Role);
  const canEdit = permission.can(ProjectPermissionActions.Edit, ProjectPermissionSub.Role);
  const canDelete = permission.can(ProjectPermissionActions.Delete, ProjectPermissionSub.Role);
  const isAdmin = Boolean(projectSettings.useMembershipFacts(projectId).data?.isAdmin);
  const supportsDefaultRole = scope.projectType === ProjectType.SecretManager;
  const defaultRole = findProjectDefaultRole(roles, project);
  const isDefault = (role: ProjectRoleRow) => defaultRole?.id === role.id;

  const openSheet = useCallback(
    (mode: RoleSheetMode) => {
      if (subscription && !subscription.rbac) {
        setUpgrade("rbac");
        return;
      }
      setSheet((current) => ({ open: true, mode, key: current.key + 1 }));
    },
    [subscription]
  );
  const hasRbac = subscription?.rbac;
  const createReady = canCreate && !isCertManager && hasRbac !== undefined;
  useEffect(() => {
    if (!createRequested || !createReady) return;
    if (hasRbac)
      setSheet((current) => ({ open: true, mode: { kind: "create" }, key: current.key + 1 }));
    else setUpgrade("rbac");
    navigate({
      to: ".",
      search: ((prev: Record<string, unknown>) => ({ ...prev, createRole: false })) as never,
      replace: true
    });
  }, [createRequested, createReady, hasRbac, navigate]);

  const openRole = (role: ProjectRoleRow) => go(accessLinks.projectRole(scope, role.slug));

  const list = usePagedList<ProjectRoleRow>({
    table: "projectRolesTable",
    rows: roles,
    initialSort: { columnId: "source", direction: "asc" },
    matches: (role, needle) =>
      role.name.toLowerCase().includes(needle) || role.slug.toLowerCase().includes(needle),
    compare: (a, b, column) => {
      if (column === "source")
        return Number(isCustomProjectRole(a.slug)) - Number(isCustomProjectRole(b.slug));
      if (column === "slug") return a.slug.toLowerCase().localeCompare(b.slug.toLowerCase());
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    }
  });

  const setDefault = async (role: ProjectRoleRow) => {
    if (isCustomProjectRole(role.slug) && subscription && !subscription.rbac) {
      setUpgrade("rbac");
      return;
    }
    try {
      await updateProject.mutateAsync({ projectId, defaultMembershipRoleSlug: role.slug });
      saved("Successfully updated default membership role");
    } catch (error) {
      failed("Failed to update default membership role", error);
    }
  };

  const remove = async (role: ProjectRoleRow) => {
    try {
      await deleteRole.mutateAsync({ projectId, projectType: scope.projectType, id: role.id });
      saved(`${accessLabel(scope.projectType, "role")} "${role.name}" deleted`);
    } catch (error) {
      failed(`Failed to delete ${accessLabel(scope.projectType, "role").toLowerCase()}`, error);
    }
  };

  const columns: DataTableColumn<ProjectRoleRow>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      grow: true,
      render: (role) => (
        <RowLink link={go.link(accessLinks.projectRole(scope, role.slug))}>
          {role.name}
          {isDefault(role) && (
            <span className={accessStyles.linkBadges}>
              <Badge
                reason={`Users added to this project will be assigned the ${role.name} role unless otherwise specified.`}
                tone="info"
              >
                默认
              </Badge>
            </span>
          )}
        </RowLink>
      )
    },
    {
      id: "slug",
      header: "标识",
      sortable: true,
      grow: true,
      render: (role) => <span>{role.slug}</span>
    },
    {
      id: "source",
      header: "来源",
      sortable: true,
      render: (role) =>
        isCustomProjectRole(role.slug) ? (
          <span className={styles.source}>
            <Icon icon={WrenchIcon} size="var(--cipher-size-icon-caption)" />
            自定义
          </span>
        ) : (
          <span className={styles.source}>
            <Icon name="server" size="var(--cipher-size-icon-caption)" />
            平台
          </span>
        )
    }
  ];

  const rowActions: DataTableRowActions<ProjectRoleRow> = {
    inline: isCertManager
      ? []
      : [
          {
            label: "复制角色",
            icon: "copy",
            disabledReason: () => (canCreate ? undefined : RESTRICTED),
            onSelect: (role) => openSheet({ kind: "duplicate", source: role })
          }
        ],
    renderMenu: (role) => {
      const custom = isCustomProjectRole(role.slug);
      const roleIsDefault = isDefault(role);
      return (
        <>
          <DropdownMenuItem
            disabledReason={canEdit ? undefined : RESTRICTED}
            onSelect={() => openRole(role)}
          >
            {custom ? <Icon name="pencil" /> : <Icon name="eye" />}
            {custom ? "编辑角色" : "查看角色"}
          </DropdownMenuItem>
          {supportsDefaultRole && !roleIsDefault && (
            <DropdownMenuItem
              disabledReason={
                isAdmin ? undefined : "Only project admins can change the default role"
              }
              onSelect={() => setDefault(role)}
            >
              <Icon name="id-card" />
              设为默认角色
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabledReason={
              (!custom && "Built-in roles can't be deleted") ||
              (!canDelete && RESTRICTED) ||
              (roleIsDefault ? DEFAULT_REASON : undefined)
            }
            onSelect={() => setDeleting(role)}
          >
            <Icon name="trash" />
            删除角色
          </DropdownMenuItem>
        </>
      );
    }
  };

  return (
    <Stack gap="toolbar">
      <FilterBar
        editor="batched"
        label={`${accessLabel(scope.projectType, "role")} 筛选条件`}
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label={`搜索 ${accessLabel(scope.projectType, "roles").toLowerCase()}...`}
            placeholder={`搜索 ${accessLabel(scope.projectType, "roles").toLowerCase()}...`}
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
        actions={
          !isCertManager && (
            <Button
              variant="accent"
              icon="plus"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={() => openSheet({ kind: "create" })}
            >
              {`添加 ${accessLabel(scope.projectType, "role").toLowerCase()}`}
            </Button>
          )
        }
      />
      <DataTable
        label={`${accessLabel(scope.projectType, "roles")}`}
        rows={list.pageRows}
        columns={columns}
        rowActions={rowActions}
        getRowId={(role) => role.id}
        rowLabel={(role) => role.name}
        loading={isPending}
        loadingRows={10}
        sort={list.sort}
        onSortChange={list.setSort}
        empty={
          roles.length ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState size="sm" icon="id-badge" title="此项目没有任何角色" />
          )
        }
        pagination={isPending ? undefined : list.pagination}
      />
      {sheet.key > 0 && (
        <RoleListRoleSheet
          key={sheet.key}
          projectId={projectId}
          roles={roles}
          open={sheet.open}
          mode={sheet.mode}
          onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        />
      )}
      <UpgradeGate
        paywallKey="project.role"
        isOpen={upgrade === "rbac"}
        onOpenChange={(open) => !open && setUpgrade(undefined)}
        intent={{ ...CustomRolesUpgradeIntent, isEnterpriseFeature: false }}
        alternative={
          canOfferFolderAccess
            ? {
                title: "仅需文件夹级访问权限？",
                description:
                  "文件夹访问控制无需自定义角色即可向用户和机器身份授予特定环境和文件夹的访问权限。该功能包含在密钥管理 Pro 版中。",
                actionLabel: "查看 Pro 方案",
                onSelect: () => setUpgrade("folder-access")
              }
            : undefined
        }
      />
      <UpgradeGate
        paywallKey="project.role.folder-access"
        isOpen={upgrade === "folder-access"}
        onOpenChange={(open) => !open && setUpgrade(undefined)}
        intent={FolderAccessControlsUpgradeIntent}
      />
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      >
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`删除“${deleting?.name ?? `${accessLabel(scope.projectType, "role").toLowerCase()}`}”？`}</AlertDialogTitle>
            <AlertDialogDescription>
              将删除该角色及其策略。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleting) remove(deleting);
                setDeleting(undefined);
              }}
            >
              删除角色
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};

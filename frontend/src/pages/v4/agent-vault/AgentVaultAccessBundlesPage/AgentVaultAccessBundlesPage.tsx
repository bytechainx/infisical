import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowAction,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { canManageAgentVaultAccessBundles } from "@app/helpers/agentVaultPermissions";
import { allResourcesSearch, isAllResourcesView } from "@app/helpers/agentVaultResourceView";
import { AgentVaultGrantTargetType } from "@app/hooks/api/agentVault/enums";
import type { TAgentVaultAccessBundleListItem } from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useDebounce } from "@app/hooks/useDebounce";
import { useResetPageHelper } from "@app/hooks/useResetPageHelper";

import { useProjectPermission } from "../../access/permissions";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { PageLoader } from "../../shell/project-gate";
import {
  CreateSessionButton,
  CreateSessionSheet,
  type TSessionAccessBundle
} from "../AgentVaultSessionsPage/create-session-sheet";
import { AccessBundleDialog, DeleteAccessBundleDialog } from "../resources/access-bundle-dialogs";
import { AgentVaultDocs, nameList, plural } from "../resources/agent-vault-utils";
import { ManageAccessSheet } from "../resources/manage-access-sheet";
import { DateCell, descriptionLine, ServiceGlyphList } from "../resources/shared";

import css from "../resources/resources.module.css";

const route = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/");
const listRoute = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/access-bundles");
const detailRoute = v4Path(
  "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
);
const servicesRoute = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/services");
const TABLE = "agentVaultAccessBundlesTable";
const SORTABLE = ["name", "serviceCount", "createdAt"] as const;
type TSortColumn = (typeof SORTABLE)[number];
const DEFAULT_SORT = {
  columnId: "createdAt" as TSortColumn,
  direction: "desc" as const
};

const AccessBundles = ({
  orgId,
  projectId,
  isAll
}: {
  orgId: string;
  projectId: string;
  isAll: boolean;
}) => {
  const resources = useV4Adapter("agentVaultResources");
  const navigate = useNavigate();
  const { permission } = useProjectPermission(projectId);
  const canManageBundles = canManageAgentVaultAccessBundles(permission);
  const detailSearch = isAll ? allResourcesSearch : undefined;
  const canBundles = (action: ProjectPermissionAgentVaultAccessBundleActions) =>
    permission.can(action, ProjectPermissionSub.AgentVaultAccessBundles);
  const canCreateBundles = canBundles(ProjectPermissionAgentVaultAccessBundleActions.Create);
  const canEditBundles = canBundles(ProjectPermissionAgentVaultAccessBundleActions.Edit);
  const canDeleteBundles = canBundles(ProjectPermissionAgentVaultAccessBundleActions.Delete);
  const canManageBundleMembers = canBundles(
    ProjectPermissionAgentVaultAccessBundleActions.ManageMembers
  );
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [sort, setSort] = useState<{
    columnId: TSortColumn;
    direction: "asc" | "desc";
  }>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize(TABLE, 20);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<TAgentVaultAccessBundleListItem>();
  const [deleting, setDeleting] = useState<TAgentVaultAccessBundleListItem>();
  const [managing, setManaging] = useState<TAgentVaultAccessBundleListItem>();
  const [startingSession, setStartingSession] = useState<{ accessBundle?: TSessionAccessBundle }>();
  useAgentVaultCreateIntent(() => setCreating(true), canCreateBundles);

  const { data, isPending } = resources.useAccessBundles(projectId, {
    search: debouncedSearch.trim() || undefined,
    granted: isAll ? undefined : true,
    orderBy: sort.columnId,
    orderDirection: sort.direction,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const { data: requiringSetup } = resources.useAccessBundles(
    projectId,
    { requiresSetup: true, granted: true, limit: 100 },
    { enabled: !isAll }
  );
  const bundles = data?.accessBundles ?? [];
  const totalCount = data?.totalCount ?? 0;
  const needingSetup = requiringSetup?.accessBundles ?? [];
  const needingSetupCount = requiringSetup?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset: (page - 1) * perPage, setPage });

  const isFiltered = Boolean(debouncedSearch.trim());
  const openDetail = (bundle: { id: string }) =>
    navigate({
      to: detailRoute,
      params: { orgId, projectId, accessBundleId: bundle.id },
      search: detailSearch
    });

  const columns: DataTableColumn<TAgentVaultAccessBundleListItem>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      sortable: true,
      grow: true,
      minWidth: 240,
      text: (bundle) => bundle.name,
      render: (bundle) => (
        <span className={css.linkWrap}>
          <RowLink
            link={{
              to: detailRoute,
              params: { orgId, projectId, accessBundleId: bundle.id },
              search: detailSearch
            }}
          >
            {bundle.name}
          </RowLink>
        </span>
      ),
      secondary: (bundle) => descriptionLine(bundle.description)
    },
    {
      id: "serviceCount",
      header: "服务",
      sortable: true,
      width: 128,
      render: (bundle) => (
        <ServiceGlyphList
          label={`${bundle.name} 中的服务`}
          services={[
            ...bundle.hostPatterns.map((hostPattern) => ({
              key: `host:${hostPattern}`,
              name: hostPattern,
              hostPattern
            })),
            ...bundle.nativeServices.map((service) => ({
              key: `native:${service.name}`,
              name: service.name,
              type: service.type
            }))
          ]}
        />
      )
    },
    {
      id: "members",
      header: "成员",
      width: 128,
      render: (bundle) =>
        canManageBundleMembers ? (
          <Button
            variant="link"
            underline="always"
            onClick={(event) => {
              event.stopPropagation();
              setManaging(bundle);
            }}
          >
            {plural(bundle.memberCount, "member")}
          </Button>
        ) : (
          <span>{plural(bundle.memberCount, "member")}</span>
        )
    },
    {
      id: "createdAt",
      header: "已创建",
      sortable: true,
      width: 128,
      render: (bundle) => <DateCell value={bundle.createdAt} />
    },
    {
      id: "setup",
      header: "设置",
      hideHeader: true,
      width: 144,
      render: (bundle) =>
        bundle.servicesRequiringSetup.length > 0 ? (
          <Badge
            reason={`Your personal values are missing for ${nameList(bundle.servicesRequiringSetup.map((service) => service.name))}.`}
            tone="warn"
            icon="alert"
          >
            需要配置
          </Badge>
        ) : (
          false
        )
    }
  ];

  const hasMenu = canManageBundleMembers || canDeleteBundles;
  const startSessionAction: DataTableRowAction<TAgentVaultAccessBundleListItem> = {
    label: "创建会话",
    icon: "id-card",
    onSelect: (bundle) => setStartingSession({ accessBundle: bundle })
  };
  const editAction: DataTableRowAction<TAgentVaultAccessBundleListItem> = {
    label: "编辑访问包",
    icon: "pencil",
    onSelect: setEditing
  };
  let inlineActions: DataTableRowActions<TAgentVaultAccessBundleListItem>["inline"];
  if (!isAll)
    inlineActions = canEditBundles ? [startSessionAction, editAction] : [startSessionAction];
  else if (canEditBundles) inlineActions = [editAction];
  const rowActions: DataTableRowActions<TAgentVaultAccessBundleListItem> | undefined =
    inlineActions || hasMenu
      ? {
          menuLabel: "Access bundle options",
          inline: inlineActions,
          renderMenu: hasMenu
            ? (bundle) => (
                <>
                  {canManageBundleMembers && (
                    <DropdownMenuItem onSelect={() => setManaging(bundle)}>
                      <Icon name="users" />
                      管理访问权限
                    </DropdownMenuItem>
                  )}
                  {canManageBundleMembers && canDeleteBundles && <DropdownMenuSeparator />}
                  {canDeleteBundles && (
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(bundle)}>
                      <Icon name="trash" />
                      删除访问包
                    </DropdownMenuItem>
                  )}
                </>
              )
            : undefined
        }
      : undefined;

  let empty = (
    <EmptyState
      size="sm"
      media="bare"
      icon="package"
      title="尚未向您授予任何访问包"
      description="请联系管理员为您授予访问包。"
    />
  );
  if (isFiltered) empty = <NoResultsState onClear={() => setSearch("")} />;
  else if (canManageBundles && !isAll)
    empty = (
      <EmptyState
        size="sm"
        media="bare"
        icon="package"
        title="尚未向您授予任何访问包"
        description="直接授予您或通过用户组授予您的访问包将显示在此处。"
        actions={
          <Button
            variant="outline"
            onClick={() =>
              navigate({ to: listRoute, params: { orgId, projectId }, search: allResourcesSearch })
            }
          >
            查看所有访问包
          </Button>
        }
      />
    );
  else if (isAll && canCreateBundles)
    empty = (
      <EmptyState
        size="sm"
        media="bare"
        icon="package"
        title="暂无访问包"
        description="服务包（Bundle）用于将代理在单次会话中可访问的服务归为一组。"
        actions={
          <Button variant="outline" icon="plus" onClick={() => setCreating(true)}>
            创建访问包
          </Button>
        }
      />
    );

  return (
    <TooltipProvider>
      <PageTitle title={isAll ? "所有访问包" : "访问包"} />
      <Stack gap={24}>
        <PageHeader
          title={isAll ? "所有访问包" : "访问包"}
          description={
            isAll
              ? "将 Agent 所需的服务和技能打包分组，然后将其授予使用该 Agent 的人员和身份。"
              : "已授予您的访问包。从其中一个启动会话，即可为 Agent 提供其服务。"
          }
          badges={
            <DocumentationLink href={AgentVaultDocs.accessBundles} subject="access bundles" />
          }
          actions={
            isAll ? (
              canCreateBundles && (
                <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
                  创建访问包
                </Button>
              )
            ) : (
              <CreateSessionButton
                orgId={orgId}
                projectId={projectId}
                onClick={() => setStartingSession({})}
              />
            )
          }
        />
        {!isAll && needingSetup.length > 0 && (
          <Alert
            tone="warn"
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  navigate({
                    to: servicesRoute,
                    params: { orgId, projectId },
                    search: { requiresSetup: true }
                  })
                }
              >
                在服务上配置
              </Button>
            }
          >
            {`${needingSetupCount === 1
                ? `${needingSetup[0].name} has services that require your personal values.`
                : `${needingSetupCount} access bundles have services that require your personal values.`} 在您完成设置之前，会话无法访问这些服务。`}
          </Alert>
        )}
        <FilterBar
          label="访问包筛选条件"
          searchValue={search}
          search={
            <Input
              icon="search"
              aria-label="搜索访问包"
              placeholder="搜索访问包..."
              slashShortcut
              maxLength={255}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          }
        />
        <DataTable
          label="访问包"
          rows={bundles}
          columns={columns}
          loading={isPending}
          getRowId={(bundle) => bundle.id}
          rowLabel={(bundle) => bundle.name}
          rowActions={rowActions}
          sort={sort}
          onSortChange={(next) => {
            setSort(
              SORTABLE.includes(next.columnId as TSortColumn)
                ? {
                    columnId: next.columnId as TSortColumn,
                    direction: next.direction
                  }
                : DEFAULT_SORT
            );
            setPage(1);
          }}
          empty={empty}
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="访问包页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={perPage}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageSizeChange={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </Stack>
      {creating && (
        <AccessBundleDialog
          projectId={projectId}
          onOpenChange={setCreating}
          onCreated={openDetail}
        />
      )}
      {editing && (
        <AccessBundleDialog
          key={editing.id}
          projectId={projectId}
          accessBundle={editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
        />
      )}
      <DeleteAccessBundleDialog
        projectId={projectId}
        accessBundle={deleting}
        onOpenChange={(open) => !open && setDeleting(undefined)}
      />
      <ManageAccessSheet
        projectId={projectId}
        target={
          managing && {
            type: AgentVaultGrantTargetType.AccessBundle,
            id: managing.id,
            name: managing.name
          }
        }
        onOpenChange={(open) => !open && setManaging(undefined)}
      />
      {!isAll && (
        <CreateSessionSheet
          orgId={orgId}
          projectId={projectId}
          open={Boolean(startingSession)}
          accessBundle={startingSession?.accessBundle}
          onOpenChange={(open) => !open && setStartingSession(undefined)}
        />
      )}
    </TooltipProvider>
  );
};

// Which view a link opens depends on the caller's permissions, so the page waits for them rather than showing one view
// and then the other. Each view starts with its own search, sort and page.
export const AgentVaultAccessBundlesPage = () => {
  const { orgId, projectId } = useParams({ from: route });
  const { selectedTab } = useSearch({ from: route });
  const { permission, isPending } = useProjectPermission(projectId);
  if (isPending)
    return (
      <>
        <PageTitle title="访问包" />
        <PageLoader label="正在加载访问包" />
      </>
    );
  const isAll = isAllResourcesView(selectedTab, canManageAgentVaultAccessBundles(permission));
  return (
    <AccessBundles
      key={`${projectId}:${isAll}`}
      orgId={orgId}
      projectId={projectId}
      isAll={isAll}
    />
  );
};

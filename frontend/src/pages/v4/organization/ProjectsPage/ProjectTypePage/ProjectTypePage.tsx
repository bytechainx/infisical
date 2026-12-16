import { type ReactNode, useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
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
import { Badge, Count } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card, CardLink } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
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
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Halftone } from "@infisical/cipher/ui/halftone";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { SmallText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@infisical/cipher/ui/toggle-group";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { Navigate, useNavigate, useParams } from "@tanstack/react-router";
import { format, formatDistanceToNowStrict } from "date-fns";
import { LayoutGridIcon, ListIcon, StarIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  OrgPermissionActions,
  OrgPermissionAdminConsoleAction,
  OrgPermissionProjectActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { getProjectTitle, hasProjectTemplates, urlSlugToProjectType } from "@app/helpers/project";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { INTERNAL_KMS_KEY_ID } from "@app/hooks/api/kms/types";
import {
  type DeletedProject,
  type Project,
  ProjectType,
  ProjectVersion,
  SearchProjectSortBy
} from "@app/hooks/api/projects/types";
import { InfisicalProjectTemplate } from "@app/hooks/api/projectTemplates/types";

import { AccessFrame } from "../../../access/AccessFrame";
import { useDebounced } from "../../../access/org/use-debounced";
import { useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { RESTRICTED } from "../../../access/ui";
import { KmsCombobox } from "../../../components/kms-combobox";
import { usePageSize } from "../../../components/use-page-size";
import { useV4Adapter } from "../../../data/adapters";
import type { TSearchedProject } from "../../../data/projects/contract";
import { v4Path } from "../../../links";
import { RequestAccessDialog } from "../../../RequestAccessAction";
import { productHome, productOf } from "../../../shell/navigation";

enum ProjectListView {
  MyProjects = "my-projects",
  AllProjects = "all-projects"
}

enum ProjectsViewMode {
  GRID = "grid",
  LIST = "list"
}

type Sort = { columnId: string; direction: "asc" | "desc" };

const LIST_ONLY = "Disabled across All Project view.";

const homeRoute = (type: ProjectType) => {
  if (type === ProjectType.KMS)
    return v4Path("/organizations/$orgId/projects/kms/$projectId/overview");
  if (type === ProjectType.InfraManager)
    return v4Path("/organizations/$orgId/projects/infra-management/$projectId/overview");
  if (type === ProjectType.AgentVault)
    return v4Path("/organizations/$orgId/projects/agent-vault/$projectId");
  return v4Path("/organizations/$orgId/projects/secret-management/$projectId/overview");
};

const sortBy = (sort: Sort) => sort.columnId as SearchProjectSortBy;
const sortDirection = (sort: Sort) =>
  sort.direction === "asc" ? OrderByDirection.ASC : OrderByDirection.DESC;

const compareProjects = (a: Project, b: Project, sort: Sort) => {
  const column = sortBy(sort);
  if (column === SearchProjectSortBy.Description) {
    if (!a.description?.trim() && b.description?.trim()) return 1;
    if (a.description?.trim() && !b.description?.trim()) return -1;
  }
  let comparison = 0;
  if (column === SearchProjectSortBy.CreatedAt) {
    comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  } else {
    const valueA = column === SearchProjectSortBy.Description ? a.description || "" : a.name;
    const valueB = column === SearchProjectSortBy.Description ? b.description || "" : b.name;
    comparison = valueA.localeCompare(valueB, undefined, { sensitivity: "base" });
  }
  if (comparison !== 0) return sort.direction === "asc" ? comparison : -comparison;
  return (
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id)
  );
};

const created = (project: Pick<Project, "createdAt">) =>
  format(new Date(project.createdAt), "MMM d, yyyy");

const baseColumns = <Row extends Project>(
  orgId: string,
  canOpen: (row: Row) => boolean
): DataTableColumn<Row>[] => [
  {
    id: SearchProjectSortBy.Name,
    header: "名称",
    primary: true,
    sortable: true,
    grow: true,
    text: (row) => row.name,
    render: (row) => (
      <RowLink
        link={{ to: homeRoute(row.type), params: { orgId, projectId: row.id } }}
        disabled={!canOpen(row)}
      >
        {row.name}
      </RowLink>
    )
  },
  {
    id: SearchProjectSortBy.Description,
    header: "描述",
    sortable: true,
    grow: true,
    text: (row) => row.description ?? "",
    render: (row) => row.description || <SmallText muted>暂无描述</SmallText>
  },
  {
    id: SearchProjectSortBy.CreatedAt,
    header: "已创建",
    sortable: true,
    width: 128,
    render: created
  }
];

const Toolbar = ({
  search,
  onSearchChange,
  listView,
  onListViewChange,
  showListToggle,
  viewMode,
  onViewModeChange
}: {
  search: string;
  onSearchChange: (value: string) => void;
  listView: ProjectListView;
  onListViewChange: (value: ProjectListView) => void;
  showListToggle: boolean;
  viewMode: ProjectsViewMode;
  onViewModeChange?: (mode: ProjectsViewMode) => void;
}) => (
  <FilterBar
    label="项目筛选器"
    editor="batched"
    fields={[]}
    value={[]}
    onChange={() => undefined}
    search={
      <Input
        icon="search"
        aria-label="搜索项目"
        placeholder="按项目名称搜索..."
        slashShortcut
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
    }
    actions={
      <>
        {showListToggle && (
          <Tabs
            variant="segmented"
            label="项目列表视图"
            value={listView}
            onChange={(value) => onListViewChange(value as ProjectListView)}
            tabs={[
              { value: ProjectListView.MyProjects, label: "我的项目" },
              { value: ProjectListView.AllProjects, label: "所有项目" }
            ]}
          />
        )}
        <ToggleGroup
          type="single"
          size="sm"
          aria-label="项目布局"
          value={viewMode}
          disabled={!onViewModeChange}
          onValueChange={(value) => value && onViewModeChange?.(value as ProjectsViewMode)}
        >
          <Tooltip content={onViewModeChange ? "网格" : LIST_ONLY}>
            <ToggleGroupItem value={ProjectsViewMode.GRID} aria-label="网格视图">
              <Icon icon={LayoutGridIcon} />
            </ToggleGroupItem>
          </Tooltip>
          <Tooltip content="列表">
            <ToggleGroupItem value={ProjectsViewMode.LIST} aria-label="列表视图">
              <Icon icon={ListIcon} />
            </ToggleGroupItem>
          </Tooltip>
        </ToggleGroup>
      </>
    }
  />
);

const FavoriteButton = ({
  project,
  isFavorite,
  onToggle
}: {
  project: Project;
  isFavorite: boolean;
  onToggle: () => void;
}) => (
  <Tooltip content={isFavorite ? "从收藏中移除" : "添加到收藏"}>
    <Button
      variant="ghost"
      size="icon-row"
      aria-label={
        isFavorite ? `从收藏夹中移除 ${project.name}` : `将 ${project.name} 添加到收藏`
      }
      aria-pressed={isFavorite}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <Icon icon={StarIcon} filled={isFavorite} />
    </Button>
  </Tooltip>
);

const ProjectCard = ({
  orgId,
  project,
  favorite,
  isFavorite
}: {
  orgId: string;
  project: Project;
  favorite: ReactNode;
  isFavorite: boolean;
}) => {
  const environmentCount = project.environments?.length ?? 0;
  return (
    <Card
      variant="framed"
      footerPlacement="frame"
      title={
        <CardLink link={{ to: homeRoute(project.type), params: { orgId, projectId: project.id } }}>
          {project.name}
        </CardLink>
      }
      action={favorite}
      backdrop={
        isFavorite ? (
          <Halftone reach={280} depth={2} intensity={1.35} seed={project.type} />
        ) : (
          <Halftone reach={200} depth={1.4} seed={project.type} />
        )
      }
      footer={
        <Inline gap={16} justify="between">
          {project.type !== ProjectType.AgentVault && (
            <Inline gap={4} align="center">
              <Icon name="layers" size="var(--cipher-size-icon-small)" />
              <span>
                <strong>{environmentCount}</strong>{" "}
                {environmentCount === 1 ? "环境" : "环境"}
              </span>
            </Inline>
          )}
          <span>
            已创建 <strong>{created(project)}</strong>
          </span>
        </Inline>
      }
    >
      <SmallText muted={!project.description}>{project.description || "暂无描述"}</SmallText>
    </Card>
  );
};

const NoProjects = ({
  projectType,
  layout,
  canCreate,
  onCreate
}: {
  projectType: ProjectType;
  layout: "cards" | "rows";
  canCreate: boolean;
  onCreate: () => void;
}) => {
  const empty = (
    <EmptyState
      size="sm"
      ghost={layout === "rows" ? "rows" : undefined}
      icon={productOf(projectType).folder}
      title={`暂无 ${productOf(projectType).label} 项目`}
      actions={
        <Button
          variant="outline"
          icon="plus"
          disabledReason={canCreate ? undefined : "You don't have permission to create projects"}
          onClick={onCreate}
        >
          创建项目
        </Button>
      }
    />
  );
  return layout === "cards" ? <Grid columns={3} gap={16} empty={empty} /> : empty;
};

type ListProps = {
  orgId: string;
  projectType: ProjectType;
  listView: ProjectListView;
  onListViewChange: (value: ProjectListView) => void;
  showListToggle: boolean;
  canCreate: boolean;
  onCreate: () => void;
};

const MyProjects = ({
  orgId,
  projectType,
  listView,
  onListViewChange,
  showListToggle,
  canCreate,
  onCreate
}: ListProps) => {
  const adapter = useV4Adapter("projects");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ProjectsViewMode>(
    () => (localStorage.getItem("projectsViewMode") as ProjectsViewMode) || ProjectsViewMode.GRID
  );
  const [sort, setSort] = useState<Sort>({ columnId: SearchProjectSortBy.Name, direction: "asc" });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("myProjectsTable", 24);
  const { data: userProjects, isPending: projectsPending } = adapter.useUserProjects();
  const { data: favorites, isPending: favoritesPending } = adapter.useProjectFavorites(orgId);
  const updateFavorites = adapter.useUpdateProjectFavorites();
  const isPending = projectsPending || favoritesPending;

  const projects = useMemo(
    () => (userProjects ?? []).filter((project) => project.type === projectType),
    [userProjects, projectType]
  );
  const filtered = useMemo(
    () =>
      projects
        .filter((project) => project.name.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => compareProjects(a, b, sort)),
    [projects, search, sort]
  );
  const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const isFavorite = (project: Project) => Boolean(favorites?.includes(project.id));
  const rows = [...filtered]
    .sort((a, b) => Number(isFavorite(b)) - Number(isFavorite(a)))
    .slice((currentPage - 1) * perPage, currentPage * perPage);

  const toggleFavorite = (project: Project) =>
    updateFavorites
      .mutateAsync({
        orgId,
        projectFavorites: isFavorite(project)
          ? (favorites ?? []).filter((id) => id !== project.id)
          : [...(favorites ?? []), project.id]
      })
      .catch((error) => failed("Failed to update favorite projects", error));
  const favorite = (project: Project) => (
    <FavoriteButton
      project={project}
      isFavorite={isFavorite(project)}
      onToggle={() => toggleFavorite(project)}
    />
  );

  const pagination =
    filtered.length > 0 ? (
      <Pagination
        label="项目页面"
        variant="compact"
        page={currentPage}
        onPageChange={setPage}
        total={filtered.length}
        pageSize={perPage}
        pageSizeOptions={[12, 24, 48, 96]}
        onPageSizeChange={(next) => {
          setPerPage(next);
        }}
      />
    ) : undefined;

  const columns: DataTableColumn<Project>[] = [
    ...baseColumns<Project>(orgId, () => true),
    {
      id: "favorite",
      header: "收藏",
      hideHeader: true,
      actions: true,
      render: favorite
    }
  ];

  const isEmpty = !isPending && !projects.length;
  let body: ReactNode;
  if (isEmpty) {
    body = (
      <NoProjects
        projectType={projectType}
        layout={viewMode === ProjectsViewMode.GRID ? "cards" : "rows"}
        canCreate={canCreate}
        onCreate={onCreate}
      />
    );
  } else if (viewMode === ProjectsViewMode.LIST) {
    body = (
      <DataTable
        label={`${productOf(projectType).label} 个项目`}
        rows={rows}
        columns={columns}
        loading={isPending}
        getRowId={(row) => row.id}
        rowLabel={(row) => row.name}
        sort={sort}
        onSortChange={setSort}
        empty={<NoResultsState onClear={() => setSearch("")} />}
        pagination={pagination}
      />
    );
  } else if (isPending) {
    body = (
      <Grid columns={3} gap={16}>
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} height={132} />
        ))}
      </Grid>
    );
  } else if (!filtered.length) {
    body = <Grid columns={3} gap={16} empty={<NoResultsState onClear={() => setSearch("")} />} />;
  } else {
    body = (
      <Stack gap={16}>
        <Grid columns={3} gap={16}>
          {rows.map((project) => (
            <ProjectCard
              key={project.id}
              orgId={orgId}
              project={project}
              favorite={favorite(project)}
              isFavorite={isFavorite(project)}
            />
          ))}
        </Grid>
        {pagination}
      </Stack>
    );
  }

  return (
    <Stack gap={16}>
      {(!isEmpty || showListToggle) && (
        <Toolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          listView={listView}
          onListViewChange={onListViewChange}
          showListToggle={showListToggle}
          viewMode={viewMode}
          onViewModeChange={(mode) => {
            localStorage.setItem("projectsViewMode", mode);
            setViewMode(mode);
          }}
        />
      )}
      {body}
    </Stack>
  );
};

const LeaveProjectDialog = ({
  project,
  onOpenChange
}: {
  project?: Project;
  onOpenChange: (open: boolean) => void;
}) => {
  const leaveProject = useV4Adapter("projects").useLeaveProject();
  return (
    <AlertDialog open={Boolean(project)} onOpenChange={onOpenChange}>
      <AlertDialogContent tone="danger" confirmText="离开">
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要退出 ${project?.name ?? ""} 吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            移除您的直接成员资格。通过用户组获得的访问权限将保留。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (!project) return;
              onOpenChange(false);
              try {
                await leaveProject.mutateAsync({ projectId: project.id });
                saved("Removed your direct project membership");
              } catch (error) {
                failed("Failed to leave project", error);
              }
            }}
          >
            退出项目
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const AllProjects = ({
  orgId,
  projectType,
  listView,
  onListViewChange,
  showListToggle,
  canCreate,
  onCreate
}: ListProps) => {
  const navigate = useNavigate();
  const adapter = useV4Adapter("projects");
  const { permission } = useOrgPermission();
  const canAccessAllProjects = permission.can(
    OrgPermissionAdminConsoleAction.AccessAllProjects,
    OrgPermissionSubjects.AdminConsole
  );
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const [sort, setSort] = useState<Sort>({ columnId: SearchProjectSortBy.Name, direction: "asc" });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("allProjectsTable", 50);
  const [requesting, setRequesting] = useState<Project>();
  const [leaving, setLeaving] = useState<Project>();
  const [joining, setJoining] = useState<string>();
  const { data, isPending } = adapter.useSearchProjects({
    limit: perPage,
    offset: (page - 1) * perPage,
    name: debouncedSearch || undefined,
    orderBy: sortBy(sort),
    orderDirection: sortDirection(sort),
    type: projectType
  });
  const { data: pendingRequests } = adapter.useMyPendingAccessRequests({
    enabled: !canAccessAllProjects
  });
  const adminAccess = adapter.useOrgAdminAccessProject();
  const totalCount = data?.totalCount ?? 0;

  const join = async (project: TSearchedProject) => {
    setJoining(project.id);
    try {
      await adminAccess.mutateAsync({ projectId: project.id });
      await navigate({ to: homeRoute(project.type), params: { orgId, projectId: project.id } });
    } catch (error) {
      failed("Failed to access project", error);
    } finally {
      setJoining(undefined);
    }
  };

  const joined = (project: TSearchedProject) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          layout="trigger"
          variant="outline"
          size="xs"
          icon="check"

          aria-label={`${project.name} 的成员选项`}
        >
          已加入
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {project.isDirectMember && project.version !== ProjectVersion.V1 ? (
          <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(project)}>
            <Icon name="x" />
            退出项目
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            disabledReason={
              project.isDirectMember
                ? "Ask a project admin to upgrade this project first"
                : "You have access through a group. Ask a group admin to remove your access"
            }
          >
            <Icon name="x" />
            退出项目
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const adminButton = (project: TSearchedProject, label: string) => (
    <Button
      variant="outline"
      size="xs"
      loading={joining === project.id}
      onClick={(event) => {
        event.stopPropagation();
        join(project);
      }}
    >
      {label}
    </Button>
  );

  const status = (project: TSearchedProject) => {
    if (project.isDirectMember) return joined(project);
    if (project.isMember) {
      if (!canAccessAllProjects) return joined(project);
      return (
        <Inline gap={8} align="center" wrap={false}>
          {joined(project)}
          <Tooltip content="您通过用户组拥有访问权限。请成为直接管理员。">
            {adminButton(project, "Become admin")}
          </Tooltip>
        </Inline>
      );
    }
    if (canAccessAllProjects) return adminButton(project, "Join as admin");
    const requestedAt = pendingRequests?.get(project.id);
    if (requestedAt)
      return (
        <Tooltip
          content={`请求于 ${format(requestedAt, "MMM d, yyyy 'at' h:mm a")}。选择以重新发送。`}
        >
          <Button variant="ghost" size="xs" icon="clock" onClick={() => setRequesting(project)}>
            已请求
          </Button>
        </Tooltip>
      );
    return (
      <Button variant="outline" size="xs" onClick={() => setRequesting(project)}>
        请求访问权限
      </Button>
    );
  };

  const columns: DataTableColumn<TSearchedProject>[] = [
    ...baseColumns<TSearchedProject>(orgId, (row) => row.isMember),
    { id: "status", header: "状态", width: 248, align: "end", render: status }
  ];

  return (
    <Stack gap={16}>
      <Toolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        listView={listView}
        onListViewChange={onListViewChange}
        showListToggle={showListToggle}
        viewMode={ProjectsViewMode.LIST}
      />
      {!isPending && !totalCount && !debouncedSearch ? (
        <NoProjects
          projectType={projectType}
          layout="rows"
          canCreate={canCreate}
          onCreate={onCreate}
        />
      ) : (
        <DataTable
          label={`所有 ${productOf(projectType).label} 项目`}
          rows={data?.projects ?? []}
          columns={columns}
          loading={isPending}
          getRowId={(row) => row.id}
          rowLabel={(row) => row.name}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          empty={
            <NoResultsState
              onClear={() => {
                setSearch("");
                setPage(1);
              }}
            />
          }
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="项目页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={perPage}
                pageSizeOptions={[12, 24, 48, 96]}
                onPageSizeChange={(next) => {
                  setPerPage(next);
                }}
              />
            ) : undefined
          }
        />
      )}
      <RequestAccessDialog project={requesting} onOpenChange={() => setRequesting(undefined)} />
      <LeaveProjectDialog project={leaving} onOpenChange={() => setLeaving(undefined)} />
    </Stack>
  );
};

const actorLabel = (actor: DeletedProject["deletedBy"]) => {
  if (!actor) return "Unknown";
  if (actor.type === "identity") return actor.name;
  return (
    [actor.firstName, actor.lastName].filter(Boolean).join(" ") ||
    actor.email ||
    actor.username ||
    "Unknown"
  );
};

const DeletedProjects = ({ projectType }: { projectType: ProjectType }) => {
  const adapter = useV4Adapter("projects");
  const { data: deleted = [], error, refetch } = adapter.useDeletedProjects(projectType);
  const restoreProject = adapter.useRestoreProject();
  const permanentlyDelete = adapter.usePermanentlyDeleteProject();
  const [open, setOpen] = useState(false);
  const [restoring, setRestoring] = useState<DeletedProject>();
  const [deleting, setDeleting] = useState<DeletedProject>();

  if (!error && !deleted.length) return null;

  const columns: DataTableColumn<DeletedProject>[] = [
    { id: "name", header: "名称", primary: true, grow: true, render: (row) => row.name },
    {
      id: "deleted",
      header: "已删除",
      grow: true,
      render: (row) =>
        `${format(new Date(row.softDeletedAt), "MMM d, yyyy")} by ${actorLabel(row.deletedBy)}`
    },
    {
      id: "remaining",
      header: "永久删除",
      width: 176,
      render: (row) => (
        <Badge tone="warn">
          <Icon name="clock" />
          {`在 ${formatDistanceToNowStrict(new Date(row.deleteAfter))} 中`}
        </Badge>
      )
    }
  ];

  return (
    <>
      <Inline gap={8} align="center">
        <Button variant="link" onClick={() => setOpen(true)}>
          最近删除
        </Button>
        {!error && <Count tone="neutral">{deleted.length}</Count>}
      </Inline>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent size="lg">
          <SheetHeader>
            <SheetTitle>最近删除</SheetTitle>
            <SheetDescription>删除后 14 天内可恢复。</SheetDescription>
          </SheetHeader>
          <SheetBody>
            {error ? (
              <EmptyState
                size="sm"
                icon="alert"
                title="无法加载已删除的项目"
                actions={
                  <Button variant="outline" onClick={() => refetch()}>
                    重试
                  </Button>
                }
              />
            ) : (
              <DataTable
                label="最近删除的项目"
                rows={deleted}
                columns={columns}
                getRowId={(row) => row.id}
                rowLabel={(row) => row.name}
                stackBelow={560}
                rowActions={{
                  inline: [{ label: "恢复项目", icon: "history", onSelect: setRestoring }],
                  renderMenu: (row) => (
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row)}>
                      <Icon name="trash" />
                      永久删除项目
                    </DropdownMenuItem>
                  )
                }}
              />
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
      <AlertDialog open={Boolean(restoring)} onOpenChange={() => setRestoring(undefined)}>
        <AlertDialogContent tone="neutral">
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要恢复 ${restoring?.name ?? ""} 吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              该项目及其数据和成员将恢复到您的项目列表中。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="primary"
              onClick={async () => {
                if (!restoring) return;
                setRestoring(undefined);
                try {
                  await restoreProject.mutateAsync({ projectId: restoring.id });
                  saved("Successfully restored project");
                } catch (restoreError) {
                  failed("Failed to restore project", restoreError);
                }
              }}
            >
              恢复项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={Boolean(deleting)} onOpenChange={() => setDeleting(undefined)}>
        <AlertDialogContent tone="danger" confirmText="删除">
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要永久删除 ${deleting?.name ?? ""} 吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将立即删除该项目及其所有数据，且无法恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (!deleting) return;
                setDeleting(undefined);
                try {
                  await permanentlyDelete.mutateAsync({ projectId: deleting.id });
                  saved("Successfully deleted project");
                } catch (deleteError) {
                  failed("Failed to delete project", deleteError);
                }
              }}
            >
              删除项目
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const TemplateField = ({
  orgId,
  projectType,
  value,
  onChange
}: {
  orgId: string;
  projectType: ProjectType;
  value: string;
  onChange: (value: string) => void;
}) => {
  const { permission } = useOrgPermission();
  const productSettings = useV4Adapter("productSettings");
  const { data: subscription } = productSettings.useSubscription(orgId);
  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.ProjectTemplates);
  const licensed = Boolean(subscription?.projectTemplates);
  const { data: templates = [] } = productSettings.useProjectTemplates({
    enabled: canRead && licensed
  });
  const ofType = templates.filter((template) => template.type === projectType);
  const disabledReason =
    (!canRead && RESTRICTED) ||
    (subscription && !licensed ? "Project templates are not included in your plan" : undefined);
  return (
    <Field
      label="项目模板"
      description="使用模板中的环境和角色预配该项目。"
      wide
    >
      <Combobox
        label="项目模板"
        disabledReason={disabledReason}
        options={
          ofType.length
            ? ofType.map((template) => ({ value: template.name, label: template.name }))
            : Object.values(InfisicalProjectTemplate).map((name) => ({ value: name, label: name }))
        }
        value={value}
        onChange={onChange}
      />
    </Field>
  );
};

const NewProjectDialog = ({
  orgId,
  projectType,
  open,
  onOpenChange
}: {
  orgId: string;
  projectType: ProjectType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const navigate = useNavigate();
  const createProject = useV4Adapter("projects").useCreateProject();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState<string>(InfisicalProjectTemplate.Default);
  const [kmsKeyId, setKmsKeyId] = useState(INTERNAL_KMS_KEY_ID);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const title = productOf(projectType).label;

  let nameError: string | undefined;
  if (!name.trim()) nameError = "Required";
  else if (name.trim().length > 64) nameError = "Too long, maximum length is 64 characters";
  const descriptionError =
    description.trim().length > 1024
      ? "Description too long, max length is 1024 characters"
      : undefined;

  const close = () => {
    setName("");
    setDescription("");
    setTemplate(InfisicalProjectTemplate.Default);
    setKmsKeyId(INTERNAL_KMS_KEY_ID);
    setSubmitted(false);
    onOpenChange(false);
  };

  const submit = async () => {
    setSubmitted(true);
    if (nameError || descriptionError) return;
    setPending(true);
    try {
      const {
        data: { project }
      } = await createProject.mutateAsync({
        projectName: name.trim(),
        projectDescription: description.trim() || undefined,
        kmsKeyId: kmsKeyId !== INTERNAL_KMS_KEY_ID ? kmsKeyId : undefined,
        template: hasProjectTemplates(projectType) ? template : undefined,
        type: projectType
      });
      saved("Project created");
      close();
      navigate({ to: homeRoute(project.type), params: { orgId, projectId: project.id } });
    } catch (error) {
      failed("Failed to create project", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>{`创建新的 ${title} 项目`}</DialogTitle>
        </DialogHeader>
        <form
          id="new-project-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={16}>
            <Field label="项目名称" error={submitted ? nameError : undefined} wide>
              <Input
                placeholder="输入您的项目名称"
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field
              label="项目描述"
              optional
              error={submitted ? descriptionError : undefined}
              wide
            >
              <Textarea
                rows={3}
                placeholder="项目描述"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <Accordion type="single" collapsible>
              <AccordionItem value="advanced-settings">
                <AccordionTrigger>高级设置</AccordionTrigger>
                <AccordionContent>
                  <Stack gap={16}>
                    {hasProjectTemplates(projectType) && (
                      <TemplateField
                        orgId={orgId}
                        projectType={projectType}
                        value={template}
                        onChange={setTemplate}
                      />
                    )}
                    <Field label="KMS" wide>
                      <KmsCombobox
                        orgId={orgId}
                        label="KMS"
                        value={kmsKeyId}
                        onChange={setKmsKeyId}
                      />
                    </Field>
                  </Stack>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            取消
          </Button>
          <Button variant="primary" type="submit" form="new-project-form" loading={pending}>
            创建项目
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ProjectTypeContent = ({
  orgId,
  projectType
}: {
  orgId: string;
  projectType: ProjectType;
}) => {
  const { permission } = useOrgPermission();
  const canRequestAccess = permission.can(
    OrgPermissionProjectActions.RequestAccess,
    OrgPermissionSubjects.Project
  );
  const canCreate =
    permission.can(OrgPermissionProjectActions.Create, OrgPermissionSubjects.Project) ||
    permission.can(OrgPermissionActions.Create, OrgPermissionSubjects.Workspace);
  const canAccessAllProjects = permission.can(
    OrgPermissionAdminConsoleAction.AccessAllProjects,
    OrgPermissionSubjects.AdminConsole
  );
  const [listView, setListView] = useState<ProjectListView>(() =>
    localStorage.getItem("projectListView") === ProjectListView.AllProjects
      ? ProjectListView.AllProjects
      : ProjectListView.MyProjects
  );
  const [creating, setCreating] = useState(false);
  const startCreate = () => setCreating(true);
  const props: ListProps = {
    orgId,
    projectType,
    listView,
    onListViewChange: (value) => {
      localStorage.setItem("projectListView", value);
      setListView(value);
    },
    showListToggle: canRequestAccess,
    canCreate,
    onCreate: startCreate
  };
  const newProject = (
    <Button
      variant="accent"
      icon="plus"
      disabledReason={canCreate ? undefined : "You don't have permission to create projects"}
      onClick={startCreate}
    >
      新建项目
    </Button>
  );
  return (
    <AccessFrame>
      <PageTitle title={`${getProjectTitle(projectType)} 个项目`} />
      <Stack gap={24}>
        <PageHeader
          title={productOf(projectType).label}
          description={productOf(projectType).blurb}
          actions={newProject}
        />
        {listView === ProjectListView.AllProjects && canRequestAccess ? (
          <AllProjects {...props} />
        ) : (
          <MyProjects {...props} />
        )}
        {projectType === ProjectType.SecretManager && canAccessAllProjects && (
          <DeletedProjects projectType={projectType} />
        )}
      </Stack>
      <NewProjectDialog
        orgId={orgId}
        projectType={projectType}
        open={creating}
        onOpenChange={setCreating}
      />
    </AccessFrame>
  );
};

export const ProjectTypePage = () => {
  const { orgId, type } = useParams({ from: "/v4/organizations/$orgId/projects/$type/" });
  const projectType = urlSlugToProjectType(type);
  if (!projectType)
    return <Navigate replace to={v4Path("/organizations/$orgId/projects")} params={{ orgId }} />;
  if (
    projectType !== ProjectType.SecretManager &&
    projectType !== ProjectType.KMS &&
    projectType !== ProjectType.AgentVault &&
    projectType !== ProjectType.InfraManager
  )
    return (
      <Navigate
        replace
        to={v4Path("/organizations/$orgId/$")}
        params={{ orgId, _splat: productHome(productOf(projectType)).slice(1) }}
      />
    );
  return <ProjectTypeContent key={projectType} orgId={orgId} projectType={projectType} />;
};

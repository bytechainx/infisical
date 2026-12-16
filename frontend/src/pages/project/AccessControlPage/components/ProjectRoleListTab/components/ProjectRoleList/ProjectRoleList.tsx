import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  IdCardIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ServerIcon,
  TrashIcon,
  WrenchIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  CustomRolesUpgradeIntent,
  FolderAccessControlsUpgradeIntent,
  UpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  RowLink,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableSortDirection,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { getInstancePinningLink, getProjectBaseURL, hidesProjects } from "@app/helpers/project";
import { findProjectDefaultRole, isCustomProjectRole } from "@app/helpers/roles";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, usePopUp, useResetPageHelper, useScopeVariant } from "@app/hooks";
import { useDeleteProjectRole, useGetProjectRoles, useUpdateProject } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole, TProjectRole } from "@app/hooks/api/roles/types";
import { DeleteProjectRoleDialog } from "@app/pages/project/RoleDetailsBySlugPage/components/DeleteProjectRoleDialog";
import { DuplicateProjectRoleModal } from "@app/pages/project/RoleDetailsBySlugPage/components/DuplicateProjectRoleModal";
import { RoleModal } from "@app/pages/project/RoleDetailsBySlugPage/components/RoleModal";

enum RolesOrderBy {
  Name = "name",
  Slug = "slug",
  Source = "source"
}

type RoleSortState = {
  orderBy: RolesOrderBy | null;
  orderDirection: OrderByDirection;
};

export const ProjectRoleList = () => {
  const scopeVariant = useScopeVariant();
  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "role",
    "deleteRole",
    "duplicateRole",
    "upgradePlan",
    "folderAccessUpgrade"
  ] as const);
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const projectId = currentProject?.id || "";
  const isCertManager = currentProject?.type === ProjectType.CertificateManager;
  const supportsDefaultRole = currentProject?.type === ProjectType.SecretManager;
  const { hasProjectRole } = useProjectPermission();
  const isAdmin = hasProjectRole(ProjectMembershipRole.Admin);
  const projectsHidden = hidesProjects(currentProject?.type);
  const canOfferFolderAccess =
    currentProject?.type === ProjectType.SecretManager && !subscription?.secretsFolderRbac;
  const navigate = useNavigate();
  const shouldOpenCreateRole = useSearch({ strict: false, select: (el) => el?.createRole });

  useEffect(() => {
    if (!shouldOpenCreateRole) return;
    handlePopUpOpen(subscription && !subscription.rbac ? "upgradePlan" : "role");
    navigate({ to: ".", search: (prev) => ({ ...prev, createRole: false }), replace: true });
  }, [shouldOpenCreateRole]);

  const { data: roles, isPending: isRolesLoading } = useGetProjectRoles(
    projectId,
    currentProject?.type
  );

  const { mutateAsync: deleteRole, isPending: isDeletingRole } = useDeleteProjectRole();
  const defaultRole = findProjectDefaultRole(roles ?? [], currentProject);
  const { mutateAsync: updateProject } = useUpdateProject();

  const handleSetRoleAsDefault = async (defaultMembershipRoleSlug: string) => {
    if (isCustomProjectRole(defaultMembershipRoleSlug) && subscription && !subscription.rbac) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await updateProject({ projectId, defaultMembershipRoleSlug });
    createNotification({ type: "success", text: "成功更新默认成员角色" });
  };

  const handleRoleDelete = async () => {
    const { id, name } = popUp.deleteRole.data as TProjectRole;
    await deleteRole({
      projectId,
      projectType: currentProject?.type,
      id
    });
    createNotification({
      type: "success",
      text: `已删除 ${isCertManager ? "Role" : "Project role"}“${name}”`
    });
    handlePopUpClose("deleteRole");
  };

  const [sortState, setSortState] = useState<RoleSortState>({
    orderBy: RolesOrderBy.Source,
    orderDirection: OrderByDirection.ASC
  });
  const { search, setSearch, page, perPage, setPerPage, setPage, offset } =
    usePagination<RolesOrderBy>(RolesOrderBy.Name, {
      initPerPage: getUserTablePreference("projectRolesTable", PreferenceKey.PerPage, 20)
    });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("projectRolesTable", PreferenceKey.PerPage, newPerPage);
  };

  const filteredRoles = useMemo(() => {
    const matchingRoles =
      roles?.filter((role) => {
        const { slug, name } = role;

        const searchValue = search.trim().toLowerCase();

        return name.toLowerCase().includes(searchValue) || slug.toLowerCase().includes(searchValue);
      }) ?? [];

    if (!sortState.orderBy) return matchingRoles;

    return [...matchingRoles].sort((a, b) => {
      const [roleOne, roleTwo] =
        sortState.orderDirection === OrderByDirection.ASC ? [a, b] : [b, a];

      switch (sortState.orderBy) {
        case RolesOrderBy.Slug:
          return roleOne.slug.toLowerCase().localeCompare(roleTwo.slug.toLowerCase());
        case RolesOrderBy.Source:
          return (
            Number(isCustomProjectRole(roleOne.slug)) - Number(isCustomProjectRole(roleTwo.slug))
          );
        case RolesOrderBy.Name:
        default:
          return roleOne.name.toLowerCase().localeCompare(roleTwo.name.toLowerCase());
      }
    });
  }, [roles, search, sortState]);

  const handleSort = (column: RolesOrderBy, direction: TableSortDirection) => {
    setSortState({
      orderBy: direction === "none" ? null : column,
      orderDirection: direction === "ascending" ? OrderByDirection.ASC : OrderByDirection.DESC
    });
  };

  const getSortDirection = (column: RolesOrderBy): TableSortDirection => {
    if (sortState.orderBy !== column) return "none";
    return sortState.orderDirection === OrderByDirection.ASC ? "ascending" : "descending";
  };

  const filteredRolesPage = filteredRoles.slice(offset, perPage * page);

  useResetPageHelper({
    totalCount: filteredRoles.length,
    offset,
    setPage
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {projectsHidden ? "角色" : "项目角色"}
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/access-controls/role-based-access-controls#project-level-access-controls" />
          </CardTitle>
          <CardDescription>
            {isCertManager
              ? "查看证书管理器的内置角色"
              : "创建并管理项目角色"}
          </CardDescription>
          {!isCertManager && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Create}
                a={ProjectPermissionSub.Role}
              >
                {(isAllowed) => (
                  <Button
                    variant={scopeVariant}
                    onClick={() =>
                      handlePopUpOpen(subscription && !subscription.rbac ? "upgradePlan" : "role")
                    }
                    isDisabled={!isAllowed}
                  >
                    <PlusIcon />
                    {projectsHidden ? "添加角色" : "创建自定义项目角色"}
                  </Button>
                )}
              </ProjectPermissionCan>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={projectsHidden ? "搜索角色..." : "搜索项目角色..."}
              />
            </InputGroup>
          </div>
          {!isRolesLoading && !filteredRoles.length ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {/* eslint-disable-next-line no-nested-ternary */}
                  {roles?.length
                    ? projectsHidden
                      ? "没有符合搜索条件的角色"
                      : "没有符合搜索条件的项目角色"
                    : projectsHidden
                      ? "无可用角色"
                      : "此项目没有任何角色"}
                </EmptyTitle>
                <EmptyDescription>
                  {/* eslint-disable-next-line no-nested-ternary */}
                  {roles?.length
                    ? "请调整搜索条件。"
                    : isCertManager
                      ? "内置角色将显示在此处。"
                      : "添加一个角色即可开始。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="w-1/3"
                      sortDirection={getSortDirection(RolesOrderBy.Name)}
                      onSortChange={(direction) => handleSort(RolesOrderBy.Name, direction)}
                    >
                      名称
                      <ChevronDownIcon
                        className={twMerge(
                          "transition-transform",
                          sortState.orderDirection === OrderByDirection.DESC &&
                            sortState.orderBy === RolesOrderBy.Name &&
                            "rotate-180",
                          sortState.orderBy !== RolesOrderBy.Name && "opacity-30"
                        )}
                      />
                    </TableHead>
                    <TableHead
                      className="w-1/3"
                      sortDirection={getSortDirection(RolesOrderBy.Slug)}
                      onSortChange={(direction) => handleSort(RolesOrderBy.Slug, direction)}
                    >
                      标识
                      <ChevronDownIcon
                        className={twMerge(
                          "transition-transform",
                          sortState.orderDirection === OrderByDirection.DESC &&
                            sortState.orderBy === RolesOrderBy.Slug &&
                            "rotate-180",
                          sortState.orderBy !== RolesOrderBy.Slug && "opacity-30"
                        )}
                      />
                    </TableHead>
                    <TableHead
                      sortDirection={getSortDirection(RolesOrderBy.Source)}
                      onSortChange={(direction) => handleSort(RolesOrderBy.Source, direction)}
                    >
                      来源
                      <ChevronDownIcon
                        className={twMerge(
                          "transition-transform",
                          sortState.orderDirection === OrderByDirection.DESC &&
                            sortState.orderBy === RolesOrderBy.Source &&
                            "rotate-180",
                          sortState.orderBy !== RolesOrderBy.Source && "opacity-30"
                        )}
                      />
                    </TableHead>
                    <TableHead variant="action">
                      <span className="sr-only">操作</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isRolesLoading &&
                    Array.from({ length: 10 }).map((_, i) => (
                      <TableRow key={`skeleton-${i + 1}`}>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                        <TableCell variant="action">
                          <Skeleton className="ml-auto h-4 w-4" />
                        </TableCell>
                      </TableRow>
                    ))}
                  {filteredRolesPage.map((role) => {
                    const { id, name, slug } = role;
                    const isNonMutatable = Object.values(ProjectMembershipRole).includes(
                      slug as ProjectMembershipRole
                    );
                    const isDefaultProjectRole = defaultRole?.id === id;

                    const roleLink =
                      getInstancePinningLink(currentOrg.id, currentProject, `roles/${slug}`) ??
                      ({
                        to: `${getProjectBaseURL(currentProject.type)}/roles/$roleSlug`,
                        params: {
                          orgId: currentOrg.id,
                          projectId: currentProject.id,
                          roleSlug: slug
                        }
                      } as const);

                    return (
                      <TableRow key={`role-list-${id}`} linked>
                        <TableCell isTruncatable>
                          <div className="flex gap-x-1.5">
                            <RowLink {...roleLink}>{name}</RowLink>
                            {isDefaultProjectRole && (
                              <Tooltip>
                                <TooltipTrigger asChild data-row-interactive>
                                  <Badge variant="info">默认</Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  添加到此项目的用户将被分配 {name} 角色，除非另有说明。
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                        <TableCell isTruncatable>{slug}</TableCell>
                        <TableCell>
                          <Badge variant="ghost">
                            {isCustomProjectRole(slug) ? (
                              <>
                                <WrenchIcon />
                                自定义
                              </>
                            ) : (
                              <>
                                <ServerIcon />
                                平台
                              </>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell variant="action">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton
                                aria-label={`打开 ${name} 的操作`}
                                variant="ghost"
                                size="xs"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <MoreHorizontalIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="min-w-48" sideOffset={2} align="end">
                              <ProjectPermissionCan
                                I={ProjectPermissionActions.Edit}
                                a={ProjectPermissionSub.Role}
                              >
                                {(isAllowed) => (
                                  <DropdownMenuItem asChild isDisabled={!isAllowed}>
                                    <Link {...roleLink}>
                                      {isNonMutatable ? <EyeIcon /> : <PencilIcon />}
                                      {`${isNonMutatable ? "View" : "Edit"} 角色`}
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                              </ProjectPermissionCan>
                              {!isCertManager && (
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Create}
                                  a={ProjectPermissionSub.Role}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        handlePopUpOpen("duplicateRole", role);
                                      }}
                                      isDisabled={!isAllowed}
                                    >
                                      <CopyIcon />
                                      复制角色
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                              )}
                              {supportsDefaultRole && !isDefaultProjectRole && (
                                <DropdownMenuItem
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleSetRoleAsDefault(slug);
                                  }}
                                  isDisabled={!isAdmin}
                                >
                                  <IdCardIcon />
                                  设为默认角色
                                </DropdownMenuItem>
                              )}
                              {!isNonMutatable && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div>
                                      <ProjectPermissionCan
                                        I={ProjectPermissionActions.Delete}
                                        a={ProjectPermissionSub.Role}
                                      >
                                        {(isAllowed) => (
                                          <DropdownMenuItem
                                            variant="danger"
                                            onClick={(event) => {
                                              event.stopPropagation();
                                              handlePopUpOpen("deleteRole", role);
                                            }}
                                            isDisabled={!isAllowed || isDefaultProjectRole}
                                          >
                                            <TrashIcon />
                                            删除角色
                                          </DropdownMenuItem>
                                        )}
                                      </ProjectPermissionCan>
                                    </div>
                                  </TooltipTrigger>
                                  {isDefaultProjectRole && (
                                    <TooltipContent side="left">
                                      无法删除项目的默认角色。请先设置其他默认角色后再删除。
                                    </TooltipContent>
                                  )}
                                </Tooltip>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {Boolean(filteredRoles.length) && (
                <Pagination
                  count={filteredRoles.length}
                  page={page}
                  perPage={perPage}
                  onChangePage={setPage}
                  onChangePerPage={handlePerPageChange}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
      <RoleModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <DeleteProjectRoleDialog
        isOpen={popUp.deleteRole.isOpen}
        roleName={
          (popUp?.deleteRole?.data as TProjectRole)?.name ||
          (isCertManager ? "role" : "project role")
        }
        confirmationKey={(popUp?.deleteRole?.data as TProjectRole)?.slug || ""}
        isPending={isDeletingRole}
        onOpenChange={(isOpen) => handlePopUpToggle("deleteRole", isOpen)}
        onConfirm={handleRoleDelete}
      />
      <DuplicateProjectRoleModal
        isOpen={popUp.duplicateRole.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("duplicateRole", isOpen)}
        roleSlug={(popUp?.duplicateRole?.data as TProjectRole)?.slug}
      />
      <UpgradeGate
        paywallKey="project.role"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(open) => handlePopUpToggle("upgradePlan", open)}
        intent={{
          ...CustomRolesUpgradeIntent,
          isEnterpriseFeature: false
        }}
        alternative={
          canOfferFolderAccess
            ? {
                title: "仅需文件夹级访问权限？",
                description:
                  "文件夹访问控制无需自定义角色即可向用户和机器身份授予特定环境和文件夹的访问权限。该功能包含在密钥管理 Pro 版中。",
                actionLabel: "查看 Pro 方案",
                onSelect: () => {
                  handlePopUpToggle("upgradePlan", false);
                  handlePopUpOpen("folderAccessUpgrade");
                }
              }
            : undefined
        }
      />
      <UpgradeGate
        paywallKey="project.role.folder-access"
        isOpen={popUp.folderAccessUpgrade.isOpen}
        onOpenChange={(open) => handlePopUpToggle("folderAccessUpgrade", open)}
        intent={FolderAccessControlsUpgradeIntent}
      />
    </>
  );
};

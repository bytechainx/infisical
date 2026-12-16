import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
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

import { CustomRolesUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { isCustomOrgRole } from "@app/helpers/roles";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, usePopUp, useResetPageHelper } from "@app/hooks";
import { useDeleteOrgRole, useGetOrgRoles, useUpdateOrg } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { TOrgRole } from "@app/hooks/api/roles/types";
import { DuplicateOrgRoleModal } from "@app/pages/organization/RoleByIDPage/components/DuplicateOrgRoleModal";
import { RoleModal } from "@app/pages/organization/RoleByIDPage/components/RoleModal";

enum RolesOrderBy {
  Name = "name",
  Slug = "slug",
  Type = "type"
}

export const OrgRoleTable = () => {
  const { currentOrg, isSubOrganization } = useOrganization();
  const orgId = currentOrg?.id || "";

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "role",
    "deleteRole",
    "duplicateRole",
    "upgradePlan"
  ] as const);

  const { data: roles, isPending: isRolesLoading } = useGetOrgRoles(orgId);
  const { mutateAsync: deleteRole } = useDeleteOrgRole();
  const { mutateAsync: updateOrg } = useUpdateOrg();
  const { subscription } = useSubscription();

  const handleRoleDelete = async () => {
    const { id } = popUp.deleteRole.data as TOrgRole;
    await deleteRole({
      orgId,
      id
    });
    createNotification({ type: "success", text: "角色移除成功" });
    handlePopUpClose("deleteRole");
  };

  const handleSetRoleAsDefault = async (defaultMembershipRoleSlug: string) => {
    const isCustomRole = isCustomOrgRole(defaultMembershipRoleSlug);

    if (isCustomRole && subscription && !subscription?.rbac) {
      handlePopUpOpen("upgradePlan", {
        text: "Set a custom role as the default for new organization members.",
        isEnterpriseFeature: true
      });
      return;
    }

    await updateOrg({
      orgId,
      defaultMembershipRoleSlug
    });
    createNotification({ type: "success", text: "成功更新默认成员角色" });
  };

  const {
    orderDirection,
    toggleOrderDirection,
    orderBy,
    setOrderDirection,
    setOrderBy,
    search,
    setSearch,
    page,
    perPage,
    setPerPage,
    setPage,
    offset
  } = usePagination<RolesOrderBy>(RolesOrderBy.Type, {
    initPerPage: getUserTablePreference("orgRolesTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("orgRolesTable", PreferenceKey.PerPage, newPerPage);
  };

  const filteredRoles = useMemo(
    () =>
      roles
        ?.filter((role) => {
          const { slug, name } = role;

          const searchValue = search.trim().toLowerCase();

          return (
            name.toLowerCase().includes(searchValue) || slug.toLowerCase().includes(searchValue)
          );
        })
        .sort((a, b) => {
          const [roleOne, roleTwo] = orderDirection === OrderByDirection.ASC ? [a, b] : [b, a];

          switch (orderBy) {
            case RolesOrderBy.Slug:
              return roleOne.slug.toLowerCase().localeCompare(roleTwo.slug.toLowerCase());
            case RolesOrderBy.Type: {
              const roleOneValue = isCustomOrgRole(roleOne.slug) ? -1 : 1;
              const roleTwoValue = isCustomOrgRole(roleTwo.slug) ? -1 : 1;

              return roleTwoValue - roleOneValue;
            }
            case RolesOrderBy.Name:
            default:
              return roleOne.name.toLowerCase().localeCompare(roleTwo.name.toLowerCase());
          }
        }) ?? [],
    [roles, orderDirection, search, orderBy]
  );

  useResetPageHelper({
    totalCount: filteredRoles.length,
    offset,
    setPage
  });

  const handleSort = (column: RolesOrderBy) => {
    if (column === orderBy) {
      toggleOrderDirection();
      return;
    }

    setOrderBy(column);
    setOrderDirection(OrderByDirection.ASC);
  };

  const filteredRolesPage = filteredRoles.slice(offset, perPage * page);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {isSubOrganization ? "子" : ""}组织角色
            <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/organization#roles-and-access-control" />
          </CardTitle>
          <CardDescription>
            创建和管理 {isSubOrganization ? "sub-" : ""}组织角色
          </CardDescription>
          <CardAction>
            <OrgPermissionCan I={OrgPermissionActions.Create} a={OrgPermissionSubjects.Role}>
              {(isAllowed) => (
                <Button
                  variant={isSubOrganization ? "sub-org" : "org"}
                  onClick={() => {
                    handlePopUpOpen("role");
                  }}
                  isDisabled={!isAllowed}
                >
                  <PlusIcon />
                  创建
                </Button>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div>
            <div className="mb-4">
              <InputGroup>
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`搜索${isSubOrganization ? "sub-" : ""}组织角色...`}
                />
              </InputGroup>
            </div>
            {!isRolesLoading && !filteredRoles?.length ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>
                    {roles?.length
                      ? `没有与搜索匹配的${isSubOrganization ? "sub-" : ""}组织角色`
                      : "此组织没有任何角色"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {roles?.length ? "请调整搜索条件。" : "添加一个角色即可开始。"}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-1/3" onClick={() => handleSort(RolesOrderBy.Name)}>
                        名称
                        <ChevronDownIcon
                          className={twMerge(
                            "transition-transform",
                            orderDirection === OrderByDirection.DESC &&
                              orderBy === RolesOrderBy.Name &&
                              "rotate-180",
                            orderBy !== RolesOrderBy.Name && "opacity-30"
                          )}
                        />
                      </TableHead>
                      <TableHead className="w-1/3" onClick={() => handleSort(RolesOrderBy.Slug)}>
                        标识
                        <ChevronDownIcon
                          className={twMerge(
                            "transition-transform",
                            orderDirection === OrderByDirection.DESC &&
                              orderBy === RolesOrderBy.Slug &&
                              "rotate-180",
                            orderBy !== RolesOrderBy.Slug && "opacity-30"
                          )}
                        />
                      </TableHead>
                      <TableHead onClick={() => handleSort(RolesOrderBy.Type)}>
                        类型
                        <ChevronDownIcon
                          className={twMerge(
                            "transition-transform",
                            orderDirection === OrderByDirection.DESC &&
                              orderBy === RolesOrderBy.Type &&
                              "rotate-180",
                            orderBy !== RolesOrderBy.Type && "opacity-30"
                          )}
                        />
                      </TableHead>
                      <TableHead variant="action" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isRolesLoading &&
                      Array.from({ length: perPage }).map((_, i) => (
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
                            <Skeleton className="h-4 w-4" />
                          </TableCell>
                        </TableRow>
                      ))}
                    {filteredRolesPage.map((role) => {
                      const { id, name, slug } = role;
                      const isNonMutatable = ["owner", "admin", "member", "no-access"].includes(
                        slug
                      );
                      const isDefaultOrgRole =
                        !isSubOrganization &&
                        (isCustomOrgRole(slug)
                          ? id === currentOrg?.defaultMembershipRole
                          : slug === currentOrg?.defaultMembershipRole);
                      return (
                        <TableRow key={`role-list-${id}`} linked>
                          <TableCell isTruncatable>
                            <div className="flex gap-x-1.5">
                              <RowLink
                                to="/organizations/$orgId/roles/$roleId"
                                params={{ roleId: id, orgId }}
                              >
                                {name}
                              </RowLink>
                              {isDefaultOrgRole && (
                                <Tooltip>
                                  <TooltipTrigger asChild data-row-interactive>
                                    <Badge variant="info">默认</Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    加入您组织的成员将被分配 {name}{" "}
                                    角色，除非另有说明。
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </TableCell>
                          <TableCell isTruncatable>{slug}</TableCell>
                          <TableCell>
                            <Badge variant="ghost">
                              {isCustomOrgRole(slug) ? (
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
                                  variant="ghost"
                                  size="xs"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <MoreHorizontalIcon />
                                </IconButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="min-w-48" sideOffset={2} align="end">
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Edit}
                                  a={OrgPermissionSubjects.Role}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem asChild isDisabled={!isAllowed}>
                                      <Link
                                        to="/organizations/$orgId/roles/$roleId"
                                        params={{
                                          roleId: id,
                                          orgId
                                        }}
                                      >
                                        {isNonMutatable ? <EyeIcon /> : <PencilIcon />}
                                        {`${isNonMutatable ? "View" : "Edit"} 角色`}
                                      </Link>
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                                <OrgPermissionCan
                                  I={OrgPermissionActions.Create}
                                  a={OrgPermissionSubjects.Role}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handlePopUpOpen("duplicateRole", role);
                                      }}
                                      isDisabled={!isAllowed}
                                    >
                                      <CopyIcon />
                                      复制角色
                                    </DropdownMenuItem>
                                  )}
                                </OrgPermissionCan>
                                {!isDefaultOrgRole && !isSubOrganization && (
                                  <OrgPermissionCan
                                    I={OrgPermissionActions.Edit}
                                    a={OrgPermissionSubjects.Settings}
                                  >
                                    {(isAllowed) => (
                                      <DropdownMenuItem
                                        isDisabled={!isAllowed}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSetRoleAsDefault(slug);
                                        }}
                                      >
                                        <IdCardIcon />
                                        设为默认角色
                                      </DropdownMenuItem>
                                    )}
                                  </OrgPermissionCan>
                                )}
                                {!isNonMutatable && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div>
                                        <OrgPermissionCan
                                          I={OrgPermissionActions.Delete}
                                          a={OrgPermissionSubjects.Role}
                                        >
                                          {(isAllowed) => (
                                            <DropdownMenuItem
                                              variant="danger"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handlePopUpOpen("deleteRole", role);
                                              }}
                                              isDisabled={!isAllowed || isDefaultOrgRole}
                                            >
                                              <TrashIcon />
                                              删除角色
                                            </DropdownMenuItem>
                                          )}
                                        </OrgPermissionCan>
                                      </div>
                                    </TooltipTrigger>
                                    {isDefaultOrgRole && (
                                      <TooltipContent side="left">
                                        无法删除默认组织成员角色。请先重新指定默认角色后再删除。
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
                {Boolean(filteredRoles?.length) && (
                  <Pagination
                    count={filteredRoles!.length}
                    page={page}
                    perPage={perPage}
                    onChangePage={setPage}
                    onChangePerPage={handlePerPageChange}
                  />
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>
      <RoleModal popUp={popUp} handlePopUpToggle={handlePopUpToggle} />
      <ConfirmationAlertDialog
        isOpen={popUp.deleteRole.isOpen}
        title={`确定要删除 ${(popUp?.deleteRole?.data as TOrgRole)?.name || " "} 角色吗？`}
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("deleteRole", isOpen)}
        confirmKey={(popUp?.deleteRole?.data as TOrgRole)?.slug || ""}
        onConfirm={handleRoleDelete}
      />
      <UpgradeGate
        intent={{
          ...CustomRolesUpgradeIntent
        }}
        paywallKey="organization.org-role"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
      />
      <DuplicateOrgRoleModal
        isOpen={popUp.duplicateRole.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("duplicateRole", isOpen)}
        roleId={(popUp?.duplicateRole?.data as TOrgRole)?.id}
      />
    </>
  );
};

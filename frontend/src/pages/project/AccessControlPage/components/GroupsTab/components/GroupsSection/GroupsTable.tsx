import { useMemo } from "react";
import { format } from "date-fns";
import { ChevronDownIcon, MoreHorizontalIcon, SearchIcon, UserRoundXIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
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
  TableRow
} from "@app/components/v3";
import {
  ProjectPermissionActions,
  ProjectPermissionSub,
  useOrganization,
  useProject
} from "@app/context";
import {
  getInstancePinningLink,
  getProjectBaseURL,
  getProjectLabel,
  hidesProjects
} from "@app/helpers/project";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { useListWorkspaceGroups } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { GroupRoles } from "./GroupRoles";

type Props = {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteGroup", "group"]>,
    data?: {
      id?: string;
      name?: string;
    }
  ) => void;
};

enum GroupsOrderBy {
  Name = "name"
}

export const GroupTable = ({ handlePopUpOpen }: Props) => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const productLabel = getProjectLabel(currentProject?.type);
  const projectsHidden = hidesProjects(currentProject?.type);

  const {
    search,
    setSearch,
    setPage,
    page,
    perPage,
    setPerPage,
    offset,
    orderDirection,
    orderBy,
    toggleOrderDirection
  } = usePagination(GroupsOrderBy.Name, {
    initPerPage: getUserTablePreference("projectGroupsTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("projectGroupsTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data: groupMemberships = [], isPending } = useListWorkspaceGroups(
    currentProject?.id || "",
    currentProject?.type
  );

  const filteredGroupMemberships = useMemo(() => {
    const filtered = search
      ? groupMemberships?.filter(
          ({ group: { name, slug } }) =>
            name.toLowerCase().includes(search.toLowerCase()) ||
            slug.toLowerCase().includes(search.toLowerCase())
        )
      : groupMemberships;

    const ordered = [...filtered].sort((a, b) =>
      a.group.name.toLowerCase().localeCompare(b.group.name.toLowerCase())
    );

    return orderDirection === OrderByDirection.ASC ? ordered : ordered.reverse();
  }, [search, groupMemberships, orderBy, orderDirection]);

  useResetPageHelper({
    totalCount: filteredGroupMemberships.length,
    offset,
    setPage
  });

  const filteredGroupMembershipsPage = filteredGroupMemberships.slice(offset, perPage * page);

  return (
    <div>
      <div className="mb-4">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={projectsHidden ? "搜索组..." : "搜索项目用户组..."}
            aria-label={projectsHidden ? "搜索组" : "搜索项目用户组"}
          />
        </InputGroup>
      </div>
      {!isPending && !filteredGroupMemberships?.length ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {/* eslint-disable-next-line no-nested-ternary */}
              {search
                ? projectsHidden
                  ? "没有匹配搜索条件的用户组"
                  : "没有符合搜索条件的项目用户组"
                : projectsHidden
                  ? "未找到用户组"
                  : "未找到项目用户组"}
            </EmptyTitle>
            <EmptyDescription>
              {search ? "请调整搜索条件。" : "添加用户组以开始使用。"}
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
                  aria-sort={orderDirection === OrderByDirection.ASC ? "ascending" : "descending"}
                  onClick={toggleOrderDirection}
                >
                  名称
                  <ChevronDownIcon
                    className={twMerge(
                      "transition-transform",
                      orderDirection === OrderByDirection.DESC && "rotate-180"
                    )}
                  />
                </TableHead>
                <TableHead>{`${productLabel} 角色`}</TableHead>
                <TableHead>添加于</TableHead>
                <TableHead className="w-5">
                  <span className="sr-only">操作</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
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
                    <TableCell>
                      <Skeleton className="h-4 w-4" />
                    </TableCell>
                  </TableRow>
                ))}
              {!isPending &&
                filteredGroupMembershipsPage.map(
                  ({ group: { id, name, orgId: groupOrgId }, roles, createdAt }) => {
                    const isLinkedGroup =
                      groupOrgId != null && currentOrg != null && groupOrgId !== currentOrg.id;
                    return (
                      <TableRow linked key={`st-v3-${id}`}>
                        <TableCell isTruncatable>
                          <RowLink
                            {...(getInstancePinningLink(
                              currentOrg.id,
                              currentProject,
                              `groups/${id}`
                            ) ??
                              ({
                                to: `${getProjectBaseURL(currentProject.type)}/groups/$groupId`,
                                params: {
                                  orgId: currentOrg.id,
                                  projectId: currentProject.id,
                                  groupId: id
                                }
                              } as const))}
                          >
                            {name}
                          </RowLink>
                        </TableCell>
                        <TableCell>
                          <ProjectPermissionCan
                            I={ProjectPermissionActions.Edit}
                            a={ProjectPermissionSub.Groups}
                          >
                            {(isAllowed) => (
                              <GroupRoles
                                roles={roles}
                                disableEdit={!isAllowed || isLinkedGroup}
                                groupId={id}
                                groupName={name}
                              />
                            )}
                          </ProjectPermissionCan>
                        </TableCell>
                        <TableCell>{format(new Date(createdAt), "MMM d, yyyy")}</TableCell>
                        <TableCell data-row-interactive>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton
                                variant="ghost"
                                size="xs"
                                aria-label={`${name} 的操作`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <MoreHorizontalIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent sideOffset={2} align="end">
                              {!isLinkedGroup && (
                                <ProjectPermissionCan
                                  I={ProjectPermissionActions.Delete}
                                  a={ProjectPermissionSub.Groups}
                                >
                                  {(isAllowed) => (
                                    <DropdownMenuItem
                                      variant="danger"
                                      isDisabled={!isAllowed}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handlePopUpOpen("deleteGroup", {
                                          id,
                                          name
                                        });
                                      }}
                                    >
                                      <UserRoundXIcon />
                                      {`从 ${productLabel} 移除用户组`}
                                    </DropdownMenuItem>
                                  )}
                                </ProjectPermissionCan>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  }
                )}
            </TableBody>
          </Table>
          {Boolean(filteredGroupMemberships.length) && (
            <Pagination
              count={filteredGroupMemberships.length}
              page={page}
              perPage={perPage}
              onChangePage={setPage}
              onChangePerPage={handlePerPageChange}
            />
          )}
        </>
      )}
    </div>
  );
};

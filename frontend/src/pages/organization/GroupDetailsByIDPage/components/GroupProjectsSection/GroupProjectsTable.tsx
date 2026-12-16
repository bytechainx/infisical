import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Input,
  Loader,
  Pagination,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { useListGroupProjects } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { FilterReturnedProjects } from "@app/hooks/api/groups/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { GroupProjectRow } from "./GroupProjectRow";

type Props = {
  groupId: string;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["removeProjectFromGroup", "addGroupToProduct"]>,
    data?: object
  ) => void;
  hideAddToProject?: boolean;
};

enum GroupProjectsOrderBy {
  Name = "name"
}

export const GroupProjectsTable = ({
  groupId,
  handlePopUpOpen,
  hideAddToProject = false
}: Props) => {
  const { isSubOrganization } = useOrganization();

  const {
    search,
    debouncedSearch,
    setSearch,
    setPage,
    page,
    perPage,
    setPerPage,
    offset,
    orderDirection,
    orderBy,
    toggleOrderDirection
  } = usePagination(GroupProjectsOrderBy.Name, {
    initPerPage: getUserTablePreference("groupProjectsTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("groupProjectsTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data: groupMemberships, isPending } = useListGroupProjects({
    id: groupId,
    offset,
    limit: perPage,
    search: debouncedSearch,
    orderBy,
    orderDirection,
    filter: FilterReturnedProjects.ASSIGNED_PROJECTS
  });

  const totalCount = groupMemberships?.totalCount ?? 0;
  const projects = groupMemberships?.projects ?? [];

  useResetPageHelper({
    totalCount,
    offset,
    setPage
  });

  if (isPending) {
    return (
      <div className="flex h-40 w-full items-center justify-center">
        <Loader />
      </div>
    );
  }

  return (
    <>
      <Input
        className="mb-4"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="按项目名称搜索..."
      />
      {projects.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/3">产品</TableHead>
              <TableHead onClick={toggleOrderDirection} className="w-1/3">
                项目
                <ChevronDownIcon
                  className={twMerge(
                    orderDirection === OrderByDirection.DESC && "rotate-180",
                    "transition-transform"
                  )}
                />
              </TableHead>
              <TableHead>添加于</TableHead>
              <TableHead className="w-5" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => (
              <GroupProjectRow
                key={`group-project-${project.id}`}
                project={project}
                handlePopUpOpen={handlePopUpOpen}
              />
            ))}
          </TableBody>
        </Table>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {debouncedSearch
                ? "没有与此搜索匹配的成员关系"
                : "此用户组没有任何产品的访问权限"}
            </EmptyTitle>
            <EmptyDescription>
              {debouncedSearch
                ? "调整搜索筛选条件以查看成员身份。"
                : "将此用户组添加到产品，以授予其成员访问权限。"}
            </EmptyDescription>
            {!debouncedSearch && !hideAddToProject && (
              <EmptyContent>
                <Button
                  variant={isSubOrganization ? "sub-org" : "org"}
                  size="xs"
                  onClick={() => handlePopUpOpen("addGroupToProduct")}
                >
                  <PlusIcon />
                  添加到产品
                </Button>
              </EmptyContent>
            )}
          </EmptyHeader>
        </Empty>
      )}
      {Boolean(projects.length) && (
        <Pagination
          count={totalCount}
          page={page}
          perPage={perPage}
          onChangePage={setPage}
          onChangePerPage={handlePerPageChange}
        />
      )}
    </>
  );
};

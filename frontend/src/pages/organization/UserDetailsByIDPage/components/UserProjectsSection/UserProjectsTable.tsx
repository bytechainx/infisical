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
import { useGetOrgMembershipProjectMemberships } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { TListActorProjectMembershipsParams } from "@app/hooks/api/projects/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { UserProjectRow } from "./UserProjectRow";

type Props = {
  membershipId: string;
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["removeUserFromProject", "addUserToProduct"]>,
    data?: object
  ) => void;
  canAddToProduct: boolean;
};

enum UserProjectsOrderBy {
  Name = "Name"
}

const DEFAULT_PER_PAGE = 10;

export const getUserProjectsFirstPageParams = (): TListActorProjectMembershipsParams => ({
  limit: getUserTablePreference("userProjectsTable", PreferenceKey.PerPage, DEFAULT_PER_PAGE),
  offset: 0,
  orderDirection: OrderByDirection.ASC
});

export const UserProjectsTable = ({ membershipId, handlePopUpOpen, canAddToProduct }: Props) => {
  const { currentOrg, isSubOrganization } = useOrganization();
  const orgId = currentOrg?.id || "";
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
    toggleOrderDirection
  } = usePagination(UserProjectsOrderBy.Name, {
    initPerPage: getUserTablePreference(
      "userProjectsTable",
      PreferenceKey.PerPage,
      DEFAULT_PER_PAGE
    )
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("userProjectsTable", PreferenceKey.PerPage, newPerPage);
  };

  const projectSearch = debouncedSearch.trim();
  const { data, isPending, isError } = useGetOrgMembershipProjectMemberships(orgId, membershipId, {
    limit: perPage,
    offset,
    orderDirection,
    ...(projectSearch ? { search: projectSearch } : {})
  });
  const projectMemberships = data?.memberships ?? [];
  const totalCount = data?.totalCount ?? 0;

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

  if (isError) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>无法加载产品</EmptyTitle>
          <EmptyDescription>刷新页面后重试。</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <Input
        className="mb-4"
        maxLength={255}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        placeholder="按项目名称搜索..."
      />
      {projectMemberships.length ? (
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
              <TableHead>角色</TableHead>
              <TableHead className="w-5" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {projectMemberships.map((membership) => {
              return (
                <UserProjectRow
                  key={`user-project-membership-${membership.id}`}
                  membership={membership}
                  handlePopUpOpen={handlePopUpOpen}
                />
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {projectSearch
                ? "没有与此搜索匹配的成员关系"
                : "此用户没有任何产品的访问权限"}
            </EmptyTitle>
            <EmptyDescription>
              {projectSearch
                ? "调整搜索筛选条件以查看成员身份。"
                : "将此用户添加到产品，以授予其访问权限。"}
            </EmptyDescription>
            {!projectSearch && canAddToProduct && (
              <EmptyContent>
                <Button
                  variant={isSubOrganization ? "sub-org" : "org"}
                  size="xs"
                  onClick={() => handlePopUpOpen("addUserToProduct")}
                >
                  <PlusIcon />
                  添加到产品
                </Button>
              </EmptyContent>
            )}
          </EmptyHeader>
        </Empty>
      )}
      {Boolean(projectMemberships.length) && (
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

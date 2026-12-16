import { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  ChevronDownIcon,
  FolderIcon,
  MoreHorizontalIcon,
  SearchIcon,
  TrashIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Badge,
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
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { useGetUserWsServiceTokens } from "@app/hooks/api";
import { OrderByDirection } from "@app/hooks/api/generic/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

type Props = {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["deleteAPITokenConfirmation"]>,
    {
      name,
      id
    }: {
      name: string;
      id: string;
    }
  ) => void;
};

enum TokensOrderBy {
  Name = "name",
  Expiration = "expiration"
}

export const ServiceTokenTable = ({ handlePopUpOpen }: Props) => {
  const { currentProject } = useProject();
  const [activeSort, setActiveSort] = useState<TokensOrderBy | null>(TokensOrderBy.Name);
  const { data, isPending } = useGetUserWsServiceTokens({
    workspaceID: currentProject?.id || ""
  });

  const {
    search,
    setSearch,
    setPage,
    page,
    perPage,
    setPerPage,
    offset,
    orderDirection,
    setOrderDirection,
    setOrderBy
  } = usePagination<TokensOrderBy>(TokensOrderBy.Name, {
    initPerPage: getUserTablePreference("projectServiceTokens", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("projectServiceTokens", PreferenceKey.PerPage, newPerPage);
  };

  const filteredTokens = useMemo(
    () =>
      data
        ?.filter((token) => {
          const { name, scopes } = token;

          const searchValue = search.trim().toLowerCase();

          if (name.toLowerCase().includes(searchValue)) {
            return true;
          }

          return scopes.some(
            ({ environment, secretPath }) =>
              environment.toLowerCase().includes(searchValue) ||
              secretPath.toLowerCase().includes(searchValue)
          );
        })
        .sort((a, b) => {
          if (!activeSort) return 0;

          const [tokenOne, tokenTwo] = orderDirection === OrderByDirection.ASC ? [a, b] : [b, a];

          switch (activeSort) {
            case TokensOrderBy.Expiration:
              if (!tokenOne.expiresAt && !tokenTwo.expiresAt) return 0;
              if (!tokenOne.expiresAt) return 1;
              if (!tokenTwo.expiresAt) return -1;

              return (
                new Date(tokenOne.expiresAt).getTime() - new Date(tokenTwo.expiresAt).getTime()
              );

            case TokensOrderBy.Name:
            default:
              return tokenOne.name.toLowerCase().localeCompare(tokenTwo.name.toLowerCase());
          }
        }) ?? [],
    [activeSort, data, orderDirection, search]
  );

  useResetPageHelper({
    totalCount: filteredTokens.length,
    offset,
    setPage
  });

  const handleSort = (column: TokensOrderBy, direction: "ascending" | "descending" | "none") => {
    if (direction === "none") {
      setActiveSort(null);
      return;
    }

    setActiveSort(column);
    setOrderBy(column);
    setOrderDirection(direction === "ascending" ? OrderByDirection.ASC : OrderByDirection.DESC);
  };

  const getAriaSort = (column: TokensOrderBy) => {
    if (activeSort !== column) return "none";
    return orderDirection === OrderByDirection.ASC ? "ascending" : "descending";
  };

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
            aria-label="搜索服务令牌"
            placeholder="按名称、环境或密钥路径搜索服务令牌..."
          />
        </InputGroup>
      </div>
      {!isPending && !filteredTokens?.length ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {search ? "没有符合搜索条件的服务令牌" : "未找到服务令牌"}
            </EmptyTitle>
            <EmptyDescription>
              {search ? "请调整搜索条件。" : "创建令牌即可开始。"}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead
                  sortDirection={getAriaSort(TokensOrderBy.Name)}
                  onSortChange={(direction) => handleSort(TokensOrderBy.Name, direction)}
                >
                  名称
                  <ChevronDownIcon
                    className={twMerge(
                      "transition-transform",
                      orderDirection === OrderByDirection.DESC &&
                        activeSort === TokensOrderBy.Name &&
                        "rotate-180",
                      activeSort !== TokensOrderBy.Name && "opacity-30"
                    )}
                  />
                </TableHead>
                <TableHead>环境 / 密钥路径</TableHead>
                <TableHead
                  sortDirection={getAriaSort(TokensOrderBy.Expiration)}
                  onSortChange={(direction) => handleSort(TokensOrderBy.Expiration, direction)}
                >
                  有效期至
                  <ChevronDownIcon
                    className={twMerge(
                      "transition-transform",
                      orderDirection === OrderByDirection.DESC &&
                        activeSort === TokensOrderBy.Expiration &&
                        "rotate-180",
                      activeSort !== TokensOrderBy.Expiration && "opacity-30"
                    )}
                  />
                </TableHead>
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
                filteredTokens.slice(offset, perPage * page).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell isTruncatable>{row.name}</TableCell>
                    <TableCell>
                      <div className="flex flex-row gap-1">
                        {row?.scopes.map(({ secretPath, environment }) => (
                          <Badge key={`${row.id}-${environment}-${secretPath}`} variant="neutral">
                            <span className="border-r border-border pr-1.5">{environment}</span>
                            <FolderIcon className="text-folder" />
                            <span>{secretPath}</span>
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {row.expiresAt ? (
                        format(row.expiresAt, "MMM d, yyyy h:mm aa")
                      ) : (
                        <span className="text-muted">&mdash;</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            variant="ghost"
                            size="xs"
                            aria-label={`${row.name} 项操作`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontalIcon />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent sideOffset={2} align="end">
                          <ProjectPermissionCan
                            I={ProjectPermissionActions.Delete}
                            a={ProjectPermissionSub.ServiceTokens}
                          >
                            {(isAllowed) => (
                              <DropdownMenuItem
                                variant="danger"
                                isDisabled={!isAllowed}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePopUpOpen("deleteAPITokenConfirmation", {
                                    name: row.name,
                                    id: row.id
                                  });
                                }}
                              >
                                <TrashIcon />
                                删除令牌
                              </DropdownMenuItem>
                            )}
                          </ProjectPermissionCan>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
          {Boolean(filteredTokens.length) && (
            <Pagination
              count={filteredTokens.length}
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

import { useState } from "react";
import { SearchIcon } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { useDebounce } from "@app/hooks";
import { useGetOrgUsers } from "@app/hooks/api";

export const ServerAdminsPanel = () => {
  const [searchUserFilter, setSearchUserFilter] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchUserFilter, 500);
  const { currentOrg } = useOrganization();

  const { data: orgUsers, isPending } = useGetOrgUsers(currentOrg?.id || "");

  const serverAdmins = orgUsers?.filter((orgUser) => orgUser.user.superAdmin) ?? [];

  const adminUsers = serverAdmins.filter((orgUser) => {
    if (!debouncedSearchTerm) return true;
    const term = debouncedSearchTerm.toLowerCase();
    return (
      orgUser.user.email?.toLowerCase().includes(term) ||
      orgUser.user.firstName?.toLowerCase().includes(term) ||
      orgUser.user.lastName?.toLowerCase().includes(term)
    );
  });

  const isEmpty = !isPending && adminUsers.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          value={searchUserFilter}
          onChange={(e) => setSearchUserFilter(e.target.value)}
          placeholder="搜索服务器管理员..."
        />
      </InputGroup>
      <div className="min-h-0 thin-scrollbar flex-1 overflow-y-auto">
        {isPending && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, idx) => (
              // eslint-disable-next-line react/no-array-index-key
              <Skeleton key={`server-admins-skeleton-${idx}`} className="h-10 w-full" />
            ))}
          </div>
        )}
        {isEmpty && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>
                {serverAdmins.length ? "没有符合您搜索条件的服务器管理员" : "暂无服务器管理员"}
              </EmptyTitle>
              <EmptyDescription>
                {serverAdmins.length
                  ? "请尝试其他名称或电子邮箱。"
                  : "在管理控制台中将用户提升为服务器管理员后，即可在此列表中看到该用户。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!isPending && adminUsers.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/2">名称</TableHead>
                <TableHead className="w-1/2">邮箱</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {adminUsers.map(({ user }) => {
                const name =
                  user.firstName || user.lastName
                    ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
                    : user.username;
                return (
                  <TableRow key={`admin-${user.id}`}>
                    <TableCell className="w-1/2 break-words">{name}</TableCell>
                    <TableCell className="w-1/2 break-words">{user.email}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
};

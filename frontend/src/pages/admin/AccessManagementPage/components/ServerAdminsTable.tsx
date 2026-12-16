import { Dispatch, SetStateAction, useState } from "react";
import {
  AlertTriangleIcon,
  EllipsisVerticalIcon,
  PlusIcon,
  SearchIcon,
  ShieldOffIcon,
  Trash2Icon,
  UserRoundXIcon,
  UsersIcon
} from "lucide-react";

import {
  InstanceUserManagementUpgradeIntent,
  UpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Pagination,
  SelectedActionBar,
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
import { useSubscription, useUser } from "@app/context";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import { useDebounce, usePagination, usePopUp } from "@app/hooks";
import {
  useAdminBulkDeleteUsers,
  useAdminDeleteUser,
  useAdminGetUsers,
  useRemoveUserServerAdminAccess
} from "@app/hooks/api";
import { User } from "@app/hooks/api/users/types";
import { UsePopUpState } from "@app/hooks/usePopUp";
import { AddServerAdminModal } from "@app/pages/admin/AccessManagementPage/components/AddServerAdminModal";
import { ConfirmActionDialog } from "@app/pages/admin/components/ConfirmActionDialog";
import { V3TableEmptyState, V3TableSkeleton } from "@app/pages/admin/components/V3TableHelpers";

const removeServerAdminUpgradePlanMessage = "Removing Server Admin permissions from user";

const ServerAdminsPanelTable = ({
  handlePopUpOpen,
  users,
  isPending,
  searchUserFilter,
  setSearchUserFilter,
  selectedUsers,
  setSelectedUsers,
  totalCount,
  page,
  perPage,
  setPage,
  handlePerPageChange
}: {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<
      ["removeUser", "upgradePlan", "addServerAdmin", "removeServerAdmin"]
    >,
    data?: {
      username: string;
      id: string;
      message?: string;
    }
  ) => void;
  isPending: boolean;
  users?: User[];
  searchUserFilter: string;
  setSearchUserFilter: (filter: string) => void;
  selectedUsers: User[];
  setSelectedUsers: Dispatch<SetStateAction<User[]>>;
  totalCount: number;
  page: number;
  perPage: number;
  setPage: Dispatch<SetStateAction<number>>;
  handlePerPageChange: (newPerPage: number) => void;
}) => {
  const { subscription } = useSubscription();

  const isEmpty = !isPending && totalCount === 0;

  const selectedUserIds = selectedUsers.map((user) => user.id);

  const isPageSelected = users?.length
    ? users.every((user) => selectedUserIds.includes(user.id))
    : false;

  // eslint-disable-next-line no-nested-ternary
  const isPageIndeterminate = isPageSelected
    ? false
    : users?.length
      ? users?.some((user) => selectedUserIds.includes(user.id))
      : false;

  return (
    <>
      <div className="flex items-center gap-x-2">
        <InputGroup className="flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-label="搜索服务器管理员"
            value={searchUserFilter}
            onChange={(e) => setSearchUserFilter(e.target.value)}
            placeholder="搜索管理员..."
          />
        </InputGroup>
        <Button variant="neutral" onClick={() => handlePopUpOpen("addServerAdmin")}>
          <PlusIcon />
          添加管理员
        </Button>
      </div>
      <div className="mt-4">
        {!isEmpty && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-5">
                  <Checkbox
                    aria-label="全选此页上的服务器管理员"
                    id="member-page-select"
                    isChecked={isPageSelected || isPageIndeterminate}
                    isIndeterminate={isPageIndeterminate}
                    onCheckedChange={() => {
                      if (isPageSelected) {
                        setSelectedUsers((prev) =>
                          prev.filter((u) => !users?.find((user) => user.id === u.id))
                        );
                      } else {
                        setSelectedUsers((prev) => [
                          ...prev,
                          ...(users?.filter((u) => !prev.find((user) => user.id === u.id)) ?? [])
                        ]);
                      }
                    }}
                  />
                </TableHead>
                <TableHead className="w-5/12">名称</TableHead>
                <TableHead className="w-1/2">用户名</TableHead>
                <TableHead variant="action" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending && <V3TableSkeleton columns={4} name="users" />}
              {!isPending &&
                users?.map((user) => {
                  const { username, email, firstName, lastName, id } = user;
                  const name =
                    firstName || lastName ? `${firstName ?? ""} ${lastName ?? ""}`.trim() : null;

                  const isSelected = selectedUserIds.includes(id);
                  return (
                    <TableRow key={`user-${id}`} className="w-full">
                      <TableCell>
                        <Checkbox
                          aria-label={`选择用户 ${username || email}`}
                          id={`select-user-${id}`}
                          isChecked={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUsers((prev) =>
                              isSelected ? prev.filter((u) => u.id !== id) : [...prev, user]
                            );
                          }}
                        />
                      </TableCell>
                      <TableCell className="w-5/12 max-w-0">
                        <p className="truncate">
                          {name ?? <span className="text-muted">未设置</span>}
                        </p>
                      </TableCell>
                      <TableCell className="w-5/12 max-w-0">
                        <p className="truncate">{username || email}</p>
                      </TableCell>
                      <TableCell variant="action">
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton aria-label="选项" size="xs" variant="ghost">
                                <EllipsisVerticalIcon />
                              </IconButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent sideOffset={2} align="end">
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePopUpOpen("removeUser", {
                                    username,
                                    id
                                  });
                                }}
                              >
                                <UserRoundXIcon />
                                移除用户
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!subscription?.instanceUserManagement) {
                                    handlePopUpOpen("upgradePlan", {
                                      username,
                                      id,
                                      message: removeServerAdminUpgradePlanMessage
                                    });
                                    return;
                                  }
                                  handlePopUpOpen("removeServerAdmin", {
                                    username,
                                    id
                                  });
                                }}
                              >
                                <ShieldOffIcon />
                                移除服务器管理员
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        )}
        {!isPending && isEmpty && <V3TableEmptyState title="未找到用户" icon={UsersIcon} />}
        {!isEmpty && (
          <Pagination
            count={totalCount}
            page={page}
            perPage={perPage}
            onChangePage={(newPage) => setPage(newPage)}
            onChangePerPage={handlePerPageChange}
          />
        )}
      </div>
    </>
  );
};

export const ServerAdminsTable = () => {
  const { handlePopUpToggle, popUp, handlePopUpOpen, handlePopUpClose } = usePopUp([
    "removeUser",
    "upgradePlan",
    "addServerAdmin",
    "removeServerAdmin",
    "removeUsers"
  ] as const);

  const {
    user: { id: userId }
  } = useUser();

  const { mutateAsync: deleteUser } = useAdminDeleteUser();
  const { mutateAsync: deleteUsers } = useAdminBulkDeleteUsers();
  const { mutateAsync: removeAdminAccess } = useRemoveUserServerAdminAccess();

  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [searchUserFilter, setSearchUserFilter] = useState("");
  const [debouncedSearchTerm] = useDebounce(searchUserFilter, 500);

  const { offset, limit, setPage, perPage, page, setPerPage } = usePagination("", {
    initPerPage: getUserTablePreference("ServerAdminUsersTable", PreferenceKey.PerPage, 20)
  });

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setUserTablePreference("ServerAdminUsersTable", PreferenceKey.PerPage, newPerPage);
  };

  const { data, isPending } = useAdminGetUsers({
    limit,
    offset,
    searchTerm: debouncedSearchTerm,
    adminsOnly: true
  });

  const { users = [], totalCount = 0 } = data ?? {};

  const handleRemoveUser = async () => {
    const { id } = popUp.removeUser.data as { id: string; username: string };

    await deleteUser(id);
    createNotification({
      type: "success",
      text: "用户删除成功"
    });

    handlePopUpClose("removeUser");
  };

  const handleRemoveServerAdminAccess = async () => {
    const { id } = popUp.removeServerAdmin.data as {
      id: string;
      username: string;
    };

    await removeAdminAccess(id);
    createNotification({
      type: "success",
      text: "已成功移除该用户的服务器管理员权限"
    });

    handlePopUpClose("removeServerAdmin");
  };

  const handleRemoveUsers = async () => {
    await deleteUsers(selectedUsers.map((user) => user.id));

    createNotification({
      text: "成功移除用户",
      type: "success"
    });

    setSelectedUsers([]);
    handlePopUpClose("removeUsers");
  };

  return (
    <>
      <SelectedActionBar
        selectedCount={selectedUsers.length}
        onClearSelection={() => setSelectedUsers([])}
      >
        <Button
          variant="danger"
          onClick={() => {
            if (!selectedUsers?.length) return;

            handlePopUpOpen("removeUsers");
          }}
          size="xs"
        >
          <Trash2Icon />
          删除
        </Button>
      </SelectedActionBar>
      <Card className="mb-6">
        <CardContent>
          <ServerAdminsPanelTable
            handlePopUpOpen={handlePopUpOpen}
            users={users}
            selectedUsers={selectedUsers}
            setSelectedUsers={setSelectedUsers}
            searchUserFilter={searchUserFilter}
            setSearchUserFilter={setSearchUserFilter}
            isPending={isPending}
            page={page}
            perPage={perPage}
            setPage={setPage}
            handlePerPageChange={handlePerPageChange}
            totalCount={totalCount}
          />
        </CardContent>
        <ConfirmActionDialog
          isOpen={popUp.removeUser.isOpen}
          confirmationKey="remove"
          title={`确定要删除用户名为 ${(popUp?.removeUser?.data as { id: string; username: string })?.username || ""} 的用户吗？`}
          onOpenChange={(isOpen) => handlePopUpToggle("removeUser", isOpen)}
          onConfirm={handleRemoveUser}
        />
        <ConfirmActionDialog
          isOpen={popUp.removeServerAdmin.isOpen}
          title={`确定要移除 ${(popUp?.removeServerAdmin?.data as { id: string; username: string })?.username || ""} 的服务器管理员权限吗？`}
          onOpenChange={(isOpen) => handlePopUpToggle("removeServerAdmin", isOpen)}
          confirmationKey="confirm"
          description="您稍后可以重新授予服务器管理员访问权限。"
          onConfirm={handleRemoveServerAdminAccess}
          confirmLabel="Remove Access"
        />
        <AddServerAdminModal
          isOpen={popUp.addServerAdmin.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("addServerAdmin", isOpen)}
        />
        <UpgradeGate
          intent={{
            ...InstanceUserManagementUpgradeIntent
          }}
          paywallKey="admin.server-admins"
          isOpen={popUp.upgradePlan.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        />
        <ConfirmActionDialog
          isOpen={popUp.removeUsers.isOpen}
          title="确定要删除以下用户吗？"
          onOpenChange={(isOpen) => handlePopUpToggle("removeUsers", isOpen)}
          confirmationKey="confirm"
          onConfirm={handleRemoveUsers}
          confirmLabel="Remove"
        >
          <div className="mt-4 text-sm text-muted">以下用户将被删除：</div>
          <div className="mt-2 max-h-80 overflow-y-auto rounded-sm border border-border-control bg-danger/10 p-4 pl-8 text-sm text-danger">
            <ul className="list-disc">
              {selectedUsers?.map((user) => {
                const email = user.email ?? user.username;
                return (
                  <li key={user.id}>
                    <div className="flex items-center gap-x-1">
                      <p>
                        {user.firstName || user.lastName ? (
                          <>
                            {`${`${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()} `}(
                            <span className="break-all">{email}</span>)
                          </>
                        ) : (
                          <span className="break-all">{email}</span>
                        )}{" "}
                      </p>
                      {userId === user.id && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant="danger">
                              <AlertTriangleIcon />
                              正在删除您自己
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>
                            确定要将自己从此实例中移除吗？
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </ConfirmActionDialog>
      </Card>
    </>
  );
};

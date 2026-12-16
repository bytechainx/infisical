import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Badge } from "@infisical/cipher/ui/badge";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { UserCogIcon } from "lucide-react";

import type { Identity } from "@app/hooks/api/identities/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { ConfirmDialog, pagination, usePageReset, usePaging } from "./shared";

export const IdentitiesTab = () => {
  const admin = useV4Adapter("admin");
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 500);
  const paging = usePaging("ResourceOverviewIdentitiesTable", 10);
  const { data, isPending, error } = admin.useIdentities({
    limit: paging.perPage,
    offset: paging.offset,
    searchTerm: debouncedSearch
  });
  const identities = data?.identities ?? [];
  const totalCount = data?.totalCount ?? 0;
  usePageReset(paging, totalCount);
  const removeAdmin = admin.useRemoveIdentityServerAdminAccess();
  const [revoking, setRevoking] = useState<Identity>();

  if (error) throw error;

  const columns: DataTableColumn<Identity>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (identity) => identity.name,
      render: (identity) => (
        <Inline gap={8} align="center" wrap={false}>
          <span>{identity.name}</span>
          {identity.isInstanceAdmin && (
            <Badge tone="info">
              <Icon icon={UserCogIcon} />
              服务器管理员
            </Badge>
          )}
        </Inline>
      )
    }
  ];

  return (
    <Stack gap="toolbar">
      <FilterBar
        label="机器身份筛选条件"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索机器身份"
            placeholder="按名称搜索机器身份..."
            slashShortcut
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              paging.setPage(1);
            }}
          />
        }
      />
      <DataTable
        label="机器身份"
        rows={identities}
        columns={columns}
        loading={isPending}
        loadingRows={10}
        getRowId={(identity) => identity.id}
        rowLabel={(identity) => identity.name}
        rowActions={{
          menuLabel: "Machine identity options",
          menuDisabledReason: (identity) =>
            identity.isInstanceAdmin ? undefined : "This machine identity isn't a server admin",
          renderMenu: (identity) => (
            <DropdownMenuItem variant="destructive" onSelect={() => setRevoking(identity)}>
              <Icon name="x" />
              移除服务器管理员
            </DropdownMenuItem>
          )
        }}
        empty={
          debouncedSearch ? (
            <NoResultsState
              onClear={() => {
                setSearch("");
                paging.setPage(1);
              }}
            />
          ) : (
            <EmptyState size="sm" icon="machine" title="未找到身份" />
          )
        }
        pagination={pagination(paging, totalCount, "Machine identity pages")}
      />
      <ConfirmDialog
        open={Boolean(revoking)}
        onOpenChange={(open) => !open && setRevoking(undefined)}
        title={`确定要移除 ${revoking?.name ?? ""} 的服务器管理员访问权限吗？`}
        description="您稍后可以重新授予服务器管理员访问权限。"
        confirmText="移除"
        actionLabel="移除访问权限"
        onConfirm={async () => {
          if (!revoking) return;
          await removeAdmin.mutateAsync(revoking.id);
          saved("Successfully removed server admin permissions");
        }}
      />
    </Stack>
  );
};

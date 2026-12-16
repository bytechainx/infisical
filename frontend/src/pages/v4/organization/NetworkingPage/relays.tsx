import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { useNavigate, useParams } from "@tanstack/react-router";
import { formatRelative } from "date-fns";

import {
  OrgPermissionSubjects,
  OrgRelayPermissionActions
} from "@app/context/OrgPermissionContext/types";
import type { TRelay } from "@app/hooks/api/relays/types";
import { slugSchema } from "@app/lib/schemas";

import { useOrgPermission } from "../../access/permissions";
import { toast } from "../../access/toast";
import { AccessRestricted, orgPermission, RESTRICTED, usePagedList } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo, v4Path } from "../../links";
import { ConfirmDialog } from "../../networking/confirm-dialog";
import { RelayHealthCell } from "../../networking/health";

const relayNameSchema = slugSchema({ min: 1, max: 32, field: "Name" });

const matches = (relay: TRelay, needle: string) => relay.name.toLowerCase().includes(needle);
const compare = (a: TRelay, b: TRelay, columnId: string) => {
  if (columnId === "host") return a.host.localeCompare(b.host) || a.name.localeCompare(b.name);
  if (columnId === "created")
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  return a.name.localeCompare(b.name);
};

const CreateRelayDialog = ({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const navigate = useNavigate();
  const createRelay = useV4Adapter("networking").useCreateRelay();
  const [name, setName] = useState("");
  const [host, setHost] = useState("");
  const [errors, setErrors] = useState<{ name?: string; host?: string }>({});
  const [pending, setPending] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setName("");
          setHost("");
          setErrors({});
        }
        onOpenChange(next);
      }}
    >
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>创建中继</DialogTitle>
          <DialogDescription>
            在该中继的详情页为其生成注册令牌。
          </DialogDescription>
        </DialogHeader>
        <form
          id="networking-relay"
          onSubmit={async (event) => {
            event.preventDefault();
            const parsed = relayNameSchema.safeParse(name);
            const next = {
              name: parsed.success ? undefined : parsed.error.issues[0]?.message,
              host: host.trim() ? undefined : "Host is required"
            };
            setErrors(next);
            if (next.name || next.host) return;
            setPending(true);
            try {
              const relay = await createRelay.mutateAsync({
                name: name.trim(),
                host: host.trim(),
                authMethod: { method: "token" }
              });
              onOpenChange(false);
              navigate({
                to: v4Path("/organizations/$orgId/networking/relays/$relayId"),
                params: { orgId, relayId: relay.id }
              });
            } catch {
              // The global mutation handler reports the API error.
            } finally {
              setPending(false);
            }
          }}
        >
          <Stack gap={16}>
            <Field label="名称" error={errors.name}>
              <Input
                autoFocus
                autoComplete="off"
                placeholder="my-relay"
                value={name}
                invalid={Boolean(errors.name)}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label="主机" error={errors.host}>
              <Input
                mono
                autoComplete="off"
                placeholder="10.0.0.5 或 relay.example.com"
                value={host}
                invalid={Boolean(errors.host)}
                onChange={(event) => setHost(event.target.value)}
              />
            </Field>
          </Stack>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="networking-relay"
            loading={pending}
            disabledReason={
              (!name.trim() && "Enter a name first") ||
              (!host.trim() && "Enter a host first") ||
              undefined
            }
          >
            创建中继
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const RelaysPanel = ({
  creating,
  onCloseCreate
}: {
  creating: boolean;
  onCloseCreate: () => void;
}) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const go = useGo();
  const networking = useV4Adapter("networking");
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: relays = [], isPending } = networking.useRelays();
  const deleteRelay = networking.useDeleteRelay();
  const [deleting, setDeleting] = useState<TRelay>();
  const list = usePagedList({
    table: "relaysTable",
    rows: relays,
    matches,
    compare,
    initialSort: { columnId: "name", direction: "asc" }
  });
  const can = (action: OrgRelayPermissionActions) =>
    permission.can(action, OrgPermissionSubjects.Relay);

  const dialogs = (
    <>
      <CreateRelayDialog open={creating} onOpenChange={(open) => !open && onCloseCreate()} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={`删除 ${deleting?.name ?? "relay"}？`}
        description="此操作将从您的组织中永久移除该中继，且无法撤销。"
        confirmText="删除"
        action="Delete relay"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteRelay.mutateAsync(deleting.id);
          toast({ tone: "ok", title: "中继删除成功" });
        }}
      />
    </>
  );

  if (!permissionPending && !can(OrgRelayPermissionActions.ListRelays))
    return (
      <>
        <AccessRestricted
          missing={[
            orgPermission(OrgRelayPermissionActions.ListRelays, OrgPermissionSubjects.Relay)
          ]}
        />
        {dialogs}
      </>
    );

  const canDelete = can(OrgRelayPermissionActions.DeleteRelays);
  const columns: DataTableColumn<TRelay>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      grow: true,
      text: (relay) => relay.name,
      render: (relay) =>
        relay.orgId ? (
          <RowLink link={go.link(orgHref(orgId, `/networking/relays/${relay.id}`))}>
            {relay.name}
          </RowLink>
        ) : (
          <Inline gap={8} align="center" wrap={false}>
            {relay.name}
            <Badge reason="This relay is managed by Infisical." tone="soft">
              已管理
            </Badge>
          </Inline>
        )
    },
    {
      id: "host",
      header: "主机",
      mono: true,
      sortable: true,
      width: 240,
      render: (relay) => relay.host
    },
    {
      id: "created",
      header: "已创建",
      sortable: true,
      width: 200,
      render: (relay) => formatRelative(new Date(relay.createdAt), new Date())
    },
    {
      id: "health",
      header: "健康检查",
      width: 160,
      render: (relay) => <RelayHealthCell relay={relay} />
    }
  ];

  return (
    <Stack gap={24}>
      <FilterBar
        label="中继筛选器"
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label="搜索中继"
            placeholder="搜索中继"
            slashShortcut
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
          />
        }
      />
      <DataTable
        label="中继"
        rows={list.pageRows}
        loading={isPending}
        columns={columns}
        getRowId={(relay) => relay.id}
        rowLabel={(relay) => relay.name}
        sort={list.sort}
        onSortChange={list.setSort}
        pagination={list.pagination}
        rowActions={{
          inline: [
            {
              label: "复制中继 ID",
              icon: "copy",
              onSelect: async (relay) => {
                if (await copyText(relay.id))
                  toast({ tone: "neutral", title: "中继 ID 已复制到剪贴板" });
              }
            }
          ],
          renderMenu: (relay) => {
            let reason: string | undefined;
            if (!canDelete) reason = RESTRICTED;
            else if (!relay.orgId) reason = "Managed by Infisical";
            return (
              <DropdownMenuItem
                variant="destructive"
                disabledReason={reason}
                onSelect={() => setDeleting(relay)}
              >
                <Icon name="trash" />
                删除中继
              </DropdownMenuItem>
            );
          }
        }}
        empty={
          relays.length ? (
            <NoResultsState onClear={() => list.setSearch("")} />
          ) : (
            <EmptyState size="sm" icon="server" title="暂无中继" />
          )
        }
      />
      {dialogs}
    </Stack>
  );
};

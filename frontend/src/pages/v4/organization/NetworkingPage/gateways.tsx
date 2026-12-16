import { useMemo, useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Switch } from "@infisical/cipher/ui/switch";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { useNavigate, useParams } from "@tanstack/react-router";
import { HeartPulseIcon } from "lucide-react";

import {
  OrgGatewayPermissionActions,
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type { TGatewayPool } from "@app/hooks/api/gateway-pools/types";
import type { TGatewayV2 } from "@app/hooks/api/gateways-v2/types";

import { useOrgPermission } from "../../access/permissions";
import { toast } from "../../access/toast";
import { AccessRestricted, orgPermission, RESTRICTED, usePagedList } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo, v4Path } from "../../links";
import { GatewayCliVersion, gatewayCliVersionText } from "../../networking/cli-version";
import { ConfirmDialog } from "../../networking/confirm-dialog";
import { GatewayConnectedCell } from "../../networking/connected-resources";
import {
  GatewayHealthCell,
  isGatewayRegistered,
  useGatewayHealthCheck
} from "../../networking/health";
import { NameDialog } from "../../networking/name-dialog";
import type { NetworkingDialog } from "./NetworkingPage";
import { PoolSheet, PoolsTable } from "./pools";

type GatewayView = "all-gateways" | "gateway-pools";

const matches = (gateway: TGatewayV2, needle: string) =>
  gateway.name.toLowerCase().includes(needle);

const compare = (a: TGatewayV2, b: TGatewayV2, columnId: string) => {
  if (columnId === "connected")
    return a.connectedResourcesCount - b.connectedResourcesCount || a.name.localeCompare(b.name);
  return a.name.localeCompare(b.name);
};

const Enforcement = ({ onUpgrade }: { onUpgrade: () => void }) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const org = useV4Adapter("org");
  const { data: organization } = org.useOrganization(orgId);
  const { data: subscription } = useV4Adapter("networking").useSubscription(orgId);
  const update = org.useUpdateOrganization();
  const { permission } = useOrgPermission();
  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.Settings);
  const required = Boolean(organization?.requireGatewayPools);
  return (
    <Card
      title={
        <Inline gap={8} align="center">
          需要网关池
          {required && <Badge tone="ok">启用</Badge>}
        </Inline>
      }
      description="资源仅通过网关池连接，而非单个网关。已在使用单个网关的资源将继续正常运行。"
      action={
        <Switch
          aria-label="需要网关池"
          checked={required}
          disabled={!canEdit || update.isPending}
          title={canEdit ? undefined : RESTRICTED}
          onChange={async (next) => {
            if (next && !subscription?.gatewayPool) {
              onUpgrade();
              return;
            }
            await update.mutateAsync({ orgId, requireGatewayPools: next });
            toast({
              tone: "ok",
              title: next
                ? "此组织中的资源现需使用网关池"
                : "此组织中的资源现可使用独立网关"
            });
          }}
        />
      }
    />
  );
};

export const GatewaysPanel = ({
  view,
  onViewChange,
  dialog,
  onDialogChange
}: {
  view: GatewayView;
  onViewChange: (view: GatewayView) => void;
  dialog?: NetworkingDialog;
  onDialogChange: (dialog?: NetworkingDialog) => void;
}) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const navigate = useNavigate();
  const go = useGo();
  const networking = useV4Adapter("networking");
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: subscription } = networking.useSubscription(orgId);
  const showPools = Boolean(subscription?.gatewayPool);
  const { data: gateways = [], isPending } = networking.useGateways();
  const { data: pools = [] } = networking.usePools({
    enabled: showPools,
    refetchInterval: 15_000
  });
  const createGateway = networking.useCreateGateway();
  const updateGateway = networking.useUpdateGateway();
  const deleteGateway = networking.useDeleteGateway();
  const createPool = networking.useCreatePool();
  const healthCheck = useGatewayHealthCheck();
  const [poolSearch, setPoolSearch] = useState("");
  const [renaming, setRenaming] = useState<TGatewayV2>();
  const [deleting, setDeleting] = useState<TGatewayV2>();
  const [poolId, setPoolId] = useState<string>();
  const list = usePagedList({
    table: "gatewaysTable",
    rows: gateways,
    matches,
    compare,
    initialSort: { columnId: "name", direction: "asc" }
  });
  const poolsByGateway = useMemo(() => {
    const map = new Map<string, TGatewayPool[]>();
    pools.forEach((pool) =>
      pool.memberGatewayIds.forEach((gatewayId) =>
        map.set(gatewayId, [...(map.get(gatewayId) ?? []), pool])
      )
    );
    return map;
  }, [pools]);

  const can = (action: OrgGatewayPermissionActions) =>
    permission.can(action, OrgPermissionSubjects.Gateway);

  if (!permissionPending && !can(OrgGatewayPermissionActions.ListGateways))
    return (
      <AccessRestricted
        missing={[
          orgPermission(OrgGatewayPermissionActions.ListGateways, OrgPermissionSubjects.Gateway)
        ]}
      />
    );

  const canEdit = can(OrgGatewayPermissionActions.EditGateways);
  const canDelete = can(OrgGatewayPermissionActions.DeleteGateways);
  const isPools = view === "gateway-pools";

  const columns: DataTableColumn<TGatewayV2>[] = [
    {
      id: "name",
      header: "名称",
      sortable: true,
      primary: true,
      grow: true,
      text: (gateway) => gateway.name,
      render: (gateway) => (
        <RowLink link={go.link(orgHref(orgId, `/networking/gateways/${gateway.id}`))}>
          {gateway.name}
        </RowLink>
      )
    },
    ...(showPools
      ? [
          {
            id: "pools",
            header: "资源池",
            width: 240,
            dropFirst: true,
            render: (gateway: TGatewayV2) => {
              const memberOf = poolsByGateway.get(gateway.id) ?? [];
              if (!memberOf.length) return null;
              return (
                <Inline gap={4} wrap>
                  {memberOf.map((pool) => (
                    <Button
                      key={pool.id}
                      variant="link"
                      underline="hover"
                      data-row-interactive=""
                      onClick={() => setPoolId(pool.id)}
                    >
                      {pool.name}
                    </Button>
                  ))}
                </Inline>
              );
            }
          }
        ]
      : []),
    {
      id: "connected",
      header: "已连接",
      sortable: true,
      width: 140,
      dropFirst: true,
      render: (gateway) =>
        gateway.connectedResourcesCount > 0 ? (
          <GatewayConnectedCell gatewayId={gateway.id} count={gateway.connectedResourcesCount} />
        ) : null
    },
    {
      id: "version",
      header: "CLI 版本",
      width: 184,
      dropFirst: true,
      text: gatewayCliVersionText,
      render: (gateway) => <GatewayCliVersion gateway={gateway} />
    },
    {
      id: "health",
      header: "健康检查",
      width: 160,
      render: (gateway) => (
        <GatewayHealthCell
          gateway={gateway}
          checking={healthCheck.isChecking(gateway.id)}
          onCheck={() => healthCheck.run(gateway)}
        />
      )
    }
  ];

  return (
    <Stack gap={24}>
      <FilterBar
        label={isPools ? "网关池筛选器" : "网关筛选器"}
        editor="batched"
        fields={[]}
        value={[]}
        onChange={() => undefined}
        search={
          <Input
            icon="search"
            aria-label={isPools ? "搜索网关池" : "搜索网关"}
            placeholder={isPools ? "搜索池" : "搜索网关"}
            slashShortcut
            value={isPools ? poolSearch : list.search}
            onChange={(event) =>
              isPools ? setPoolSearch(event.target.value) : list.setSearch(event.target.value)
            }
          />
        }
        actions={
          <Tabs
            variant="segmented"
            label="网关视图"
            value={view}
            onChange={(value) => onViewChange(value as GatewayView)}
            tabs={[
              { value: "all-gateways", label: "所有网关", content: null },
              { value: "gateway-pools", label: "网关池", content: null }
            ]}
          />
        }
      />
      {isPools ? (
        <PoolsTable
          search={poolSearch}
          onOpenPool={setPoolId}
          onUpgrade={() => onDialogChange("upgrade")}
        />
      ) : (
        <DataTable
          label="网关"
          rows={list.pageRows}
          loading={isPending}
          columns={columns}
          getRowId={(gateway) => gateway.id}
          rowLabel={(gateway) => gateway.name}
          sort={list.sort}
          onSortChange={list.setSort}
          pagination={list.pagination}
          rowActions={{
            inline: [
              {
                label: "触发健康检查",
                icon: HeartPulseIcon,
                disabledReason: (gateway) =>
                  isGatewayRegistered(gateway) ? undefined : "This gateway is not registered yet",
                loading: (gateway) => healthCheck.isChecking(gateway.id),
                onSelect: healthCheck.run
              }
            ],
            renderMenu: (gateway) => (
              <>
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(gateway.id))
                      toast({ tone: "neutral", title: "网关 ID 已复制到剪贴板" });
                  }}
                >
                  <Icon name="copy" />
                  复制 ID
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabledReason={canEdit ? undefined : RESTRICTED}
                  onSelect={() => setRenaming(gateway)}
                >
                  <Icon name="pencil" />
                  重命名网关
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={canDelete ? undefined : RESTRICTED}
                  onSelect={() => setDeleting(gateway)}
                >
                  <Icon name="trash" />
                  删除网关
                </DropdownMenuItem>
              </>
            )
          }}
          empty={
            gateways.length ? (
              <NoResultsState onClear={() => list.setSearch("")} />
            ) : (
              <EmptyState size="sm" icon="server" title="暂无网关" />
            )
          }
        />
      )}
      <Enforcement onUpgrade={() => onDialogChange("upgrade")} />
      <NameDialog
        open={dialog === "gateway"}
        onOpenChange={(open) => !open && onDialogChange(undefined)}
        title="创建网关"
        description="创建网关，将 Infisical 流量安全代理至您的基础设施。"
        placeholder="prod-us-east"
        submitLabel="Create gateway"
        taken={gateways.map((gateway) => gateway.name)}
        onSubmit={async (name) => {
          const gateway = await createGateway.mutateAsync({
            name,
            authMethod: { method: "token" }
          });
          navigate({
            to: v4Path("/organizations/$orgId/networking/gateways/$gatewayId"),
            params: { orgId, gatewayId: gateway.id }
          });
        }}
      />
      <NameDialog
        open={dialog === "pool"}
        onOpenChange={(open) => !open && onDialogChange(undefined)}
        title="创建网关池"
        description="将网关分组以实现高可用性和自动故障转移。"
        placeholder="us-primary"
        submitLabel="Create pool"
        taken={pools.map((pool) => pool.name)}
        onSubmit={async (name) => {
          await createPool.mutateAsync({ name });
          toast({ tone: "ok", title: `已创建池“${name}”` });
        }}
      />
      <NameDialog
        open={Boolean(renaming)}
        onOpenChange={(open) => !open && setRenaming(undefined)}
        title="重命名网关"
        initialName={renaming?.name}
        placeholder="prod-us-east"
        submitLabel="Save changes"
        onSubmit={async (name) => {
          if (!renaming) return;
          await updateGateway.mutateAsync({ gatewayId: renaming.id, name });
          toast({ tone: "ok", title: "网关已重命名" });
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title={`删除 ${deleting?.name ?? "gateway"}？`}
        description="此操作将从您的组织中永久移除该网关，且无法撤销。"
        confirmText="删除"
        action="Delete gateway"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteGateway.mutateAsync(deleting.id);
          toast({ tone: "ok", title: "网关删除成功" });
        }}
      />
      <PoolSheet
        pool={pools.find((pool) => pool.id === poolId)}
        onOpenChange={(open) => !open && setPoolId(undefined)}
      />
    </Stack>
  );
};

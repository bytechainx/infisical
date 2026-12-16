import { useMemo, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { Skeleton } from "@infisical/cipher/ui/skeleton";

import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type { THsmConnector } from "@app/hooks/api/hsmConnectors/types";

import { formatDate } from "../../access/roles";
import { failed, saved, toast } from "../../access/toast";
import { ListToolbar } from "../../access/ui";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import type { HsmPlan } from "../../data/cert-manager-settings/contract-hsm";
import { orgHref, useGo } from "../../links";
import { EditHsmConnectorSheet } from "./hsm-connector-edit-sheet";
import { AddHsmConnectorSheet } from "./hsm-connector-wizard";
import { HSM_DOCS_URL } from "./hsm-shared";
import { RESTRICTED, useCertManagerSettingsScope, useSettingsPermission } from "./shared";

type Sort = { columnId: string; direction: "asc" | "desc" };

const docs = <DocumentationLink href={HSM_DOCS_URL} subject="HSM connectors" />;

export const DeleteHsmConnectorDialog = ({
  connector,
  onClose,
  onDeleted
}: {
  connector?: THsmConnector;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("certManagerSettings").useDeleteHsmConnector();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={Boolean(connector)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>删除 HSM 连接器</AlertDialogTitle>
          <AlertDialogDescription>
            {`删除 ${connector?.name ?? ""}？仍在使用此连接器的证书将阻止删除。您 HSM 上的密钥不会被更改。`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={async (event) => {
              event.preventDefault();
              if (!connector) return;
              setPending(true);
              const deleted = await remove.mutateAsync({ connectorId: connector.id }).then(
                () => true,
                () => false
              );
              setPending(false);
              if (!deleted) return;
              saved(`HSM connector ${connector.name} deleted`);
              onClose();
              onDeleted?.();
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const ConnectorsCard = ({ orgId, plan }: { orgId: string; plan: HsmPlan }) => {
  const adapter = useV4Adapter("certManagerSettings");
  const go = useGo();
  const { permission } = useSettingsPermission();
  const blocked = (action: ProjectPermissionHsmConnectorActions) =>
    permission.can(action, ProjectPermissionSub.HsmConnectors) ? undefined : RESTRICTED;
  const { data: connectors = [], isPending } = adapter.useHsmConnectors();
  const { data: gateways = [] } = adapter.useHsmAllGateways();
  const { data: pools = [] } = adapter.useHsmGatewayPools();
  const test = adapter.useTestHsmConnector();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>({ columnId: "name", direction: "asc" });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<THsmConnector>();
  const [deleting, setDeleting] = useState<THsmConnector>();
  const [testingId, setTestingId] = useState<string>();

  const reachedFrom = (connector: THsmConnector) => {
    if (connector.gatewayId)
      return (
        gateways.find((entry) => entry.id === connector.gatewayId)?.name ?? connector.gatewayId
      );
    if (connector.gatewayPoolId)
      return (
        pools.find((entry) => entry.id === connector.gatewayPoolId)?.name ?? connector.gatewayPoolId
      );
    return null;
  };

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const key = (connector: THsmConnector) =>
      sort.columnId === "created" ? connector.createdAt : connector.name;
    return connectors
      .filter(
        (connector) =>
          !needle ||
          connector.name.toLowerCase().includes(needle) ||
          connector.slotLabel.toLowerCase().includes(needle) ||
          (connector.description ?? "").toLowerCase().includes(needle)
      )
      .sort((a, b) => key(a).localeCompare(key(b)) * (sort.direction === "asc" ? 1 : -1));
  }, [connectors, search, sort]);

  const verify = async (connector: THsmConnector) => {
    setTestingId(connector.id);
    const result = await test
      .mutateAsync({ connectorId: connector.id })
      .catch((error: unknown) => {
        failed(`Couldn't verify ${connector.name}`, error);
        return undefined;
      })
      .finally(() => setTestingId(undefined));
    if (!result) return;
    if (result.ok) {
      toast({
        tone: "ok",
        title: `HSM 连接器 ${connector.name} 已验证`,
        description: "网关已连接至 HSM，且插槽处于在线状态。"
      });
      return;
    }
    const firstFailed = result.members.find((member) => !member.ok);
    toast({
      tone: "bad",
      title: `无法验证 ${connector.name}`,
      description:
        firstFailed && !firstFailed.ok
          ? `${firstFailed.errorCode}: ${firstFailed.errorMessage}`
          : "针对 HSM 的验证失败。"
    });
  };

  const columns: DataTableColumn<THsmConnector>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      sortable: true,
      grow: true,
      render: (connector) => (
        <RowLink link={go.link(orgHref(orgId, `/cert-manager/hsm-connectors/${connector.id}`))}>
          {connector.name}
        </RowLink>
      )
    },
    { id: "reached-from", header: "可达自", width: 220, render: reachedFrom },
    {
      id: "slot",
      header: "插槽",
      mono: true,
      width: 200,
      render: (connector) => connector.slotLabel
    },
    {
      id: "created",
      header: "已创建",
      sortable: true,
      width: 140,
      render: (connector) => formatDate(connector.createdAt)
    }
  ];

  const testBlocked = (connector: THsmConnector) =>
    blocked(ProjectPermissionHsmConnectorActions.Test) ??
    (testingId === connector.id ? "Verifying" : undefined);
  const deleteBlocked = blocked(ProjectPermissionHsmConnectorActions.Delete);

  const rowActions: DataTableRowActions<THsmConnector> = {
    inline: [
      {
        label: "编辑详情",
        icon: "pencil",
        disabledReason: () => blocked(ProjectPermissionHsmConnectorActions.Edit),
        onSelect: setEditing
      }
    ],
    renderMenu: (connector) => (
      <>
        <DropdownMenuItem
          onSelect={async () => {
            if (await copyText(connector.id)) saved("Connector ID copied");
          }}
        >
          <Icon name="copy" />
          复制连接器 ID
        </DropdownMenuItem>
        <DropdownMenuItem
          disabledReason={testBlocked(connector)}
          onSelect={() => verify(connector)}
        >
          <Icon name="check-c" />
          {testingId === connector.id ? "Verifying..." : "验证"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabledReason={deleteBlocked}
          onSelect={() => setDeleting(connector)}
        >
          <Icon name="trash" />
          删除连接器
        </DropdownMenuItem>
      </>
    )
  };

  return (
    <>
      <Card
        variant="framed"
        flush
        title="HSM 连接器"
        badges={docs}
        action={
          <Inline gap={8} align="center">
            <ListToolbar search={search} onSearch={setSearch} placeholder="搜索 HSM 连接器" />
            <Button
              variant="outline"
              icon="plus"
              disabledReason={blocked(ProjectPermissionHsmConnectorActions.Create)}
              onClick={() => setAdding(true)}
            >
              添加 HSM 连接器
            </Button>
          </Inline>
        }
      >
        <DataTable
          label="HSM 连接器"
          rows={visible}
          columns={columns}
          rowActions={rowActions}
          getRowId={(connector) => connector.id}
          rowLabel={(connector) => connector.name}
          loading={isPending}
          loadingRows={3}
          sort={sort}
          onSortChange={setSort}
          empty={
            search.trim() ? (
              <NoResultsState onClear={() => setSearch("")} />
            ) : (
              <EmptyState
                size="sm"
                icon="key"
                title="暂无 HSM 连接器"
                description="添加一个以在您的硬件安全模块上注册插槽。"
              />
            )
          }
        />
      </Card>
      <AddHsmConnectorSheet orgId={orgId} plan={plan} open={adding} onOpenChange={setAdding} />
      <EditHsmConnectorSheet
        connector={editing}
        plan={plan}
        onClose={() => setEditing(undefined)}
      />
      <DeleteHsmConnectorDialog connector={deleting} onClose={() => setDeleting(undefined)} />
    </>
  );
};

export const HsmConnectorsTab = () => {
  const { orgId } = useCertManagerSettingsScope();
  const go = useGo();
  const { data: plan, isPending } = useV4Adapter("certManagerSettings").useHsmPlan(orgId);
  if (isPending || !plan)
    return (
      <Card variant="framed" title="HSM 连接器" badges={docs}>
        <Skeleton height={120} />
      </Card>
    );
  if (!plan.hsm)
    return (
      <Card variant="framed" title="HSM 连接器" badges={docs}>
        <EmptyState
          size="sm"
          icon="lock"
          title="HSM 连接器仅限 Enterprise 套餐使用"
          description="升级以在每次加密操作中使用硬件安全模块中的密钥。"
          actions={<Button onClick={() => go(orgHref(orgId, "/billing"))}>升级套餐</Button>}
        />
      </Card>
    );
  return <ConnectorsCard orgId={orgId} plan={plan} />;
};

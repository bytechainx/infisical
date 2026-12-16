import { useState } from "react";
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
import { Badge, type BadgeTone, Count } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";
import { Meta } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { UnplugIcon } from "lucide-react";

import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { getSecretsManagementAccessLevel } from "@app/helpers/oauthAccessLevels";
import type { TMcpConnection } from "@app/hooks/api/mcpConnections/types";
import type { Organization } from "@app/hooks/api/organization/types";
import { timeAgo } from "@app/lib/fn/date";

import { useDebounced } from "../../access/org/use-debounced";
import { formatDateTime } from "../../access/roles";
import { failed, saved } from "../../access/toast";
import { AccessRestricted, ListToolbar, orgPermission, RESTRICTED } from "../../access/ui";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";

const PAGE_SIZES = [10, 20, 50, 100];

const ACCESS_LEVEL_TONE: Record<string, BadgeTone> = {
  neutral: "outline",
  info: "info",
  warning: "warn"
};

const memberName = ({ firstName, lastName, username, email }: TMcpConnection["user"]) =>
  [firstName, lastName].filter(Boolean).join(" ") || username || email || "Unknown member";

const RelativeTime = ({ date }: { date: string }) => (
  <Tooltip content={formatDateTime(date)}>
    <time dateTime={date} className="w-fit cursor-help">
      {timeAgo(new Date(date), new Date())}
    </time>
  </Tooltip>
);

const connectionColumns: DataTableColumn<TMcpConnection>[] = [
  {
    id: "member",
    header: "成员",
    primary: true,
    grow: true,
    minWidth: 200,
    text: (row) => memberName(row.user),
    render: (row) => memberName(row.user),
    badges: (row) =>
      !row.isOrgMember && (
        <Tooltip content="已从组织中移除。其客户端将无法运行工具，但若重新将其添回则可恢复使用。">
          <Badge tone="outline">非成员</Badge>
        </Tooltip>
      ),
    secondary: (row) =>
      row.user.email && row.user.email !== memberName(row.user) ? row.user.email : undefined
  },
  {
    id: "client",
    header: "客户端",
    minWidth: 180,
    maxWidth: 320,
    text: (row) => row.clientName,
    render: (row) => row.clientName,
    secondary: (row) => row.clientId && <Meta truncate>{row.clientId}</Meta>
  },
  {
    id: "access",
    header: "访问级别",
    width: 140,
    render: (row) => {
      const level = getSecretsManagementAccessLevel(row.scopes);
      return <Badge tone={ACCESS_LEVEL_TONE[level.badge.variant]}>{level.title}</Badge>;
    }
  },
  {
    id: "authorized",
    header: "已授权",
    width: 130,
    render: (row) => <RelativeTime date={row.createdAt} />
  },
  {
    id: "lastUsed",
    header: "上次使用",
    width: 130,
    render: (row) => <RelativeTime date={row.lastUsedAt} />
  }
];

const McpConnections = ({ organization }: { organization: Organization }) => {
  const adapter = useV4Adapter("orgSettings");
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("mcpConnectionsTable", 10);
  const { data, isPending, error, refetch } = adapter.useMcpConnections({
    orgId: organization.id,
    offset: (page - 1) * perPage,
    limit: perPage,
    search: debounced || undefined
  });
  const revoke = adapter.useRevokeMcpConnection();
  const [revoking, setRevoking] = useState<TMcpConnection>();
  const [confirming, setConfirming] = useState(false);

  const rows = data?.connections ?? [];
  const total = data?.totalCount ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  if (page > pageCount && !isPending) setPage(pageCount);
  const searching = Boolean(debounced);

  const revokeConnection = async (connection: TMcpConnection) => {
    try {
      await revoke.mutateAsync({ orgId: organization.id, connectionId: connection.id });
      saved(`Revoked ${connection.clientName} for ${memberName(connection.user)}`);
    } catch (revokeError) {
      failed("Failed to revoke MCP connection", revokeError);
    }
    setConfirming(false);
  };

  const renderBody = () => {
    if (error)
      return (
        <EmptyState
          icon="alert"
          ghost={false}
          title="无法加载连接"
          description="请检查您的网络并重试。"
          actions={
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              重试
            </Button>
          }
        />
      );
    if (!isPending && rows.length === 0)
      return (
        <EmptyState
          icon={searching ? "search" : "cable"}
          title={searching ? "没有匹配此搜索的连接" : "暂无 MCP 连接"}
          description={
            searching
              ? undefined
              : "成员授权 MCP 客户端后，连接将显示在此处。"
          }
        />
      );
    return (
      <DataTable
        label="MCP 连接"
        rows={rows}
        columns={connectionColumns}
        loading={isPending}
        stackBelow={640}
        getRowId={(row) => row.id}
        rowLabel={(row) => `${row.clientName}, ${memberName(row.user)}`}
        rowActions={{
          renderMenu: (row) => (
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => {
                setRevoking(row);
                setConfirming(true);
              }}
            >
              <UnplugIcon />
              撤销连接
            </DropdownMenuItem>
          )
        }}
        pagination={
          total > 0 ? (
            <Pagination
              variant="compact"
              page={page}
              pageCount={pageCount}
              total={total}
              pageSize={perPage}
              pageSizeOptions={PAGE_SIZES}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPerPage(size);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
    );
  };

  const revokingClient = revoking?.clientName;
  const revokingMember = revoking ? memberName(revoking.user) : "";
  return (
    <>
      <SettingsCard
        flush
        title="MCP 连接"
        badges={total > 0 || searching ? <Count tone="hue">{total}</Count> : undefined}
        description={
          organization.mcpEnabled
            ? undefined
            : "MCP 访问已关闭，因此这些客户端无法运行工具。重新开启后即可恢复使用。"
        }
        action={
          total > 0 || searching ? (
            <ListToolbar
              search={search}
              onSearch={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="按成员、邮箱或客户端搜索"
            />
          ) : undefined
        }
      >
        {renderBody()}
      </SettingsCard>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent tone="danger" icon={UnplugIcon} pending={revoke.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              撤销 {revokingClient} 用于 {revokingMember}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {revokingClient} 不再适用于 {revokingMember} 立即失效。只要 MCP 访问处于开启状态，他们仍可重新连接。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              loading={revoke.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (revoking) revokeConnection(revoking);
              }}
            >
              撤销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const McpCard = ({
  organization,
  canEdit
}: {
  organization: Organization;
  canEdit: boolean;
}) => {
  const updateOrg = useV4Adapter("org").useUpdateOrganization();
  const [confirmingOff, setConfirmingOff] = useState(false);
  const update = async (mcpEnabled: boolean) => {
    try {
      await updateOrg.mutateAsync({ orgId: organization.id, mcpEnabled });
      saved(`MCP access turned ${mcpEnabled ? "on" : "off"}`);
    } catch (error) {
      failed("Failed to update MCP access", error);
    }
  };
  return (
    <>
      <SettingsCard
        title="Infisical MCP"
        badges={
          <DocumentationLink
            href="https://infisical.com/docs/documentation/platform/mcp-server"
            subject="Infisical MCP"
          />
        }
      >
        <Switch
          layout="row"
          label="允许 MCP 客户端"
          description="成员可以连接 AI 工具，并在其自身权限范围内使用。"
          checked={organization.mcpEnabled}
          disabled={updateOrg.isPending}
          disabledReason={canEdit ? undefined : RESTRICTED}
          onCheckedChange={(checked) => (checked ? update(true) : setConfirmingOff(true))}
        />
        <AlertDialog open={confirmingOff} onOpenChange={setConfirmingOff}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>关闭 MCP 访问？</AlertDialogTitle>
              <AlertDialogDescription>
                成员的 MCP 客户端将立即停止工作，且任何人都无法连接新客户端。现有连接将被保留，并在您重新开启 MCP 访问时恢复工作。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                loading={updateOrg.isPending}
                onClick={async (event) => {
                  event.preventDefault();
                  await update(false);
                  setConfirmingOff(false);
                }}
              >
                关闭
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SettingsCard>
      {canEdit ? (
        <McpConnections organization={organization} />
      ) : (
        <SettingsCard flush title="MCP 连接">
          <AccessRestricted
            missing={[orgPermission(OrgPermissionActions.Edit, OrgPermissionSubjects.Settings)]}
          />
        </SettingsCard>
      )}
    </>
  );
};

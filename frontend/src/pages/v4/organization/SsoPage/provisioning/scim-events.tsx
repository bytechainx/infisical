import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@infisical/cipher/ui/hover-card";
import { Json, type JsonValue } from "@infisical/cipher/ui/json";

import { formatDateTime } from "@app/helpers/datetime";
import { ScimEvent, type ScimEventData } from "@app/hooks/api/scim/types";

import { useOrgId } from "../../../access/permissions";
import { useV4Adapter } from "../../../data/adapters";

import styles from "./provisioning.module.css";

const getEntityDetails = (event: ScimEventData) => {
  if (event.eventType.includes("user")) {
    if (event.eventType === ScimEvent.LIST_USERS)
      return `Number of users: ${event.event?.numberOfUsers}`;
    return event.event?.email ?? event.event?.detail;
  }
  if (event.eventType.includes("group")) {
    if (event.eventType === ScimEvent.LIST_GROUPS)
      return `Number of groups: ${event.event?.numberOfGroups}`;
    return event.event?.groupName ?? event.event?.detail;
  }
  return "";
};

const columns: DataTableColumn<ScimEventData>[] = [
  {
    id: "timestamp",
    header: "时间戳",
    width: 220,
    render: (row) => formatDateTime({ timestamp: row.createdAt })
  },
  {
    id: "event",
    header: "事件",
    width: 180,
    mono: true,
    text: (row) => row.eventType,
    render: (row) => row.eventType
  },
  {
    id: "entity",
    header: "实体",
    primary: true,
    grow: true,
    text: (row) => String(getEntityDetails(row) ?? ""),
    render: (row) => getEntityDetails(row)
  },
  {
    id: "actions",
    header: "操作",
    actions: true,
    render: (row) => (
      <HoverCard openDelay={150}>
        <HoverCardTrigger asChild>
          <Button variant="ghost" size="icon-row" icon="info" iconOnly>
            {`显示 ${row.eventType} 的原始事件`}
          </Button>
        </HoverCardTrigger>
        <HoverCardContent align="end" className={styles.rawEvent}>
          <Json
            label={`原始 ${row.eventType} 事件`}
            value={JSON.parse(JSON.stringify(row)) as JsonValue}
            maxHeight={384}
            wrap
          />
        </HoverCardContent>
      </HoverCard>
    )
  }
];

export const ScimEvents = () => {
  const orgId = useOrgId();
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const scimEnabled = Boolean(organization?.scimEnabled);
  const {
    data: scimEvents,
    isPending,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage
  } = useV4Adapter("sso").useScimEvents({ since: "30d", disabled: !scimEnabled });

  if (!scimEnabled) return null;

  const rows = scimEvents?.pages.flat() ?? [];

  return (
    <Card variant="framed" title="SCIM 事件" footerPlacement="frame">
      <DataTable
        label="SCIM 事件"
        persistentStatus={
          rows.length > 0
            ? `${rows.length.toLocaleString("en-US")}${hasNextPage ? "+" : ""} events in the last 30 days`
            : "Last 30 days"
        }
        loadMore={
          hasNextPage ? { loading: isFetchingNextPage, onClick: () => fetchNextPage() } : undefined
        }
        rows={rows}
        columns={columns}
        loading={isPending}
        loadingRows={5}
        getRowId={(row) => row.id}
        rowLabel={(row) => `${row.eventType} at ${row.createdAt}`}
        empty={
          <EmptyState
            size="sm"
            media="bare"
            icon="history"
            title="暂无 SCIM 事件"
            description="从您的 SCIM 服务器预配的 SCIM 事件将显示在此处。"
          />
        }
      />
    </Card>
  );
};

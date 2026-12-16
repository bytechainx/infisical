import { useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { StatCard } from "@infisical/cipher/ui/stat-card";
import { StatusText } from "@infisical/cipher/ui/text";

import { useV4Adapter } from "../../data/adapters";
import { fromNow, overviewLink } from "./insights.utils";

const STALE_PAGE_SIZE = 10;

type Row = {
  id: string;
  name: string;
  environment: string;
  secretPath: string;
  status: { tone: "bad" | "warn" | "info"; label: string } | { tone: "muted"; label: string };
  filterBy: "rotation" | "secret";
};

const ViewTable = ({
  label,
  rows,
  orgId,
  projectId,
  statusHeader,
  emptyTitle,
  pagination
}: {
  label: string;
  rows: Row[];
  orgId: string;
  projectId: string;
  statusHeader: string;
  emptyTitle: string;
  pagination?: React.ReactNode;
}) => {
  const columns: DataTableColumn<Row>[] = [
    {
      id: "name",
      header: "名称",
      grow: true,
      mono: rows[0]?.filterBy === "secret",
      text: (row) => row.name,
      render: (row) => (
        <RowLink
          link={overviewLink(orgId, projectId, {
            search: row.name,
            environments: [row.environment],
            filterBy: row.filterBy
          })}
        >
          {row.name}
        </RowLink>
      )
    },
    {
      id: "environment",
      header: "环境",
      width: 96,
      text: (row) => row.environment,
      render: (row) => row.environment
    },
    {
      id: "path",
      header: "路径",
      width: 128,
      mono: true,
      text: (row) => row.secretPath,
      render: (row) => row.secretPath
    },
    {
      id: "status",
      header: statusHeader,
      width: 168,
      text: (row) => row.status.label,
      render: (row) =>
        row.status.tone === "muted" ? (
          <span>{row.status.label}</span>
        ) : (
          <Badge tone={row.status.tone}>{row.status.label}</Badge>
        )
    }
  ];
  return (
    <DataTable
      label={label}
      rows={rows}
      columns={columns}
      height={320}
      getRowId={(row) => row.id}
      rowLabel={(row) => row.name}
      empty={<EmptyState size="sm" icon="check-c" title={emptyTitle} />}
      pagination={pagination}
    />
  );
};

const SummaryCard = ({
  label,
  value,
  icon,
  tone,
  note,
  alert,
  children
}: {
  label: string;
  value: number;
  icon: "sync" | "bell" | "clock";
  tone?: "warn" | "bad";
  note: string;
  alert?: string;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <StatCard
      label={label}
      value={value.toLocaleString()}
      icon={icon}
      tone={tone}
      note={
        <Stack gap={12} align="start">
          <Inline gap={8} align="center">
            <span>{note}</span>
            {alert && <StatusText tone="bad">{alert}</StatusText>}
          </Inline>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                查看
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" style={{ width: "min(720px, calc(100vw - 32px))" }}>
              {children}
            </PopoverContent>
          </Popover>
        </Stack>
      }
    />
  );
};

export const InsightsSummaryCards = ({
  orgId,
  projectId
}: {
  orgId: string;
  projectId: string;
}) => {
  const [stalePage, setStalePage] = useState(1);
  const { data, isPending } = useV4Adapter("secretInsights").useSummary({
    projectId,
    staleSecretsOffset: (stalePage - 1) * STALE_PAGE_SIZE,
    staleSecretsLimit: STALE_PAGE_SIZE
  });

  if (isPending || !data)
    return (
      <Grid gap={16}>
        <StatCard label="即将进行的轮换" value="" loading />
        <StatCard label="即将到来的提醒" value="" loading />
        <StatCard label="陈旧密钥" value="" loading />
      </Grid>
    );

  const { upcomingRotations, failedRotations, upcomingReminders, overdueReminders, staleSecrets } =
    data;
  const totalStale = data.totalStaleCount ?? staleSecrets.length;

  const rotationRows: Row[] = [
    ...failedRotations.map((item, index) => ({
      id: `failed-${index}`,
      name: item.name,
      environment: item.environment,
      secretPath: item.secretPath,
      status: {
        tone: "bad" as const,
        label: item.nextRotationAt ? `重试 ${fromNow(item.nextRotationAt)} 次` : "失败"
      },
      filterBy: "rotation" as const
    })),
    ...upcomingRotations.map((item, index) => ({
      id: `upcoming-${index}`,
      name: item.name,
      environment: item.environment,
      secretPath: item.secretPath,
      status: {
        tone: "info" as const,
        label: item.nextRotationAt ? fromNow(item.nextRotationAt) : "已计划"
      },
      filterBy: "rotation" as const
    }))
  ];

  const reminderRows: Row[] = [
    ...overdueReminders.map((item, index) => ({
      item,
      id: `overdue-${index}`,
      tone: "bad" as const
    })),
    ...upcomingReminders.map((item, index) => ({
      item,
      id: `upcoming-${index}`,
      tone: "warn" as const
    }))
  ].map(({ item, id, tone }) => ({
    id,
    name: item.secretKey,
    environment: item.environment,
    secretPath: item.secretPath,
    status: { tone, label: fromNow(item.nextReminderDate) },
    filterBy: "secret"
  }));

  const staleRows: Row[] = staleSecrets.map((item) => ({
    id: `${item.key}-${item.environment}-${item.secretPath}`,
    name: item.key,
    environment: item.environment,
    secretPath: item.secretPath,
    status: { tone: "muted", label: fromNow(item.updatedAt) },
    filterBy: "secret"
  }));

  return (
    <Grid gap={16}>
      <SummaryCard
        label="即将进行的轮换"
        value={upcomingRotations.length}
        icon="sync"
        tone={failedRotations.length ? "bad" : undefined}
        note="Next 7 days"
        alert={
          failedRotations.length ? `${failedRotations.length.toLocaleString()} failed` : undefined
        }
      >
        <ViewTable
          label="密钥轮换"
          rows={rotationRows}
          orgId={orgId}
          projectId={projectId}
          statusHeader="Status"
          emptyTitle="未来 7 天内无到期轮换"
        />
      </SummaryCard>
      <SummaryCard
        label="即将到来的提醒"
        value={upcomingReminders.length}
        icon="bell"
        tone={overdueReminders.length ? "bad" : undefined}
        note="Next 7 days"
        alert={
          overdueReminders.length
            ? `${overdueReminders.length.toLocaleString()} overdue`
            : undefined
        }
      >
        <ViewTable
          label="提醒"
          rows={reminderRows}
          orgId={orgId}
          projectId={projectId}
          statusHeader="Due"
          emptyTitle="未来 7 天内无到期提醒"
        />
      </SummaryCard>
      <SummaryCard
        label="陈旧密钥"
        value={totalStale}
        icon="clock"
        tone={totalStale ? "warn" : undefined}
        note="Unchanged for 90 days"
      >
        <ViewTable
          label="陈旧密钥"
          rows={staleRows}
          orgId={orgId}
          projectId={projectId}
          statusHeader="Last Modified"
          emptyTitle="暂无陈旧密钥"
          pagination={
            totalStale > STALE_PAGE_SIZE ? (
              <Pagination
                label="陈旧密钥页面"
                variant="compact"
                page={stalePage}
                onPageChange={setStalePage}
                total={totalStale}
                pageSize={STALE_PAGE_SIZE}
              />
            ) : undefined
          }
        />
      </SummaryCard>
    </Grid>
  );
};

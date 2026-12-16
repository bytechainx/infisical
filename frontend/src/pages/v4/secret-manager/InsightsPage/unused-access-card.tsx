import { useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { Progress } from "@infisical/cipher/ui/progress";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import type { TUnusedAccessActor } from "@app/hooks/api/secretInsights/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { formatDate } from "../../access/roles";
import { errorMessage } from "../../access/toast";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { updatesIn } from "./insights.utils";
import { UnusedAccessSheet } from "./unused-access-sheet";
import {
  ACTOR_TYPE,
  accessPathLabels,
  unusedSharePercent,
  unusedShareTone
} from "./unused-access.utils";

const PAGE_SIZES = [10, 20, 50];
const VISIBLE_PATHS = 2;

const unreadMeter = (row: TUnusedAccessActor) => {
  const percent = unusedSharePercent(row.unusedSecretCount, row.accessibleSecretCount);
  const tone = unusedShareTone(percent);
  return (
    <Progress
      value={percent}
      tone={tone === "ok" ? "ink" : tone}
      aria-label={`${row.name} 个密钥未读取`}
    />
  );
};

export const UnusedAccessCard = ({
  orgId,
  projectId,
  environmentName
}: {
  orgId: string;
  projectId: string;
  environmentName: (slug: string) => string;
}) => {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 500);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize("insightsUnusedAccessTable", 10);
  const [selected, setSelected] = useState<TUnusedAccessActor | null>(null);
  const { data, isPending, error } = useV4Adapter("secretInsights").useUnusedAccess({
    projectId,
    offset: (page - 1) * perPage,
    limit: perPage,
    search: debouncedSearch || undefined
  });
  const totalCount = data?.totalCount ?? 0;

  const isJudging = !data || new Date(data.unusedAccessFrom) <= new Date();
  const refresh = updatesIn(data?.remainingTtl);

  const columns: DataTableColumn<TUnusedAccessActor>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      wrap: true,
      minWidth: 180,
      text: (row) => row.name,
      render: (row) => <RowButton onClick={() => setSelected(row)}>{row.name}</RowButton>
    },
    {
      id: "type",
      header: "类型",
      width: 168,
      text: (row) => ACTOR_TYPE[row.actorType].label,
      render: (row) => (
        <Inline gap={8} align="center" wrap={false}>
          <Icon name={ACTOR_TYPE[row.actorType].icon} />
          <span>{ACTOR_TYPE[row.actorType].label}</span>
        </Inline>
      )
    },
    {
      id: "unread",
      header: "未读取密钥",
      width: 240,
      text: (row) => `${row.unusedSecretCount} of ${row.accessibleSecretCount}`,
      render: (row) => {
        const percent = unusedSharePercent(row.unusedSecretCount, row.accessibleSecretCount);
        const tone = unusedShareTone(percent);
        return (
          <Inline gap={12} justify="between" wrap={false}>
            <span>
              {row.unusedSecretCount} 共 {row.accessibleSecretCount}{" "}
              {row.accessibleSecretCount === 1 ? "条未读密钥" : "条未读密钥"}
            </span>
            <StatusText tone={tone} size="sm">
              {percent}%
            </StatusText>
          </Inline>
        );
      },
      secondary: unreadMeter
    },
    {
      id: "environments",
      header: "环境",
      width: 220,
      wrap: true,
      text: (row) => row.environments.map(environmentName).join(", "),
      render: (row) => (
        <Inline gap={4}>
          {row.environments.map((environment) => (
            <Badge key={environment} tone="soft">
              {environmentName(environment)}
            </Badge>
          ))}
        </Inline>
      )
    },
    {
      id: "paths",
      header: "访问路径",
      width: 280,
      wrap: true,
      text: (row) =>
        accessPathLabels(row.accessPaths, environmentName)
          .map(({ label }) => label)
          .join(", "),
      render: (row) => {
        const paths = accessPathLabels(row.accessPaths, environmentName);
        const hidden = paths.slice(VISIBLE_PATHS);
        return (
          <Inline gap={4}>
            {paths.slice(0, VISIBLE_PATHS).map((path) => (
              <Badge key={path.key} tone="soft">
                {path.label}
              </Badge>
            ))}
            {hidden.length > 0 && (
              <Tooltip content={hidden.map(({ label }) => label).join(", ")}>
                <Badge tone="soft">+{hidden.length}</Badge>
              </Tooltip>
            )}
          </Inline>
        );
      }
    }
  ];

  let empty;
  if (error)
    empty = (
      <EmptyState
        size="sm"
        icon="alert-c"
        title="无法加载过度特权访问"
        description={errorMessage(error) ?? "请稍后再试。"}
      />
    );
  else if (debouncedSearch)
    empty = (
      <NoResultsState
        onClear={() => {
          setSearch("");
          setPage(1);
        }}
      />
    );
  // Nothing is judged until reads have been tracked for 30 days, so an empty list then doesn't mean
  // every secret was read.
  else if (!isJudging && data)
    empty = (
      <EmptyState
        size="sm"
        icon="clock"
        title="读取历史记录尚不充足"
        description={`在密钥读取追踪满 30 天后，结果将于 ${formatDate(data.unusedAccessFrom)} 显示。`}
      />
    );
  else
    empty = (
      <EmptyState
        size="sm"
        icon="check-c"
        title="未发现过度授权的访问权限"
        description="过去 30 天内，没有任何身份遗留其可访问的未读密钥。"
      />
    );

  return (
    <Card
      variant="framed"
      title="过度特权访问"
      badges={refresh && isJudging ? <Badge tone="soft">{refresh}</Badge> : undefined}
      hint="Users and machine identities with access to secrets they haven't read in the last 30 days."
      flush
      action={
        <Input
          icon="search"
          aria-label="搜索权限过高的身份"
          placeholder="按名称搜索..."
          width="md"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      }
    >
      <DataTable
        label="过度特权访问"
        rows={data?.actors ?? []}
        columns={columns}
        loading={isPending}
        loadingRows={5}
        getRowId={(row) => `${row.actorType}-${row.actorId}`}
        rowLabel={(row) => row.name}
        empty={empty}
        pagination={
          totalCount > PAGE_SIZES[0] ? (
            <Pagination
              label="权限过大的访问页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={totalCount}
              pageSize={perPage}
              pageSizeOptions={PAGE_SIZES}
              onPageSizeChange={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      <UnusedAccessSheet
        orgId={orgId}
        projectId={projectId}
        actor={selected}
        environmentName={environmentName}
        onClose={() => setSelected(null)}
      />
    </Card>
  );
};

import { type FormEvent, type MouseEvent, useMemo, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Inline, InlineGrow, Stack } from "@infisical/cipher/ui/layout";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { SmallText } from "@infisical/cipher/ui/text";

import type { TSecretValueMatch } from "@app/hooks/api/secretInsights/types";

import { failed } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { ValueTrackingPrompt } from "./value-tracking-prompt";

// Mirrors SECRET_VALUE_SEARCH_LIMIT on the server, which truncates without saying so.
const SEARCH_RESULT_LIMIT = 1000;
const overview = v4Path("/organizations/$orgId/projects/secret-management/$projectId/overview");

type Match = TSecretValueMatch & { id: string };

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

const Results = ({
  orgId,
  matches,
  onNavigate
}: {
  orgId: string;
  matches: Match[];
  onNavigate: () => void;
}) => {
  const { data: memberProjects } = useV4Adapter("projects").useUserProjects();
  const memberProjectIds = useMemo(
    () => (memberProjects ? new Set(memberProjects.map((project) => project.id)) : undefined),
    [memberProjects]
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const columns: DataTableColumn<Match>[] = [
    {
      id: "key",
      header: "密钥",
      primary: true,
      mono: true,
      grow: true,
      minWidth: 200,
      maxWidth: 360,
      text: (match) => match.key,
      render: (match) => match.key
    },
    {
      id: "project",
      header: "项目",
      grow: true,
      minWidth: 140,
      text: (match) => match.projectName,
      render: (match) => match.projectName
    },
    {
      id: "environment",
      header: "环境",
      width: 150,
      text: (match) => match.environment.name,
      render: (match) => <Badge tone="soft">{match.environment.name}</Badge>
    },
    {
      id: "path",
      header: "路径",
      grow: true,
      minWidth: 140,
      maxWidth: 280,
      text: (match) => match.secretPath,
      render: (match) => match.secretPath
    },
    {
      id: "open",
      header: "开启",
      hideHeader: true,
      width: 104,
      align: "end",
      stack: "meta",
      render: (match) => {
        if (!memberProjectIds) return null;
        if (!memberProjectIds.has(match.projectId)) return <SmallText muted>无访问权限</SmallText>;
        return (
          <RowLink
            link={{
              to: overview,
              params: { orgId, projectId: match.projectId },
              search: {
                secretPath: match.secretPath,
                environments: [match.environment.slug],
                search: match.key
              }
            }}
            aria-label={`在 ${match.projectName} 中打开 ${match.key}，${match.environment.name}`}
            onClick={(event) => {
              if (isPlainClick(event)) onNavigate();
            }}
          />
        );
      }
    }
  ];

  const isCapped = matches.length >= SEARCH_RESULT_LIMIT;
  return (
    <Stack gap={8}>
      <SmallText muted>
        {isCapped
          ? `当前显示前 ${SEARCH_RESULT_LIMIT} 个匹配项`
          : `${matches.length} ${matches.length === 1 ? "secret holds" : "secrets hold"} 此值`}
      </SmallText>
      <DataTable
        ghost={false}
        stackBelow={560}
        label="包含此值的密钥"
        rows={matches.slice((page - 1) * pageSize, page * pageSize)}
        columns={columns}
        getRowId={(match) => match.id}
        rowLabel={(match) => match.key}
        pagination={
          matches.length > 20 ? (
            <Pagination
              label="结果页面"
              variant="compact"
              page={page}
              total={matches.length}
              pageSize={pageSize}
              pageSizeOptions={[20, 50, 100]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
    </Stack>
  );
};

const SearchContent = ({
  orgId,
  onClose,
  onRetry
}: {
  orgId: string;
  onClose: () => void;
  onRetry: () => void;
}) => {
  const insights = useV4Adapter("secretInsights");
  const {
    data: status,
    isPending: isStatusPending,
    error: statusError
  } = insights.useOrgValueTrackingStatus(orgId);
  const search = insights.useSearchByValue();
  const [value, setValue] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [searchCount, setSearchCount] = useState(0);

  if (isStatusPending) return <Skeleton height={200} />;
  if (statusError && !status)
    return (
      <EmptyState
        size="sm"
        icon="alert"
        title="无法检查是否已开启值搜索"
        actions={
          <Button variant="outline" onClick={onRetry}>
            重试
          </Button>
        }
      />
    );
  if (status?.status !== "completed")
    return (
      <ValueTrackingPrompt
        orgId={orgId}
        status={status}
        feature="secret value search"
        title="值搜索已关闭"
      />
    );

  // Each search is an audited event, so it runs on submit rather than on every keystroke.
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value || search.isPending) return;
    try {
      const { secrets } = await search.mutateAsync({ secretValue: value });
      setSearchCount((count) => count + 1);
      setMatches(
        secrets.map((match, index) => ({
          ...match,
          id: `${match.projectId}-${match.environment.slug}-${match.secretPath}-${match.key}-${index}`
        }))
      );
    } catch (cause) {
      setMatches(null);
      failed("Couldn't search by value", cause);
    }
  };

  const renderResults = () => {
    if (!matches) return null;
    if (matches.length === 0)
      return (
        <EmptyState
          size="sm"
          icon="search"
          title="没有密钥包含此值"
          description="不会搜索个人覆盖值。"
        />
      );
    return <Results key={searchCount} orgId={orgId} matches={matches} onNavigate={onClose} />;
  };

  return (
    <Stack gap={16}>
      <form onSubmit={submit}>
        <Inline gap={8} align="start" wrap={false}>
          <InlineGrow>
            <SecretInput
              aria-label="密钥值"
              placeholder="粘贴完整密钥值"
              value={value}
              onChange={setValue}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
          </InlineGrow>
          <Button
            variant="primary"
            type="submit"
            disabledReason={value ? undefined : "Enter a value to search for first"}
            loading={search.isPending}
          >
            搜索
          </Button>
        </Inline>
      </form>
      {renderResults()}
    </Stack>
  );
};

export const ValueSearchSheet = ({
  orgId,
  open,
  onOpenChange
}: {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const [attempt, setAttempt] = useState(0);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="xl">
        <SheetHeader>
          <SheetTitle>按值搜索</SheetTitle>
          <SheetDescription>
            查找持有此精确值的每个密钥，包括您非成员的项目中的密钥。
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {open && (
            <SearchContent
              key={attempt}
              orgId={orgId}
              onClose={() => onOpenChange(false)}
              onRetry={() => setAttempt((count) => count + 1)}
            />
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
};

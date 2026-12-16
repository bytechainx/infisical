import { useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { ChevronRightIcon, InfoIcon, SearchIcon } from "lucide-react";

import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  OverflowBadgeList,
  Pagination,
  Skeleton,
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
import { cn } from "@app/components/v3/utils";
import { useProject } from "@app/context";
import { usePagination, useResetPageHelper } from "@app/hooks";
import { TUnusedAccessActor, useGetUnusedAccess } from "@app/hooks/api/secretInsights";

import { UnusedAccessActorSheet } from "./UnusedAccessActorSheet";
import {
  accessPathBadges,
  ACTOR_TYPE_CONFIG,
  formatRemainingTtl,
  unusedSharePercent,
  unusedShareTone
} from "./unusedAccessHelpers";

export const UnusedAccessCard = () => {
  const { currentProject, projectId } = useProject();
  const { page, setPage, perPage, setPerPage, offset, limit, search, setSearch, debouncedSearch } =
    usePagination("", { initPerPage: 10 });
  const [selected, setSelected] = useState<TUnusedAccessActor | null>(null);

  const { data, isPending, error } = useGetUnusedAccess(
    { projectId, offset, limit, search: debouncedSearch || undefined },
    { enabled: !!projectId }
  );
  const totalCount = data?.totalCount ?? 0;
  useResetPageHelper({ totalCount, offset, setPage });

  const updatesIn =
    data?.remainingTtl != null && data.remainingTtl >= 0
      ? formatRemainingTtl(data.remainingTtl)
      : null;
  const environmentNames = new Map(currentProject.environments.map((env) => [env.slug, env.name]));
  // Nothing is judged until the project has 30 days of reads.
  const isJudging = !data || new Date(data.unusedAccessFrom) <= new Date();

  const renderBody = () => {
    if (isPending) return <Skeleton className="h-[200px] w-full" />;

    if (!data) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>无法加载过度特权访问</EmptyTitle>
            <EmptyDescription>
              {(axios.isAxiosError(error) &&
                (error.response?.data as { message?: string })?.message) ||
                "请稍后再试。"}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    if (totalCount === 0) {
      // Recent access and new secrets are not judged yet, so this cannot claim everything was read.
      let title = "No overprivileged access found";
      let description = "No identity has left a secret it can access unread in the last 30 days.";
      if (debouncedSearch) {
        title = "No matching identity";
        description = "No overprivileged user or machine identity matches your search.";
      } else if (!isJudging) {
        title = "Not enough read history yet";
        description = `Results will show on ${format(new Date(data.unusedAccessFrom), "PP")}, once secret reads have been tracked for 30 days.`;
      }
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>{title}</EmptyTitle>
            <EmptyDescription>{description}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>类型</TableHead>
              <TableHead className="whitespace-nowrap">
                <span className="inline-flex items-center gap-1">
                  未读取密钥
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-64">
                      在每个身份可读取的密钥中，过去 30 天内未读取的数量。
                    </TooltipContent>
                  </Tooltip>
                </span>
              </TableHead>
              <TableHead>环境</TableHead>
              <TableHead className="whitespace-nowrap">访问路径</TableHead>
              <TableHead variant="action" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.actors.map((row) => {
              const { icon: TypeIcon, label } = ACTOR_TYPE_CONFIG[row.actorType];
              const percent = unusedSharePercent(row.unusedSecretCount, row.accessibleSecretCount);
              const tone = unusedShareTone(percent);
              return (
                <TableRow
                  key={`${row.actorType}-${row.actorId}`}
                  className="group/row cursor-pointer"
                  onClick={() => setSelected(row)}
                >
                  <TableCell isTruncatable className="max-w-56 font-medium">
                    <span className="truncate">{row.name}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      <TypeIcon className="size-4 shrink-0 text-accent" />
                      {label}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex min-w-44 flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                        <span>
                          {row.unusedSecretCount}{" "}
                          <span className="text-muted">
                            共 {row.accessibleSecretCount}{" "}
                            {row.accessibleSecretCount === 1 ? "条未读密钥" : "条未读密钥"}
                          </span>
                        </span>
                        <span className={cn("tabular-nums", tone.text)}>{percent}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                        <div
                          className={cn("h-full rounded-full", tone.bar)}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {row.environments.map((environment) => (
                        <Badge key={environment} variant="neutral">
                          {environmentNames.get(environment) ?? environment}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-64">
                    <OverflowBadgeList
                      items={accessPathBadges(
                        row.accessPaths,
                        (slug) => environmentNames.get(slug) ?? slug
                      )}
                      getKey={(item) => item.key}
                      getLabel={(item) => item.label}
                      getVariant={() => "neutral"}
                    />
                  </TableCell>
                  <TableCell variant="action">
                    <ChevronRightIcon className="size-4 text-muted" />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <Pagination
          count={totalCount}
          page={page}
          perPage={perPage}
          onChangePage={setPage}
          onChangePerPage={setPerPage}
        />
      </>
    );
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            过度特权访问
            {updatesIn && (
              <Badge variant="neutral" className="ml-2">
                更新于 {updatesIn}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            过去 30 天内未读取过其有权访问密钥的用户和机器身份。选择一个以查看这些密钥。
          </CardDescription>
          <CardAction>
            <InputGroup className="w-64">
              <InputGroupAddon align="inline-start">
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                id="unused-access-search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="按名称搜索..."
              />
            </InputGroup>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{renderBody()}</CardContent>
      </Card>
      <UnusedAccessActorSheet actor={selected} onClose={() => setSelected(null)} />
    </>
  );
};

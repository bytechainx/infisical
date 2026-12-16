import { useState } from "react";
import { ListChecksIcon, SearchIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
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
  PageHeader,
  Tabs,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import {
  InfraRunKind,
  InfraRunStatus,
  isInfraRunActive,
  TInfraRun,
  useInfraProject
} from "@app/hooks/api/infraManager";
import { ProjectType } from "@app/hooks/api/projects/types";

import { InfraLoadError } from "../components/InfraLoadError";
import { RunsTable } from "../components/RunsTable";
import { StartRunButton } from "../components/StartRunButton";

enum RunFilter {
  All = "all",
  NeedsAttention = "needs-attention",
  Speculative = "speculative",
  Applied = "applied"
}

const FILTERS: Record<RunFilter, { label: string; matches: (run: TInfraRun) => boolean }> = {
  [RunFilter.All]: { label: "全部", matches: () => true },
  [RunFilter.NeedsAttention]: {
    label: "需要注意",
    matches: (run) =>
      isInfraRunActive(run) ||
      [InfraRunStatus.NeedsConfirmation, InfraRunStatus.Errored].includes(run.status)
  },
  [RunFilter.Speculative]: {
    label: "推测性",
    matches: (run) => run.kind === InfraRunKind.Speculative
  },
  [RunFilter.Applied]: {
    label: "已应用",
    matches: (run) => run.status === InfraRunStatus.Applied
  }
};

export const InfraRunsPage = () => {
  const { projectId } = useProject();
  const { runs, loadError, hasMoreRuns, isLoadingMoreRuns, loadMoreRuns } =
    useInfraProject(projectId);
  const [filter, setFilter] = useState(RunFilter.All);
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const displayed = runs.filter(
    (run) =>
      FILTERS[filter].matches(run) &&
      (!term ||
        [run.message, run.branch, run.commitSha, run.createdBy].some((value) =>
          value.toLowerCase().includes(term)
        ))
  );

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
      <PageTitle title="运行" />
      <PageHeader
        scope={ProjectType.InfraManager}
        icon={ListChecksIcon}
        title="运行"
        description="此项目的所有 plan 和 apply 操作，包括来自 Pull Request 的推测性计划。"
      />
      <InfraLoadError message={loadError} />
      <Card>
        <CardHeader>
          <CardTitle>运行</CardTitle>
          <CardDescription>
            每次运行会先规划您的更改，并在确认后应用。推测性计划绝不会更改基础设施。
          </CardDescription>
          <CardAction>
            <StartRunButton />
          </CardAction>
        </CardHeader>
        {runs.length > 0 && (
          <CardContent className="flex flex-wrap items-center gap-3">
            <Tabs value={filter} onValueChange={(value) => setFilter(value as RunFilter)}>
              <TabsList>
                {Object.values(RunFilter).map((value) => (
                  <TabsTrigger key={value} value={value}>
                    {FILTERS[value].label}
                    <span className="text-xs text-muted">
                      {runs.filter(FILTERS[value].matches).length}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <InputGroup className="min-w-64 flex-1">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="按消息、分支、提交或用户搜索运行记录..."
              />
            </InputGroup>
          </CardContent>
        )}
        {displayed.length === 0 ? (
          <CardContent>
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>
                  {runs.length ? "没有符合您筛选条件的运行记录" : "暂无运行记录"}
                </EmptyTitle>
                <EmptyDescription>
                  {runs.length
                    ? "请尝试其他筛选条件或搜索词。"
                    : "启动一次运行，或在设置中连接代码仓库以在每次推送时运行。"}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        ) : (
          <RunsTable runs={displayed} />
        )}
        {hasMoreRuns && (
          <CardContent>
            <Button variant="outline" isPending={isLoadingMoreRuns} onClick={loadMoreRuns}>
              加载更早的运行记录
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  );
};

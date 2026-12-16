import { useState } from "react";
import { FilterBar } from "@infisical/cipher/patterns/filter-bar";
import { Button } from "@infisical/cipher/ui/button";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  getInfraStartRunSetupBlocker,
  InfraRunKind,
  InfraRunStatus,
  isInfraRunActive,
  type TInfraRun
} from "@app/hooks/api/infraManager";

import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { InfraLoadError } from "../resources/load-error";
import { RunsTable } from "../resources/runs-table";
import { StartRunDialog } from "../resources/start-run-dialog";

const route = v4Path("/organizations/$orgId/projects/infra-management/$projectId/runs/");

const VIEWS: { value: string; label: string; match: (run: TInfraRun) => boolean }[] = [
  { value: "all", label: "全部", match: () => true },
  {
    value: "attention",
    label: "需要注意",
    match: (run) =>
      run.status === InfraRunStatus.NeedsConfirmation ||
      run.status === InfraRunStatus.Errored ||
      isInfraRunActive(run)
  },
  { value: "applied", label: "已应用", match: (run) => run.status === InfraRunStatus.Applied },
  {
    value: "speculative",
    label: "推测性",
    match: (run) => run.kind === InfraRunKind.Speculative
  }
];

export const InfraRunsPage = () => {
  const { orgId, projectId } = useParams({ from: route });
  const { runs, settings, isPending, loadError, hasMoreRuns, isLoadingMoreRuns, loadMoreRuns } =
    useV4Adapter("infraManager").useInfraProject(projectId);
  const startRunBlocker = isPending ? null : getInfraStartRunSetupBlocker(settings);
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const [starting, setStarting] = useState(false);
  const term = search.trim().toLowerCase();
  const active = VIEWS.find((entry) => entry.value === view) ?? VIEWS[0];
  const visible = runs.filter(
    (run) =>
      active.match(run) &&
      (!term ||
        [run.message, run.branch, run.commitSha, run.createdBy].some((value) =>
          value.toLowerCase().includes(term)
        ))
  );

  let empty = (
    <EmptyState
      icon="list-checks"
      title="暂无运行记录"
      description="一次运行会规划您的配置，并在确认后应用该配置。"
      actions={
        <Button
          variant="accent"
          icon="plus"
          disabledReason={startRunBlocker ?? undefined}
          onClick={() => setStarting(true)}
        >
          开始运行
        </Button>
      }
    />
  );
  if (term) empty = <NoResultsState onClear={() => setSearch("")} />;
  else if (runs.length > 0)
    empty = (
      <EmptyState
        icon="list-checks"
        title="此视图中暂无运行记录"
        actions={
          <Button variant="outline" onClick={() => setView("all")}>
            显示所有运行
          </Button>
        }
      />
    );

  return (
    <TooltipProvider>
      <PageTitle title="运行" />
      <Stack gap={24}>
        <PageHeader
          title="运行"
          description="此项目的计划与应用操作，包括来自 Pull Request 的推测性计划。"
          actions={
            <Button
              variant="accent"
              icon="plus"
              disabledReason={startRunBlocker ?? undefined}
              onClick={() => setStarting(true)}
            >
              开始运行
            </Button>
          }
          tabs={
            <Tabs
              label="运行视图"
              value={view}
              onChange={setView}
              tabs={VIEWS.map((entry) => ({
                value: entry.value,
                label: entry.label,
                count: entry.value === "all" ? undefined : runs.filter(entry.match).length
              }))}
            />
          }
        />
        <InfraLoadError message={loadError} />
        <FilterBar
          label="运行筛选器"
          searchValue={search}
          search={
            <Input
              icon="search"
              aria-label="搜索运行记录"
              placeholder="按消息、分支、提交或作者搜索..."
              slashShortcut
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        />
        <RunsTable orgId={orgId} projectId={projectId} runs={visible} empty={empty} />
        {hasMoreRuns && (
          <Button variant="outline" loading={isLoadingMoreRuns} onClick={loadMoreRuns}>
            加载更早的运行记录
          </Button>
        )}
      </Stack>
      {starting && (
        <StartRunDialog orgId={orgId} projectId={projectId} onOpenChange={setStarting} />
      )}
    </TooltipProvider>
  );
};

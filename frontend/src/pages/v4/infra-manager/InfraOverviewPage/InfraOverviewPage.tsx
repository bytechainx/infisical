import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { StatCard, StatGroup } from "@infisical/cipher/ui/stat-card";
import { EmptyValue } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Link, useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  formatInfraRelativeTime,
  getInfraEngineLabel,
  getInfraSetupSteps,
  getInfraStartRunSetupBlocker,
  INFRA_TRIGGER_MODE_DISPLAY,
  InfraRunStatus,
  InfraStateBackendType
} from "@app/hooks/api/infraManager";

import { ProviderLabel } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import { useGo, v4Path } from "../../links";
import { InfraLoadError } from "../resources/load-error";
import { RunsTable } from "../resources/runs-table";
import { SetupChecklist } from "../resources/setup-checklist";
import { infraHref } from "../resources/shared";
import { StartRunDialog } from "../resources/start-run-dialog";

const route = v4Path("/organizations/$orgId/projects/infra-management/$projectId/overview");

export const InfraOverviewPage = () => {
  const { orgId, projectId } = useParams({ from: route });
  const infraProject = useV4Adapter("infraManager").useInfraProject(projectId);
  const go = useGo();
  const [starting, setStarting] = useState(false);
  const { runs, resources, variables, settings } = infraProject;
  const applied = runs.filter((run) => run.status === InfraRunStatus.Applied);
  const lastApplied = applied[0];
  const awaiting = runs.filter((run) => run.status === InfraRunStatus.NeedsConfirmation);
  const { vcs, stateBackend } = settings;
  // A run holds the lock while it works, and the run itself is already on this page.
  const manualLock = settings.lock?.heldBy === "run" ? null : settings.lock;
  const setupSteps = getInfraSetupSteps(infraProject);
  const startRunBlocker = infraProject.isPending ? null : getInfraStartRunSetupBlocker(settings);
  const hasChecklistStartRun = Boolean(setupSteps) && runs.length === 0;
  // A project with nothing run yet has only zeros to show.
  const isUnused = Boolean(setupSteps) && runs.length === 0 && resources.length === 0;

  return (
    <TooltipProvider>
      <PageTitle title="概览" />
      <Stack gap={24}>
        <PageHeader
          title="概览"
          description="此项目基础设施的当前状态及其最近运行记录。"
          actions={
            hasChecklistStartRun ? undefined : (
              <Button
                variant={awaiting.length ? "outline" : "accent"}
                icon="plus"
                disabledReason={startRunBlocker ?? undefined}
                onClick={() => setStarting(true)}
              >
                开始运行
              </Button>
            )
          }
        />
        <InfraLoadError message={infraProject.loadError} />
        {manualLock && (
          <Alert tone="info" title={`状态已被 ${manualLock.lockedBy} 锁定`}>
            {manualLock.reason || "在解锁之前，会阻止更改状态的运行。"}
          </Alert>
        )}
        {setupSteps && (
          <SetupChecklist
            orgId={orgId}
            projectId={projectId}
            steps={setupSteps}
            startRunBlocker={startRunBlocker}
            onStartRun={() => setStarting(true)}
          />
        )}
        {awaiting.length > 0 && (
          <Card
            title="等待确认"
            description="请审阅该计划，然后确认应用或放弃。"
            flush
            action={
              <Button variant="accent" size="sm" asChild>
                <Link {...go.link(infraHref(orgId, projectId, `/runs/${awaiting[0].id}`))}>
                  查看方案
                </Link>
              </Button>
            }
          >
            <RunsTable orgId={orgId} projectId={projectId} runs={awaiting} />
          </Card>
        )}
        {!isUnused && (
          <StatGroup>
            <StatCard
              label="资源"
              value={infraProject.resourceCount ?? resources.length}
              icon="layers"
              link={go.link(infraHref(orgId, projectId, "/state"))}
            />
            <StatCard
              label="上次应用"
              value={lastApplied ? formatInfraRelativeTime(lastApplied.createdAt) : <EmptyValue />}
              note={lastApplied?.message}
              icon="history"
              link={
                lastApplied
                  ? go.link(infraHref(orgId, projectId, `/runs/${lastApplied.id}`))
                  : undefined
              }
            />
            <StatCard
              label="运行"
              value={runs.length}
              note={`${applied.length} applied`}
              icon="list-checks"
              link={go.link(infraHref(orgId, projectId, "/runs"))}
            />
            <StatCard
              label="变量"
              value={variables.length}
              note={`${variables.filter((variable) => variable.sensitive).length} sensitive`}
              icon="braces"
              link={go.link(infraHref(orgId, projectId, "/variables"))}
            />
          </StatGroup>
        )}
        <Grid columns={2} gap={24}>
          <Card
            title="版本控制"
            action={
              <Button variant="outline" size="sm" asChild>
                <Link
                  {...go.link(
                    infraHref(orgId, projectId, "/settings?selectedTab=tab-version-control")
                  )}
                >
                  配置
                </Link>
              </Button>
            }
          >
            {vcs ? (
              <DataList
                variant="props"
                density="compact"
                items={[
                  [
                    "Provider",
                    <ProviderLabel
                      key="provider"
                      kind="app-connection"
                      value={AppConnection.GitHubIac}
                      size="sm"
                    />
                  ],
                  ["Repository", vcs.repository],
                  ["Branch", vcs.branch],
                  ["Runs on", INFRA_TRIGGER_MODE_DISPLAY[vcs.triggerMode].label],
                  ["Speculative plans", vcs.speculativePlansEnabled ? "On pull requests" : "Off"]
                ]}
              />
            ) : (
              <EmptyState
                size="sm"
                icon="git"
                title="未连接任何仓库"
                description="连接代码仓库，以便在 Pull Request 时生成计划并在合并时应用。"
              />
            )}
          </Card>
          <Card
            title="执行"
            action={
              <Button variant="outline" size="sm" asChild>
                <Link
                  {...go.link(infraHref(orgId, projectId, "/settings?selectedTab=tab-execution"))}
                >
                  配置
                </Link>
              </Button>
            }
          >
            <DataList
              variant="props"
              density="compact"
              items={[
                ["Engine", getInfraEngineLabel(settings)],
                ["Executor gateway", settings.executor?.name ?? <EmptyValue key="none" />],
                ["Working directory", settings.workingDirectory || "/"],
                ["Apply", settings.autoApply ? "Automatic" : "Manual confirmation"],
                [
                  "State storage",
                  stateBackend.type === InfraStateBackendType.Managed
                    ? "Infisical"
                    : `s3://${stateBackend.bucket}`
                ]
              ]}
            />
          </Card>
        </Grid>
        {!isUnused && (
          <Card
            title="最近运行"
            flush
            action={
              <Button variant="outline" size="sm" asChild>
                <Link {...go.link(infraHref(orgId, projectId, "/runs"))}>查看全部</Link>
              </Button>
            }
          >
            <RunsTable
              orgId={orgId}
              projectId={projectId}
              runs={runs.slice(0, 5)}
              empty={
                <EmptyState
                  size="sm"
                  icon="list-checks"
                  title="暂无运行记录"
                  description="启动一次运行以规划此项目的基础设施。"
                />
              }
            />
          </Card>
        )}
      </Stack>
      {starting && (
        <StartRunDialog orgId={orgId} projectId={projectId} onOpenChange={setStarting} />
      )}
    </TooltipProvider>
  );
};

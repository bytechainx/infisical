import { Link } from "@tanstack/react-router";
import { LayoutDashboardIcon, LockIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  PageHeader,
  ProviderIcon
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  formatInfraRelativeTime,
  getInfraEngineLabel,
  getInfraSetupSteps,
  INFRA_TRIGGER_MODE_DISPLAY,
  INFRA_VCS_PROVIDER_LABELS,
  InfraRunStatus,
  InfraStateBackendType,
  useInfraProject
} from "@app/hooks/api/infraManager";
import { ProjectType } from "@app/hooks/api/projects/types";

import { InfraLoadError } from "../components/InfraLoadError";
import { InfraSetupChecklist } from "../components/InfraSetupChecklist";
import { RunsTable } from "../components/RunsTable";
import { StartRunButton } from "../components/StartRunButton";

const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <Card>
    <CardContent className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-2xl font-medium">{value}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </CardContent>
  </Card>
);

export const InfraOverviewPage = () => {
  const { projectId, currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const infraProject = useInfraProject(projectId);
  const { runs, resources, settings, variables, loadError } = infraProject;
  // A run holds the lock while it works, and the run itself is already on this page.
  const manualLock = settings.lock?.heldBy === "run" ? null : settings.lock;
  const setupSteps = getInfraSetupSteps(infraProject);
  // A project with nothing run yet has only zeros to show.
  const isUnused = Boolean(setupSteps) && runs.length === 0 && resources.length === 0;
  const hasChecklistStartRun = Boolean(setupSteps) && runs.length === 0;
  const params = { orgId: currentOrg.id, projectId };
  const pending = runs.filter((run) => run.status === InfraRunStatus.NeedsConfirmation);
  const applied = runs.filter((run) => run.status === InfraRunStatus.Applied);
  const lastApplied = applied[0];
  const { vcs, stateBackend, executor } = settings;

  return (
    <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col gap-5">
      <PageTitle title="概览" />
      <PageHeader
        scope={ProjectType.InfraManager}
        icon={LayoutDashboardIcon}
        title={currentProject.name}
        description={
          currentProject.description || "此基础设施的运行记录、状态与配置。"
        }
      >
        {!hasChecklistStartRun && (
          <StartRunButton variant={pending.length ? "outline" : "project"} />
        )}
      </PageHeader>
      <InfraLoadError message={loadError} />

      {manualLock && (
        <Alert variant="warning">
          <LockIcon />
          <AlertTitle>状态锁定者： {manualLock.lockedBy}</AlertTitle>
          <AlertDescription>
            <p>
              {manualLock.reason || "未提供原因。"} 解锁后才能开始运行。
            </p>
            <AlertAction>
              <Button variant="outline" size="sm" asChild>
                <Link
                  to="/organizations/$orgId/projects/infra-management/$projectId/state"
                  params={params}
                >
                  查看状态
                </Link>
              </Button>
            </AlertAction>
          </AlertDescription>
        </Alert>
      )}
      {setupSteps && <InfraSetupChecklist steps={setupSteps} />}
      {pending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>等待确认</CardTitle>
            <CardDescription>
              请审阅该计划，然后确认应用或放弃。
            </CardDescription>
            <CardAction>
              <Button variant="project" asChild>
                <Link
                  to="/organizations/$orgId/projects/infra-management/$projectId/runs/$runId"
                  params={{ ...params, runId: pending[0].id }}
                >
                  查看方案
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <RunsTable runs={pending} />
        </Card>
      )}

      {!isUnused && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="资源"
            value={infraProject.resourceCount ?? resources.length}
            hint={`${new Set(resources.map((resource) => resource.module)).size} modules`}
          />
          <Stat
            label="上次应用"
            value={lastApplied ? formatInfraRelativeTime(lastApplied.createdAt) : "-"}
            hint={lastApplied ? lastApplied.message : "Nothing applied yet"}
          />
          <Stat label="运行" value={runs.length} hint={`${applied.length} applied`} />
          <Stat
            label="变量"
            value={variables.length}
            hint={`${variables.filter((variable) => variable.sensitive).length} sensitive`}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>配置</CardTitle>
          <CardDescription>此项目的运行方式与位置。</CardDescription>
          <CardAction>
            <Button variant="outline" asChild>
              <Link
                to="/organizations/$orgId/projects/infra-management/$projectId/settings"
                params={params}
              >
                编辑设置
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DetailGroup className="grid grid-cols-2 gap-x-8 gap-y-4 lg:grid-cols-4">
            <Detail>
              <DetailLabel>仓库</DetailLabel>
              <DetailValue>
                {vcs ? (
                  <span className="flex items-center gap-1.5">
                    <ProviderIcon
                      alt=""
                      icon={APP_CONNECTION_MAP[AppConnection.GitHubIac].image}
                      className="w-4 shrink-0"
                    />
                    {`${INFRA_VCS_PROVIDER_LABELS[vcs.provider]} · ${vcs.repository}`}
                  </span>
                ) : (
                  "未连接"
                )}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>分支</DetailLabel>
              <DetailValue>{vcs?.branch ?? "-"}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>运行触发器</DetailLabel>
              <DetailValue>
                {vcs ? INFRA_TRIGGER_MODE_DISPLAY[vcs.triggerMode].label : "仅手动"}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>应用</DetailLabel>
              <DetailValue>
                <Badge variant={settings.autoApply ? "success" : "neutral"}>
                  {settings.autoApply ? "自动" : "手动确认"}
                </Badge>
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>引擎</DetailLabel>
              <DetailValue>{getInfraEngineLabel(settings)}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>运行于</DetailLabel>
              <DetailValue>{executor?.name ?? "未选择网关"}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>工作目录</DetailLabel>
              <DetailValue>{settings.workingDirectory || "仓库根目录"}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>状态存储</DetailLabel>
              <DetailValue>
                {stateBackend.type === InfraStateBackendType.S3
                  ? `S3 · ${stateBackend.bucket}`
                  : "Infisical"}
              </DetailValue>
            </Detail>
          </DetailGroup>
        </CardContent>
      </Card>

      {!isUnused && (
        <Card>
          <CardHeader>
            <CardTitle>最近运行</CardTitle>
            <CardAction>
              <Button variant="outline" asChild>
                <Link
                  to="/organizations/$orgId/projects/infra-management/$projectId/runs"
                  params={params}
                >
                  查看全部
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          {runs.length ? (
            <RunsTable runs={runs.slice(0, 5)} />
          ) : (
            <CardContent>
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>暂无运行记录</EmptyTitle>
                  <EmptyDescription>
                    启动一次运行以规划此项目的基础设施。
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
};

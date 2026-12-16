import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Alert } from "@infisical/cipher/ui/alert";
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
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { DetailLayout, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Link as TextLink } from "@infisical/cipher/ui/link";
import { DataList } from "@infisical/cipher/ui/list";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Meta } from "@infisical/cipher/ui/text";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Link, useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  formatInfraDuration,
  countRunChanges,
  getInfraPlanOmissionNotice,
  formatInfraRelativeTime,
  INFRA_CHANGE_ACTION_DISPLAY,
  INFRA_RUN_KIND_LABELS,
  INFRA_RUN_TRIGGER_LABELS,
  InfraRunKind,
  InfraRunStatus,
  getInfraRunSections,
  isInfraRunActive,
  TInfraRunSectionId,
  isInfraRunRetryable,
  isInfraRunWithoutChanges,
  type TInfraResourceChange,
  type TInfraRun
} from "@app/hooks/api/infraManager";

import { useV4Adapter } from "../../data/adapters";
import { useGo, v4Path } from "../../links";
import { InfraLoadError } from "../resources/load-error";
import { RunLog } from "../resources/run-log";
import {
  attempt,
  BADGE_TONE,
  ChangeSummary,
  infraHref,
  RunKindBadge,
  RunStatusBadge
} from "../resources/shared";

const route = v4Path("/organizations/$orgId/projects/infra-management/$projectId/runs/$runId");

const attributeLine = ({
  key,
  before,
  after,
  sensitive
}: TInfraResourceChange["attributes"][number]) => {
  const show = (value: string | null) => (sensitive ? "(sensitive value)" : (value ?? "null"));
  if (before === null) return `+ ${key} = ${show(after)}`;
  if (after === null) return `- ${key} = ${show(before)}`;
  return `~ ${key} = ${show(before)} -> ${show(after)}`;
};

const PlanChangeList = ({ run }: { run: TInfraRun }) => {
  if (run.resourceChanges.length === 0)
    return (
      <EmptyState
        size="sm"
        icon="check-c"
        title={isInfraRunActive(run) ? "规划中" : "无更改"}
        description={
          isInfraRunActive(run)
            ? "计划完成后，资源变更将显示在此处。"
            : "您的基础设施与配置一致。"
        }
      />
    );
  return (
    <Accordion type="multiple" defaultValue={run.resourceChanges.map((change) => change.address)}>
      {run.resourceChanges.map((change) => {
        const display = INFRA_CHANGE_ACTION_DISPLAY[change.action];
        return (
          <AccordionItem key={change.address} value={change.address}>
            <AccordionTrigger>
              <Inline gap={8}>
                <Badge tone={BADGE_TONE[display.tone]}>{display.label}</Badge>
                <Meta mono>{change.address}</Meta>
              </Inline>
            </AccordionTrigger>
            <AccordionContent>
              <CodeBlock
                label={change.provider}
                code={change.attributes.map(attributeLine).join("\n")}
              />
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
};

const PlanChanges = ({ run }: { run: TInfraRun }) => {
  if (run.planPending) return <Skeleton height={160} />;
  const notice = getInfraPlanOmissionNotice(run);
  if (!notice) return <PlanChangeList run={run} />;
  return (
    <Stack gap={12}>
      <Alert tone="warn" title="未显示所有更改">
        {notice}
      </Alert>
      <PlanChangeList run={run} />
    </Stack>
  );
};

export const InfraRunDetailPage = () => {
  const { orgId, projectId, runId } = useParams({ from: route });
  const { useInfraProject, actions } = useV4Adapter("infraManager");
  const { runs, isPending, loadError } = useInfraProject(projectId, runId);
  const go = useGo();
  const run = runs.find((entry) => entry.id === runId);
  // A section the reader opened or closed stays that way; the rest follow the run.
  const [toggled, setToggled] = useState<Partial<Record<TInfraRunSectionId, boolean>>>({});
  const [confirming, setConfirming] = useState(false);
  const runsHref = infraHref(orgId, projectId, "/runs");

  if (!run && isPending)
    return (
      <>
        <PageTitle title="运行" />
        <Skeleton height={320} />
      </>
    );

  if (!run && loadError)
    return (
      <>
        <PageTitle title="运行" />
        <InfraLoadError message={loadError} />
      </>
    );

  if (!run)
    return (
      <>
        <PageTitle title="运行" />
        <EmptyState
          icon="list-checks"
          title="未找到运行记录"
          description="它可能属于另一个项目。"
          actions={
            <Button variant="outline" asChild>
              <Link {...go.link(runsHref)}>返回运行记录</Link>
            </Button>
          }
        />
      </>
    );

  const isDestroy = run.kind === InfraRunKind.Destroy;
  const needsConfirmation = run.status === InfraRunStatus.NeedsConfirmation;
  const confirm = () => {
    attempt(actions.confirmRun(projectId, run.id), "Apply started", "Couldn't confirm the run");
  };

  const links = run.links ?? {};
  const external = (href: string | undefined, label: string) =>
    href ? (
      <TextLink key={label} href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </TextLink>
    ) : (
      label
    );
  const title = run.pullRequestNumber ? `${run.message} (#${run.pullRequestNumber})` : run.message;

  const sections = getInfraRunSections(run);
  const open = sections
    .filter((section) => toggled[section.id] ?? section.isOpen)
    .map((section) => section.id);
  const onOpenChange = (next: string[]) =>
    setToggled((current) => {
      const updated = { ...current };
      sections.forEach(({ id }) => {
        if (next.includes(id) !== open.includes(id)) updated[id] = next.includes(id);
      });
      return updated;
    });
  // A log still being written, or one that ended in an error, is read from its last lines.
  const opensLogAtEnd = isInfraRunActive(run) || run.status === InfraRunStatus.Errored;
  return (
    <TooltipProvider>
      <PageTitle title={title} />
      <Stack gap={24}>
        <PageHeader
          title={title}
          breadcrumb={[{ label: "运行", link: go.link(runsHref) }]}
          badges={
            <>
              <RunStatusBadge run={run} />
              <RunKindBadge run={run} />
            </>
          }
          actions={
            <>
              {needsConfirmation && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      attempt(
                        actions.discardRun(projectId, run.id),
                        "Plan discarded",
                        "Couldn't discard the plan"
                      );
                    }}
                  >
                    放弃
                  </Button>
                  <Button
                    variant={isDestroy ? "destructive" : "accent"}
                    icon="check"
                    disabledReason={run.planPending ? "The plan is still loading" : undefined}
                    onClick={() => (isDestroy ? setConfirming(true) : confirm())}
                  >
                    {isDestroy ? "确认并销毁" : "确认并应用"}
                  </Button>
                </>
              )}
              {isInfraRunRetryable(run) && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    let retryId = "";
                    const isStarted = await attempt(
                      actions.retryRun(projectId, run.id).then((retry) => {
                        retryId = retry.id;
                      }),
                      "Run started",
                      "Couldn't retry the run"
                    );
                    if (isStarted) go(infraHref(orgId, projectId, `/runs/${retryId}`));
                  }}
                >
                  重试运行
                </Button>
              )}
              {isInfraRunActive(run) && (
                <Button
                  variant="outline"
                  icon="x"
                  onClick={() => {
                    attempt(
                      actions.cancelRun(projectId, run.id),
                      "Run canceled",
                      "Couldn't cancel the run"
                    );
                  }}
                >
                  取消运行
                </Button>
              )}
            </>
          }
        />
        <InfraLoadError message={loadError} />
        {run.errorMessage && (
          <Alert
            tone={run.status === InfraRunStatus.Canceled ? "info" : "bad"}
            title={run.status === InfraRunStatus.Canceled ? "运行已取消" : "运行失败"}
          >
            {run.errorMessage}
          </Alert>
        )}
        {isInfraRunWithoutChanges(run) && (
          <Alert tone="ok" title="无更改">
            计划执行完成。您的基础设施已与配置一致。
          </Alert>
        )}
        {needsConfirmation && (
          <Alert tone="warn" title="此方案需要确认">
            请审核下方的更改，然后确认应用这些更改或放弃该计划。
          </Alert>
        )}
        <DetailLayout
          asideLabel="Details"
          aside={
            <Card variant="framed" title="详情">
              <DataList
                variant="props"
                density="compact"
                items={[
                  ["Changes", <ChangeSummary key="changes" run={run} />],
                  ["Type", INFRA_RUN_KIND_LABELS[run.kind]],
                  ["Trigger", INFRA_RUN_TRIGGER_LABELS[run.trigger]],
                  ["Started by", run.createdBy],
                  ["Started", formatInfraRelativeTime(run.createdAt)],
                  ["Duration", formatInfraDuration(run.durationSeconds)],
                  ["Branch", external(links.branch, run.branch)],
                  ["Commit", external(links.commit, run.commitSha)],
                  ...(run.pullRequestNumber
                    ? ([
                        ["Pull request", external(links.pullRequest, `#${run.pullRequestNumber}`)]
                      ] as const)
                    : []),
                  ["Engine", run.engineLabel],
                  ["Executor gateway", run.executorName]
                ]}
              />
            </Card>
          }
        >
          <Accordion type="multiple" value={open} onValueChange={onOpenChange}>
            {sections.map((section) => (
              <AccordionItem key={section.id} value={section.id}>
                <AccordionTrigger>
                  <Inline gap={8}>
                    <Meta>{section.title}</Meta>
                    <Badge tone={BADGE_TONE[section.tone]} dot={section.isRunning}>
                      {section.status}
                    </Badge>
                    {section.id === "changes" && <ChangeSummary run={run} />}
                  </Inline>
                </AccordionTrigger>
                <AccordionContent>
                  {section.id === "plan" && (
                    <RunLog label="计划日志" log={run.planLog} startAtEnd={opensLogAtEnd} />
                  )}
                  {section.id === "changes" && <PlanChanges run={run} />}
                  {section.id === "apply" && (
                    <RunLog label="应用日志" log={run.applyLog ?? ""} startAtEnd={opensLogAtEnd} />
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </DetailLayout>
      </Stack>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent tone="danger" confirmText="销毁">
          <AlertDialogHeader>
            <AlertDialogTitle>确定要销毁此计划中的所有资源吗？</AlertDialogTitle>
            <AlertDialogDescription>
              {`此操作将从您的云账户中移除 ${countRunChanges(run).destroy} 个资源。此操作无法撤销。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirm}>
              销毁资源
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
};

import { Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { InfraSetupStep, TInfraSetupStep } from "@app/hooks/api/infraManager";

import { StartRunButton } from "./StartRunButton";

const SETTINGS_TAB = {
  [InfraSetupStep.Repository]: "version-control",
  [InfraSetupStep.Executor]: "execution"
} as const;

export const InfraSetupChecklist = ({ steps }: { steps: TInfraSetupStep[] }) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const nextStep = steps.find((step) => !step.isComplete)?.step;

  return (
    <Card>
      <CardHeader>
        <CardTitle>开始使用</CardTitle>
        <CardDescription>
          {steps.filter((step) => step.isComplete).length} 共 {steps.length} 步已完成。完成所有步骤以规划并应用此项目的基础设施。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col divide-y divide-border">
          {steps.map(({ step, title, description, isComplete }, index) => (
            <li key={step} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                aria-hidden
                className={twMerge(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs [&_svg]:size-3.5",
                  isComplete && "border-success bg-success/10 text-success",
                  !isComplete && step === nextStep && "border-project bg-project/15",
                  !isComplete && step !== nextStep && "border-border text-muted"
                )}
              >
                {isComplete ? <CheckIcon strokeWidth={3} /> : index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={twMerge("text-sm font-medium", isComplete && "text-muted")}>
                  <span className="sr-only">{isComplete ? "已完成：" : "待办："}</span>
                  {title}
                </span>
                <span className="text-xs text-muted">{description}</span>
              </div>
              {!isComplete && step === InfraSetupStep.FirstRun && (
                <StartRunButton variant={step === nextStep ? "project" : "outline"} />
              )}
              {!isComplete && step !== InfraSetupStep.FirstRun && (
                <Button variant={step === nextStep ? "project" : "outline"} asChild>
                  <Link
                    to="/organizations/$orgId/projects/infra-management/$projectId/settings"
                    params={{ orgId: currentOrg.id, projectId }}
                    search={{ selectedTab: SETTINGS_TAB[step] }}
                  >
                    {step === InfraSetupStep.Repository ? "连接仓库" : "选择网关"}
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
};

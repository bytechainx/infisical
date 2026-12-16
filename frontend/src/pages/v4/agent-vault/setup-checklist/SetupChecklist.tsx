import { Button } from "@infisical/cipher/ui/button";
import { Icon } from "@infisical/cipher/ui/icon";
import { Progress } from "@infisical/cipher/ui/progress";
import type { SidebarProps } from "@infisical/cipher/ui/sidebar";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { Gauge } from "lucide-react";

import type { TAgentVaultAccess } from "@app/hooks/api/agentVault/types";

import { useV4Adapter } from "../../data/adapters";
import type { ShellLocation } from "../../shell/location";
import { formatFreeUsageSummary } from "../free-usage/free-usage-format";
import { FreeUsageMeter } from "../free-usage/free-usage-meter";
import {
  AgentVaultSetupStep,
  type TAgentVaultSetupProgress,
  useAgentVaultSetupProgress,
  useOpenAgentVaultSetupStep
} from "./setup-progress";

const TITLE = "Get started";

type Step = {
  step: AgentVaultSetupStep;
  title: string;
  description: string;
  isComplete: boolean;
  isBlocked?: boolean;
};

const proxyStepDescription = ({
  hasProxy,
  hasMcpGateway,
  hasConnectedProxyOrMcpGateway
}: Pick<
  TAgentVaultSetupProgress,
  "hasProxy" | "hasMcpGateway" | "hasConnectedProxyOrMcpGateway"
>) => {
  if (!hasConnectedProxyOrMcpGateway && hasProxy)
    return "Waiting for your proxy to connect. Start it with its proxy token where agent traffic leaves your network.";
  if (!hasConnectedProxyOrMcpGateway && hasMcpGateway)
    return "Waiting for your MCP gateway to connect. Start it with its MCP gateway token.";
  return "Use a proxy for agents, or an MCP gateway for apps like Claude and ChatGPT.";
};

const setupSteps = ({
  hasProxy,
  hasMcpGateway,
  hasConnectedProxyOrMcpGateway,
  newestBundle,
  hasService,
  hasSession
}: TAgentVaultSetupProgress): Step[] => [
  {
    step: AgentVaultSetupStep.Proxy,
    title: "配置代理或 MCP 网关",
    description: proxyStepDescription({ hasProxy, hasMcpGateway, hasConnectedProxyOrMcpGateway }),
    isComplete: hasConnectedProxyOrMcpGateway
  },
  {
    step: AgentVaultSetupStep.AccessBundle,
    title: "创建访问包",
    description: "服务包用于将代理可访问的服务进行分组。",
    isComplete: Boolean(newestBundle)
  },
  {
    step: AgentVaultSetupStep.Service,
    title: "添加服务",
    description: "命名代理可调用的 API 及要附加的凭据。",
    isComplete: hasService,
    isBlocked: !newestBundle
  },
  {
    step: AgentVaultSetupStep.Session,
    title: "创建会话",
    description: "获取 Agent 运行所需的令牌。",
    isComplete: hasSession,
    isBlocked: !newestBundle
  }
];

const SetupChecklist = ({
  orgId,
  projectId,
  progress,
  steps
}: {
  orgId: string;
  projectId: string;
  progress: TAgentVaultSetupProgress;
  steps: Step[];
}) => {
  const openStep = useOpenAgentVaultSetupStep(orgId, projectId, progress);
  const { completedCount } = progress;

  return (
    <section
      aria-label={TITLE}
      className="flex flex-col gap-3 border border-[color:var(--cipher-line-soft)] bg-[color:var(--cipher-surface)] p-3"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Progress
            value={completedCount}
            max={steps.length}
            label={TITLE}
            valueLabel={`${completedCount} of ${steps.length}`}
          />
        </div>
        <Tooltip content="隐藏设置步骤" side="right">
          <Button
            variant="ghost"
            size="icon-xs"
            icon="x"
            iconOnly
            aria-label="隐藏设置步骤"
            onClick={progress.dismiss}
          />
        </Tooltip>
      </div>
      <ol className="m-0 -mx-1.5 flex list-none flex-col p-0">
        {steps.map((step) => {
          const isNext = step.step === progress.nextStep;
          let markerClass = "border-[color:var(--cipher-line)]";
          if (step.isComplete)
            markerClass =
              "border-[color:var(--cipher-ink)] bg-[color:var(--cipher-ink)] text-[color:var(--cipher-surface)]";
          else if (isNext) markerClass = "border-[color:var(--cipher-ink)]";
          return (
            <li key={step.step}>
              <button
                type="button"
                disabled={step.isComplete || step.isBlocked}
                onClick={() => openStep(step.step)}
                className="flex w-full min-w-0 items-start gap-2 px-1.5 py-1.5 text-left text-xs hover:bg-[color:var(--cipher-hover)] focus-visible:outline-2 focus-visible:outline-[color:var(--cipher-ink)] disabled:hover:bg-transparent"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex size-3 flex-none items-center justify-center border ${markerClass}`}
                >
                  {step.isComplete && <Icon name="check" size={10} />}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={`[overflow-wrap:anywhere] ${isNext ? "font-medium text-foreground" : "text-muted-foreground"}`}
                  >
                    <span className="sr-only">{step.isComplete ? "已完成：" : "待办："}</span>
                    {step.title}
                  </span>
                  {isNext && <span className="text-muted-foreground">{step.description}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

const usageIndicator = (access?: TAgentVaultAccess): SidebarProps["footerIndicator"] => {
  if (access?.state === "limit-reached") return "bad";
  return access?.warn ? "warn" : undefined;
};

export const useAgentVaultSetupSidebar = (
  orgId: string,
  at: ShellLocation
): Pick<
  SidebarProps,
  "footer" | "footerIcon" | "footerLabel" | "footerIndicator" | "footerItems"
> => {
  const projectId = at.level === "agent-vault" ? at.projectId : undefined;
  const progress = useAgentVaultSetupProgress(orgId, projectId ?? "");
  const { data: access } = useV4Adapter("agentVaultSettings").useAccess(orgId, Boolean(projectId));
  if (!projectId) return {};

  const freeUsage = access?.freeUsage;
  const restore: Pick<SidebarProps, "footerItems"> = progress.canRestore
    ? {
        footerItems: [
          {
            id: "agent-vault-setup-steps",
            label: "设置步骤",
            icon: "list-checks",
            onClick: progress.restore
          }
        ]
      }
    : {};
  const steps = !progress.canRestore && progress.isVisible ? setupSteps(progress) : null;
  if (!steps && !freeUsage) return restore;

  const usageLabel = freeUsage
    ? `Free Agent Vault requests: ${formatFreeUsageSummary(freeUsage)}`
    : "";
  return {
    ...restore,
    footer: (
      <div className="flex flex-col gap-2">
        {steps && (
          <SetupChecklist orgId={orgId} projectId={projectId} progress={progress} steps={steps} />
        )}
        <FreeUsageMeter orgId={orgId} />
      </div>
    ),
    footerIcon: steps ? "list-checks" : Gauge,
    footerIndicator: usageIndicator(access),
    footerLabel: steps
      ? [`${TITLE}, ${progress.completedCount} of ${steps.length} done`, usageLabel]
          .filter(Boolean)
          .join(". ")
      : usageLabel
  };
};

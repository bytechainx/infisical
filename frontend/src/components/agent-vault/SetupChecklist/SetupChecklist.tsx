import { CheckIcon, XIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import { IconButton, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";

import { AgentVaultSetupStep, TAgentVaultSetupProgress } from "./useAgentVaultSetupProgress";
import { useOpenAgentVaultSetupStep } from "./useOpenAgentVaultSetupStep";

type Step = {
  step: AgentVaultSetupStep;
  title: string;
  description: string;
  isComplete: boolean;
  isBlocked?: boolean;
};

type Props = {
  progress: TAgentVaultSetupProgress;
};

// Each step takes the admin to the page that owns the action and opens it there, so the page behind the
// dialog is always the one they are setting up.
export const SetupChecklist = ({ progress }: Props) => {
  const openStep = useOpenAgentVaultSetupStep(progress);

  const {
    hasProxy,
    hasMcpGateway,
    hasConnectedProxyOrMcpGateway,
    newestBundle,
    hasService,
    hasSession,
    completedCount
  } = progress;

  let proxyStepDescription =
    "Use a proxy for agents, or an MCP gateway for apps like Claude and ChatGPT.";
  if (!hasConnectedProxyOrMcpGateway && hasProxy)
    proxyStepDescription =
      "Waiting for your proxy to connect. Start it with its proxy token where agent traffic leaves your network.";
  else if (!hasConnectedProxyOrMcpGateway && hasMcpGateway)
    proxyStepDescription =
      "Waiting for your MCP gateway to connect. Start it with its MCP gateway token.";

  const steps: Step[] = [
    {
      step: AgentVaultSetupStep.Proxy,
      title: "配置代理或 MCP 网关",
      description: proxyStepDescription,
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

  const nextIndex = steps.findIndex((step) => step.step === progress.nextStep);

  if (!progress.isVisible) return null;

  return (
    <div className="mx-2 mb-1 rounded-md border border-border bg-container p-3 group-data-[collapsible=icon]:hidden">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm font-medium">开始使用</span>
        <span className="text-xs text-muted">
          {completedCount} 共 {steps.length}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton
              variant="ghost"
              size="xs"
              className="-mr-1"
              aria-label="隐藏设置步骤"
              onClick={progress.dismiss}
            >
              <XIcon />
            </IconButton>
          </TooltipTrigger>
          <TooltipContent side="right">隐藏设置步骤</TooltipContent>
        </Tooltip>
      </div>
      <div
        role="progressbar"
        aria-label="设置进度"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={completedCount}
        className="mt-2 h-1 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-product-av transition-[width] duration-300"
          style={{ width: `${(completedCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="-mx-1.5 mt-2 flex flex-col">
        {steps.map((step, index) => {
          const isNext = index === nextIndex;
          return (
            <li key={step.title}>
              <button
                type="button"
                disabled={step.isComplete || step.isBlocked}
                onClick={() => openStep(step.step)}
                className="flex w-full cursor-pointer items-start gap-2 rounded-sm px-1.5 py-1.5 text-left outline-none hover:bg-container-hover focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
              >
                <span
                  aria-hidden
                  className={twMerge(
                    "mt-px flex size-4 shrink-0 items-center justify-center rounded-full border text-[10px] leading-none [&_svg]:size-2.5",
                    step.isComplete && "border-success bg-success/10 text-success",
                    !step.isComplete && isNext && "border-product-av bg-product-av/15",
                    !step.isComplete && !isNext && "border-border text-muted"
                  )}
                >
                  {step.isComplete ? <CheckIcon strokeWidth={3} /> : index + 1}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={twMerge(
                      "text-xs",
                      isNext ? "font-medium text-foreground" : "text-muted"
                    )}
                  >
                    <span className="sr-only">{step.isComplete ? "已完成：" : "待办："}</span>
                    {step.title}
                  </span>
                  {isNext && <span className="text-2xs text-muted">{step.description}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

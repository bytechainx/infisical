import { useFormContext } from "react-hook-form";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  BotIcon,
  ChevronsLeftRightEllipsisIcon,
  GlobeIcon,
  InfoIcon
} from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";

import { TProxiedServiceForm } from "./schema";

const truncate = (value: string, max = 16) =>
  value.length > max ? `${value.slice(0, max)}…` : value;

const Connector = ({ label }: { label: string }) => (
  <div className="flex items-center gap-2 py-1.5 pl-3.5">
    <div className="flex flex-col items-center">
      <div className="h-3 w-px bg-border" />
      <ArrowDownIcon className="-mt-1 size-3 text-muted" />
    </div>
    <span className="text-[11px] leading-tight text-muted">{label}</span>
  </div>
);

const Node = ({
  icon,
  title,
  accent,
  children
}: {
  icon: React.ReactNode;
  title: string;
  accent?: boolean;
  children: React.ReactNode;
}) => (
  <div
    className={`rounded-md border p-2.5 ${
      accent
        ? "border-proxied-service/30 bg-proxied-service/10"
        : "border-border bg-surface-hover/40"
    }`}
  >
    <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
      {icon}
      {title}
    </div>
    <div className="mt-1.5">{children}</div>
  </div>
);

export const ProxiedServiceSubstitutionDiagram = () => {
  const { watch } = useFormContext<TProxiedServiceForm>();
  const substitutions = watch("substitutions");
  const example = substitutions?.find((s) => s.placeholderKey) ?? substitutions?.[0];

  const envVar = example?.placeholderKey || "API_KEY";
  const placeholder = truncate(example?.placeholderValue || "sk-xxxxxxxxxxxx");

  return (
    <div className="rounded-md border border-border bg-container/40 p-3">
      <div className="mb-2.5 flex items-center gap-1.5">
        <p className="text-xs font-semibold text-foreground">传输中</p>
        <Tooltip>
          <TooltipTrigger asChild>
            <InfoIcon className="size-3 cursor-help text-muted" />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            当智能体使用以下方式启动时：{" "}
            <span className="font-mono">infisical secrets agent-proxy connect</span>，Infisical 会将每个占位符设置为其环境变量。Agent 在请求中发送占位符，由 Proxy 在传输过程中将其替换为真实密钥。
          </TooltipContent>
        </Tooltip>
      </div>

      <Node icon={<BotIcon className="size-3.5 text-label-secondary" />} title="您的 Agent">
        <p className="font-mono text-[11px] break-all">
          <span className="text-label-secondary">{envVar}</span>
          <span className="text-muted">=</span>
          <span className="text-foreground">{placeholder}</span>
        </p>
        <p className="mt-1 text-[11px] leading-tight text-muted">
          Infisical 会将此环境变量设置为一个逼真的伪造值。
        </p>
      </Node>

      <Connector label="Agent 在其请求中发送占位符" />

      <Node
        icon={<ChevronsLeftRightEllipsisIcon className="size-3.5 text-proxied-service" />}
        title="Agent Proxy"
        accent
      >
        <p className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
          <span className="text-muted line-through">{placeholder}</span>
          <ArrowRightIcon className="size-3 shrink-0 text-muted" />
          <span className="text-foreground">真实密钥</span>
        </p>
        <p className="mt-1 text-[11px] leading-tight text-muted">
          将占位符替换为真实密钥。
        </p>
      </Node>

      <Connector label="转发真实请求" />

      <Node icon={<GlobeIcon className="size-3.5 text-label-secondary" />} title="外部服务">
        <p className="text-[11px] leading-tight text-muted">
          接收真实凭据。您的 Agent 从未持有过它。
        </p>
      </Node>
    </div>
  );
};

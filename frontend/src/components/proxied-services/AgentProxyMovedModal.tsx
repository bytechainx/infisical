import { useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, CheckIcon, VaultIcon } from "lucide-react";

import { UpgradeDialogLayout } from "@app/components/license/UpgradeGate/UpgradeDialogLayout";
import { Button, DocumentationLinkBadge } from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import { projectTypeToUrlSlug } from "@app/helpers/project";
import { ProjectType } from "@app/hooks/api/projects/types";
import { analytics, AnalyticsEvent } from "@app/lib/analytics";
import { AgentVaultDocsUrls } from "@app/pages/agent-vault/agent-vault-docs-urls";

const CHANGES = [
  {
    title: "访问包已替代代理服务",
    description:
      "在访问包中描述 Agent 可访问的服务，然后将其授予运行 Agent 的人员。"
  },
  {
    title: "凭据不进入 Agent",
    description:
      "您网络中的代理会在请求发出时附加真实凭据，且仅针对您允许的服务。"
  },
  {
    title: "现有代理服务将继续正常运行",
    description:
      "您仍可编辑和删除此项目中的代理服务，但无法创建新的代理服务。代理服务将在未来版本中移除，建议您迁移至 Agent Vault 以保护智能体对密钥的访问"
  }
];

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const AgentProxyMovedModal = ({ isOpen, onOpenChange }: Props) => {
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  if (!isOpen) return null;

  return (
    <UpgradeDialogLayout
      scopeName="Agent Vault"
      icon={
        <div className="flex size-16 items-center justify-center rounded-md border border-product-av/30 bg-gradient-to-br from-product-av/20 to-product-av/5">
          <VaultIcon className="size-8 text-product-av" />
        </div>
      }
      title="Agent Proxy 正在迁移至 Agent Vault"
      description="在 Agent Vault 中设置 Agent 对外部服务的访问。"
      onOpenChange={onOpenChange}
      footer={
        <Button
          data-upgrade-cta
          variant="av"
          className="w-full"
          onClick={() => {
            analytics.captureForOrganization(
              AnalyticsEvent.AgentVaultRedirectClicked,
              currentOrg.id,
              {
                projectId: currentProject.id,
                source: "agent-proxy-moved-modal",
                action: "go-to-agent-vault"
              }
            );
            onOpenChange(false);
            navigate({
              to: "/organizations/$orgId/projects/$type",
              params: {
                orgId: currentOrg.id,
                type: projectTypeToUrlSlug(ProjectType.AgentVault)
              }
            });
          }}
        >
          前往 Agent Vault
          <ArrowRightIcon />
        </Button>
      }
    >
      <section aria-label="变更内容" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-normal">变更内容</h3>
          <DocumentationLinkBadge href={AgentVaultDocsUrls.overview} />
        </div>
        <ul className="flex flex-col gap-4">
          {CHANGES.map(({ title, description }) => (
            <li key={title} className="flex items-start gap-3">
              <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
              <div className="text-sm">
                <p className="font-medium">{title}</p>
                <p className="mt-1 text-muted">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </UpgradeDialogLayout>
  );
};

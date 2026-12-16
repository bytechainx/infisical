import { Button } from "@infisical/cipher/ui/button";
import { Icon } from "@infisical/cipher/ui/icon";

import { ProjectType } from "@app/hooks/api/projects/types";
import { analytics, AnalyticsEvent } from "@app/lib/analytics";

import { useV4Mode } from "../../../data/adapters";
import { PlanFeatureList } from "../../../license/ProductUpgradeDialog";
import { UpgradeDialogLayout } from "../../../license/UpgradeDialogLayout";
import { orgHref, useGo } from "../../../links";
import { productHome, productOf } from "../../../shell/navigation";

const AGENT_VAULT_DOCS_URL =
  "https://infisical.com/docs/documentation/platform/agent-vault/overview";

const CHANGES = [
  {
    label: "访问包已替代代理服务",
    description:
      "在访问包中描述 Agent 可访问的服务，然后将其授予运行 Agent 的人员。"
  },
  {
    label: "现有代理服务将继续正常运行",
    description:
      "您仍可编辑和删除此项目的代理服务，但无法创建新的代理服务。该功能将在未来版本中移除。"
  }
];

export function AgentProxyMovedDialog({
  orgId,
  projectId,
  onOpenChange
}: {
  orgId: string;
  projectId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const go = useGo();
  const mode = useV4Mode();
  const goToAgentVault = () => {
    if (mode !== "demo")
      analytics.captureForOrganization(AnalyticsEvent.AgentVaultRedirectClicked, orgId, {
        projectId,
        source: "agent-proxy-moved-modal",
        action: "go-to-agent-vault"
      });
    onOpenChange(false);
    go(orgHref(orgId, productHome(productOf(ProjectType.AgentVault))));
  };
  return (
    <UpgradeDialogLayout
      scopeName="Agent Vault"
      icon={<Icon name="agent-lock" size={24} />}
      title="Agent Proxy 正在迁移至 Agent Vault"
      hue={productOf(ProjectType.AgentVault).hue}
      seed="agent-proxy-moved"
      fit
      onOpenChange={onOpenChange}
      footer={
        <Button variant="primary" className="w-full" onClick={goToAgentVault}>
          前往 Agent Vault
        </Button>
      }
    >
      <section aria-label="变更内容">
        <PlanFeatureList features={CHANGES} />
      </section>
      <Button asChild variant="ghost" size="xs" iconRight="external" className="self-start">
        <a href={AGENT_VAULT_DOCS_URL} target="_blank" rel="noopener noreferrer">
          文档
        </a>
      </Button>
    </UpgradeDialogLayout>
  );
}

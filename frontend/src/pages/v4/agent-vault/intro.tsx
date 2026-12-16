import { Alert } from "@infisical/cipher/ui/alert";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";

import { useLocalStorageState } from "@app/hooks";

const DOCS = "https://infisical.com/docs/documentation/platform/agent-vault";

export const useAgentVaultIntroDismissed = () =>
  useLocalStorageState("agentVaultIntroDismissed", false);

export const AgentVaultIntro = () => {
  const [dismissed, setDismissed] = useAgentVaultIntroDismissed();
  if (dismissed) return null;
  return (
    <Alert
      tone="neutral"
      title="Agent Vault 工作原理"
      badges={<DocumentationLink href={`${DOCS}/overview`} subject="Agent Vault" />}
      onDismiss={() => setDismissed(true)}
    >
      Agent 不持有任何凭据。授予访问包并启动会话后，代理仅会在请求发出时为所允许的服务添加真实凭据，且仅在会话过期前有效。如需端到端试用，请参阅{" "}
      <a
        // v4-check-ignore hand-built-docs-link -- inline link inside an instructional sentence
        href={`${DOCS}/quickstart`}
        target="_blank"
        rel="noopener noreferrer"
      >
        快速入门
      </a>
      .
    </Alert>
  );
};

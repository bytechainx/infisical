import { memberDisplayName } from "@app/components/agent-vault/MemberName";
import { createNotification } from "@app/components/notifications";
import { ConfirmationAlertDialog } from "@app/components/v3";
import { useProject } from "@app/context";
import { mcpAppLabel } from "@app/helpers/agentVaultMcpApps";
import { useRevokeAgentVaultSession } from "@app/hooks/api/agentVault";
import { TAgentVaultSession } from "@app/hooks/api/agentVault/types";

import { appOf } from "./appSession";

// The label tells sessions apart when one identity holds several, so it leads when there is one.
// An app session without a label goes by its app.
const describeSession = (session: TAgentVaultSession) => {
  const app = appOf(session);
  const name = session.label ?? (app ? mcpAppLabel(app) : null);
  return name
    ? `"${name}" for "${memberDisplayName(session.actor)}"`
    : `for "${memberDisplayName(session.actor)}"`;
};

type Props = {
  session: TAgentVaultSession | null;
  onOpenChange: (isOpen: boolean) => void;
};

export const RevokeSessionDialog = ({ session, onOpenChange }: Props) => {
  const { projectId } = useProject();
  const revokeSession = useRevokeAgentVaultSession(projectId);
  const app = session ? appOf(session) : null;

  const handleRevoke = async () => {
    if (!session) return;

    try {
      await revokeSession.mutateAsync(session.id);
      createNotification({
        text: `已吊销会话 ${describeSession(session)}`,
        type: "success"
      });
      onOpenChange(false);
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  return (
    <ConfirmationAlertDialog
      isOpen={Boolean(session)}
      onOpenChange={onOpenChange}
      title={session ? `吊销会话 ${describeSession(session)}` : "吊销会话"}
      description={
        app
          ? `这还将断开 ${mcpAppLabel(app)} 的连接。它将在 MCP 网关下一次轮询时停止工作。此操作无法撤销。`
          : "代理将在下次轮询时停止为此会话附加凭据。此操作不可撤销。"
      }
      confirmKey="revoke"
      confirmLabel="Revoke Session"
      isPending={revokeSession.isPending}
      onConfirm={handleRevoke}
    />
  );
};

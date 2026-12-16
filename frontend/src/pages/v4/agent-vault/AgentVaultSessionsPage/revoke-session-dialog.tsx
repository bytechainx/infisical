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

import { mcpAppLabel } from "@app/helpers/agentVaultMcpApps";
import type { TAgentVaultSession } from "@app/hooks/api/agentVault/types";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { appOf, describeSession } from "./sessions";

export const RevokeSessionDialog = ({
  orgId,
  projectId,
  session,
  onClose
}: {
  orgId: string;
  projectId: string;
  session: TAgentVaultSession | null;
  onClose: () => void;
}) => {
  const revoke = useV4Adapter("agentVault").useRevokeSession(orgId, projectId);
  const app = session ? appOf(session) : null;

  return (
    <AlertDialog open={Boolean(session)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" icon="x" confirmText="撤销" pending={revoke.isPending}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {session ? `吊销会话 ${describeSession(session)}` : "吊销会话"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {app
              ? `这还将断开 ${mcpAppLabel(app)} 的连接。它将在 MCP 网关下一次轮询时停止工作。此操作无法撤销。`
              : "代理将在下次轮询时停止为此会话附加凭据。此操作不可撤销。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={revoke.isPending}
            onClick={async () => {
              if (!session) return;
              try {
                await revoke.mutateAsync(session.id);
                saved(`Session ${describeSession(session)} revoked`);
                onClose();
              } catch (error) {
                failed("Failed to revoke session", error);
              }
            }}
          >
            吊销会话
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

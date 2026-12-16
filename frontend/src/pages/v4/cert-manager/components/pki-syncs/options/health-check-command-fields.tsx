import { Button } from "@infisical/cipher/ui/button";

import {
  getHostCommandVariables,
  HEALTH_CHECK_COMMAND_VARIABLE_DESCRIPTIONS
} from "@app/helpers/pkiSyncs";
import { PkiSync, PkiSyncStatus } from "@app/hooks/api/pkiSyncs/enums";
import type { TPkiSyncFilters } from "@app/hooks/api/pkiSyncs/types";

import { toast } from "../../../../access/toast";
import { useV4Adapter } from "../../../../data/adapters";
import { useConnectionId, useDraftValue, usePkiSyncDraft } from "../fields";
import { notifyUnhandledHostCommandError } from "./host-command-errors";
import { HostCommandField } from "./host-command-field";

const COMMAND_PLACEHOLDERS: Partial<Record<PkiSync, string>> = {
  [PkiSync.LinuxServer]: "test -w {{certificateDirectory}} && systemctl is-active nginx",
  [PkiSync.WindowsServer]:
    'if (-not (Test-Path {{certificateDirectory}})) { throw "destination directory is missing" }',
  [PkiSync.WindowsCertificateStore]:
    'if ((Get-Service W3SVC).Status -ne "Running") { throw "W3SVC is not running" }'
};

export function PkiSyncHealthCheckCommandFields({
  destination,
  applicationId,
  syncId,
  canEditCommand
}: {
  destination?: PkiSync;
  applicationId?: string | null;
  syncId?: string;
  canEditCommand?: boolean;
}) {
  const { values } = usePkiSyncDraft();
  const testHealthCheck = useV4Adapter("pkiSyncs").useTestHealthCheck();
  const watchedDestination = useDraftValue<PkiSync>("destination");
  const command = useDraftValue<string | undefined>("syncOptions.healthCheckCommand");
  const connectionId = useConnectionId();
  const effectiveDestination = destination ?? watchedDestination;
  let testBlock: string | undefined;
  if (!command) testBlock = "Enter a health check command first";
  else if (!connectionId) testBlock = "Select a connection first";

  const handleTest = async () => {
    if (!connectionId) return;
    try {
      const result = await testHealthCheck.mutateAsync({
        destination: effectiveDestination,
        connectionId,
        applicationId: applicationId ?? undefined,
        syncId,
        filters: syncId ? undefined : ((values.filters ?? null) as TPkiSyncFilters | null),
        destinationConfig: (values.destinationConfig ?? {}) as Record<string, unknown>,
        syncOptions: {
          ...((values.syncOptions ?? {}) as Record<string, unknown>),
          healthCheckCommand: command
        }
      });
      const passed = result.status === PkiSyncStatus.Succeeded;
      toast({
        tone: passed ? "ok" : "bad",
        title: passed ? "健康检查通过" : "健康检查失败",
        description:
          result.output || result.failureDetail || result.message || "主机未返回输出。"
      });
    } catch (error) {
      notifyUnhandledHostCommandError(error, "Could not run the health check");
    }
  };

  return (
    <HostCommandField
      name="syncOptions.healthCheckCommand"
      label="健康检查"
      descriptions={HEALTH_CHECK_COMMAND_VARIABLE_DESCRIPTIONS}
      placeholder={COMMAND_PLACEHOLDERS[effectiveDestination]}
      canEditCommand={canEditCommand}
      allowedVariables={getHostCommandVariables(effectiveDestination)}
      tooltipFooter={`Type {{ in the command to pick one.${
        effectiveDestination === PkiSync.WindowsCertificateStore
          ? ""
          : " The paths describe the files this run is about to write, so a check can look at where a certificate is going before it goes there."
      } Each variable is inserted already quoted, so do not wrap one in quotes yourself.`}
      description="在 Infisical 写入任何证书前检查主机。如果命令失败或未在 15 秒内完成，同步将停止且不会下发任何内容。Infisical 还会每天运行一次此检查，以便在续期前及时发现异常主机。"
      noPermissionDescription="You do not have permission to set a health check on this sync. Ask an administrator to change it."
      action={
        canEditCommand !== false && (
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabledReason={testBlock}
              loading={testHealthCheck.isPending}
              onClick={handleTest}
            >
              测试检查
            </Button>
          </div>
        )
      }
    />
  );
}

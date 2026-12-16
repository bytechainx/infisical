import { useFormContext } from "react-hook-form";

import { createNotification } from "@app/components/notifications";
import { Button } from "@app/components/v3";
import {
  getHostCommandVariables,
  HEALTH_CHECK_COMMAND_VARIABLE_DESCRIPTIONS
} from "@app/helpers/pkiSyncs";
import { PkiSync, PkiSyncStatus, useTestPkiSyncHealthCheck } from "@app/hooks/api/pkiSyncs";
import { TPkiSyncFilters } from "@app/hooks/api/pkiSyncs/types";

import { notifyUnhandledHostCommandError } from "./hostCommandErrors";
import { HostCommandField } from "./HostCommandField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

const COMMAND_PLACEHOLDERS: Partial<Record<PkiSync, string>> = {
  [PkiSync.LinuxServer]: "test -w {{certificateDirectory}} && systemctl is-active nginx",
  [PkiSync.WindowsServer]:
    'if (-not (Test-Path {{certificateDirectory}})) { throw "destination directory is missing" }',
  [PkiSync.WindowsCertificateStore]:
    'if ((Get-Service W3SVC).Status -ne "Running") { throw "W3SVC is not running" }'
};

type Props = {
  destination?: PkiSync;
  applicationId?: string | null;
  syncId?: string;
  canEditCommand?: boolean;
};

export const PkiSyncHealthCheckCommandFields = ({
  destination,
  applicationId,
  syncId,
  canEditCommand
}: Props) => {
  const { watch } = useFormContext<TPkiSyncForm>();
  const testHealthCheck = useTestPkiSyncHealthCheck();

  const effectiveDestination = destination ?? watch("destination");
  const command = watch("syncOptions.healthCheckCommand");
  const connectionId = watch("connection.id");
  const destinationConfig = watch("destinationConfig");

  const handleTest = async () => {
    try {
      const result = await testHealthCheck.mutateAsync({
        destination: effectiveDestination,
        connectionId,
        applicationId: applicationId ?? undefined,
        syncId,
        filters: syncId ? undefined : ((watch("filters") ?? null) as TPkiSyncFilters | null),
        destinationConfig: (destinationConfig ?? {}) as Record<string, unknown>,
        syncOptions: { ...(watch("syncOptions") ?? {}), healthCheckCommand: command }
      });
      const passed = result.status === PkiSyncStatus.Succeeded;
      createNotification({
        title: passed ? "健康检查通过" : "健康检查失败",
        text:
          result.output || result.failureDetail || result.message || "主机未返回输出。",
        type: passed ? "success" : "error"
      });
    } catch (error) {
      notifyUnhandledHostCommandError(error, "Could not run the health check");
    }
  };

  return (
    <HostCommandField
      name="syncOptions.healthCheckCommand"
      id="health-check-command"
      label="健康检查"
      descriptions={HEALTH_CHECK_COMMAND_VARIABLE_DESCRIPTIONS}
      placeholder={COMMAND_PLACEHOLDERS[effectiveDestination]}
      canEditCommand={canEditCommand}
      allowedVariables={getHostCommandVariables(effectiveDestination)}
      tooltipFooter={
        <>
          类型 <span className="font-mono">{"{{"}</span> 在命令中选择一个。
          {effectiveDestination !== PkiSync.WindowsCertificateStore &&
            "这些路径描述了此次运行即将写入的文件，以便检查机制在证书写入前预览其目标位置。"}{" "}
          每个变量在插入时已自带引号，请勿自行再加引号。
        </>
      }
      description="在 Infisical 写入任何证书前检查主机。如果命令失败或未在 15 秒内完成，同步将停止且不会下发任何内容。Infisical 还会每天运行一次此检查，以便在续期前及时发现异常主机。"
      noPermissionDescription="You do not have permission to set a health check on this sync. Ask an administrator to change it."
      action={
        canEditCommand !== false && (
          <div className="mt-2">
            <Button
              size="xs"
              variant="outline"
              isDisabled={!command || !connectionId}
              isPending={testHealthCheck.isPending}
              onClick={handleTest}
            >
              测试检查
            </Button>
          </div>
        )
      }
    />
  );
};

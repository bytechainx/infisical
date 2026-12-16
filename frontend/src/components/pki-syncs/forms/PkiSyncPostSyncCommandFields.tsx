import { useFormContext } from "react-hook-form";

import {
  getHostCommandVariables,
  POST_SYNC_COMMAND_VARIABLE_DESCRIPTIONS
} from "@app/helpers/pkiSyncs";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { HostCommandField } from "./HostCommandField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

const COMMAND_PLACEHOLDERS: Partial<Record<PkiSync, string>> = {
  [PkiSync.LinuxServer]: "cp {{certificatePath}} /etc/nginx/ssl/live.pem && systemctl reload nginx",
  [PkiSync.WindowsServer]: 'Restart-Service -Name "W3SVC"',
  [PkiSync.WindowsCertificateStore]: 'Restart-Service -Name "W3SVC"'
};

type Props = {
  destination?: PkiSync;
  canEditCommand?: boolean;
};

export const PkiSyncPostSyncCommandFields = ({ destination, canEditCommand }: Props) => {
  const { watch } = useFormContext<TPkiSyncForm>();
  const effectiveDestination = destination ?? watch("destination");
  const isStore = effectiveDestination === PkiSync.WindowsCertificateStore;

  return (
    <HostCommandField
      name="syncOptions.postSyncCommand"
      id="post-sync-command"
      label="同步后命令"
      descriptions={POST_SYNC_COMMAND_VARIABLE_DESCRIPTIONS}
      placeholder={COMMAND_PLACEHOLDERS[effectiveDestination]}
      canEditCommand={canEditCommand}
      allowedVariables={getHostCommandVariables(effectiveDestination)}
      tooltipFooter={
        <>
          类型 <span className="font-mono">{"{{"}</span> 在命令中选择一个。在命令发送到主机之前，每个变量都会被替换为其值，并且插入时已带引号，因此请勿自行添加引号。请勿将密钥直接粘贴到命令中。
        </>
      }
      description={`证书下发后在主机上运行，通常用于重新加载使用该证书的服务。在每次 ${isStore ? "installs a certificate" : "writes a file"} 的同步中，使用该同步自身的账户运行一次。若运行失败或未在 30 秒内完成，该同步将标记为失败。${isStore
          ? " It runs before any old certificate is deleted, and if it fails, nothing is deleted on that run. Use {{thumbprint}} to point a service such as Remote Desktop or SQL Server at the new certificate."
          : ""}`}
      noPermissionDescription="You do not have permission to set a post-sync command on this sync. Ask an administrator to change it."
    />
  );
};

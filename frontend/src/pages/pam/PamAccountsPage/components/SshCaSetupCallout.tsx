import { AlertTriangle, Copy } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { Button, DocumentationLinkBadge } from "@app/components/v3";
import { PamAccountType } from "@app/hooks/api/pam";
import { getAuthToken } from "@app/hooks/api/reactQuery";
import { PamDocsUrls } from "@app/pages/pam/pam-docs-urls";

const SSH_CERTIFICATE_AUTH_METHOD = "certificate";

const buildInstallCommand = (accountId: string) =>
  `curl -sSf -H "Authorization: Bearer ${getAuthToken()}" "${window.location.origin}/api/v1/pam/accounts/${accountId}/ssh-ca-setup" | sudo bash`;

type Props = {
  accountType?: string;
  authMethod?: string;
  accountId?: string; // present only for an existing account
};

export const SshCaSetupCallout = ({ accountType, authMethod, accountId }: Props) => {
  if (accountType !== PamAccountType.SSH || authMethod !== SSH_CERTIFICATE_AUTH_METHOD) {
    return null;
  }

  const handleCopy = async () => {
    if (!accountId) return;
    if (!(await copyToClipboardOrNotify(buildInstallCommand(accountId)))) return;
    createNotification({ type: "success", text: "安装命令已复制到剪贴板" });
  };

  return (
    <div className="rounded-md border border-warning/40 bg-warning/5 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-warning">需要先设置 SSH CA</p>
            <DocumentationLinkBadge href={PamDocsUrls.guides.sshCertificateAuth} />
          </div>
          <p className="mt-1 text-muted">
            证书认证要求目标主机信任 Infisical 的 SSH 证书颁发机构。请复制安装命令并以 root 身份在主机上运行，否则基于证书的会话将会失败。
          </p>

          {accountId ? (
            <Button type="button" variant="warning" size="xs" className="mt-3" onClick={handleCopy}>
              <Copy />
              复制安装命令
            </Button>
          ) : (
            <p className="mt-2 text-muted">
              创建此账户后，将其打开并使用{" "}
              <span className="font-medium text-foreground">复制安装命令</span> 以获取目标主机的命令。
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

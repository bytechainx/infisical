import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Inline } from "@infisical/cipher/ui/layout";

import { PamAccountType } from "@app/hooks/api/pam";
import { getAuthToken } from "@app/hooks/api/reactQuery";

import { saved } from "../../access/toast";
import { copyText } from "../../clipboard";

const SSH_CA_DOCS =
  "https://infisical.com/docs/documentation/platform/pam/guides/ssh-certificate-auth";

export const SshCaNotice = ({
  accountType,
  authMethod,
  accountId
}: {
  accountType?: string;
  authMethod?: string;
  accountId?: string;
}) => {
  if (accountType !== PamAccountType.SSH || authMethod !== "certificate") return null;
  const copy = async () => {
    if (!accountId) return;
    const copied = await copyText(
      `curl -sSf -H "Authorization: Bearer ${getAuthToken()}" "${window.location.origin}/api/v1/pam/accounts/${accountId}/ssh-ca-setup" | sudo bash`
    );
    if (copied) saved("Install command copied to clipboard");
  };
  return (
    <Alert
      tone="warn"
      title={
        <Inline gap={8} align="center">
          需要先设置 SSH CA
          <DocumentationLink href={SSH_CA_DOCS} subject="SSH certificate authentication" />
        </Inline>
      }
      actions={
        accountId ? (
          <Button variant="outline" size="sm" icon="copy" onClick={copy}>
            复制安装命令
          </Button>
        ) : undefined
      }
    >
      {accountId
        ? "目标主机必须信任 Infisical 的 SSH 证书颁发机构。请以 root 身份在主机上运行安装命令，否则证书会话将会失败。"
        : "目标主机必须信任 Infisical 的 SSH 证书颁发机构。创建此账户后，请打开它并复制适用于该主机的安装命令。"}
    </Alert>
  );
};

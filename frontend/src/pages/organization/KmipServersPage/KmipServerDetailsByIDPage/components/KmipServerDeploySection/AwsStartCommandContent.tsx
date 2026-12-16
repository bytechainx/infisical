import { CodeBlock, TabsContent } from "@app/components/v3";

import { getKmipServerSiteUrl, KMIP_START_SERVICE_COMMAND } from "./commands";

export const AwsStartCommandContent = ({ kmipServerId, kmipServerName }: Props) => {
  const siteURL = getKmipServerSiteUrl();
  const enrollArgs = `--enroll-method=aws --kmip-server-id=${kmipServerId} --domain=${siteURL}`;
  const cliCommand = `infisical kmip start ${kmipServerName} ${enrollArgs}`;
  const systemdInstallCommand = `sudo infisical kmip systemd install ${kmipServerName} ${enrollArgs}`;

  return (
    <div className="min-w-0 space-y-4">
      <TabsContent value="cli" className="min-w-0">
        <CodeBlock value={cliCommand} label="命令" />
      </TabsContent>
      <TabsContent value="systemd" className="min-w-0 space-y-4">
        <CodeBlock value={systemdInstallCommand} label="安装服务" />
        <CodeBlock value={KMIP_START_SERVICE_COMMAND} label="启动服务" />
      </TabsContent>
      <p className="text-xs text-muted">
        主机需要拥有与允许列表匹配的主体的 AWS 凭据。证书配置（主机名或 IP、TTL、密钥算法）将从此服务器的设置中读取。
      </p>
    </div>
  );
};

type Props = {
  kmipServerId: string;
  kmipServerName: string;
};

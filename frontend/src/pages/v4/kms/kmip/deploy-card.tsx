import { useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Stack } from "@infisical/cipher/ui/layout";
import { Tabs } from "@infisical/cipher/ui/tabs";

import type { TKmipServerWithAuthMethod } from "@app/hooks/api/kmipServers/types";

import type { KmipEnrollment } from "../../data/kmip/contract";
import { KMIP_CLI_DOCS, KMIP_CLIENT_DOCS } from "./shared";

import css from "./kmip.module.css";

const START_SERVICE = "sudo systemctl start infisical-kmip";

const siteUrl = () => {
  const { protocol, hostname, port } = window.location;
  return `${protocol}//${hostname}${port && port !== "80" ? `:${port}` : ""}`;
};

const remaining = (expiresAt: string, now: number) => {
  const seconds = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
  if (seconds === 0) return undefined;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m remaining` : `${minutes}m ${seconds % 60}s remaining`;
};

const useNow = (active: boolean) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
};

const methods = [
  { value: "cli", label: "CLI" },
  { value: "systemd", label: "系统服务" }
];

export const DeployCard = ({
  server,
  canEdit,
  enrollment,
  minting,
  onGenerate
}: {
  server: TKmipServerWithAuthMethod;
  canEdit: boolean;
  enrollment: KmipEnrollment | null;
  minting: boolean;
  onGenerate: () => void;
}) => {
  const [method, setMethod] = useState("cli");
  const now = useNow(Boolean(enrollment));
  const { authMethod } = server;
  if (authMethod.method === "identity") return null;

  const isAws = authMethod.method === "aws";
  const showCommands = canEdit && (isAws || Boolean(enrollment));
  const expiry = enrollment ? remaining(enrollment.expiresAt, now) : undefined;
  const expired = Boolean(enrollment) && !expiry;
  const args = isAws
    ? `--enroll-method=aws --kmip-server-id=${server.id} --domain=${siteUrl()}`
    : `--enroll-method=token --token=${enrollment?.token ?? ""} --domain=${siteUrl()}`;
  const expiryBadge = enrollment ? (
    <Badge tone={expired ? "bad" : "outline"}>{expiry ?? "已过期"}</Badge>
  ) : undefined;

  let body;
  if (!canEdit)
    body = (
      <Alert tone="warn" title="访问受限">
        您无权生成 KMIP 服务器部署命令。
      </Alert>
    );
  else if (!showCommands)
    body = (
      <span className={css.start}>
        <Button variant="outline" icon="terminal" loading={minting} onClick={onGenerate}>
          生成部署命令
        </Button>
      </span>
    );
  else
    body = (
      <Stack gap={16}>
        {method === "cli" ? (
          <CodeBlock
            label="命令"
            code={`infisical kmip start ${server.name} ${args}`}
            copyable={!expired}
            copyLabel="Copy command"
            actions={expiryBadge}
          />
        ) : (
          <>
            <CodeBlock
              label="安装服务"
              code={`sudo infisical kmip systemd install ${server.name} ${args}`}
              copyable={!expired}
              copyLabel="Copy install command"
              actions={expiryBadge}
            />
            <CodeBlock label="启动服务" code={START_SERVICE} copyLabel="Copy start command" />
          </>
        )}
        <span className={css.note}>
          {isAws
            ? "主机需要拥有与允许列表匹配的主体的 AWS 凭据。证书配置将从此服务器的设置中读取。"
            : "注册令牌仅可使用一次。证书配置将从此服务器的设置中读取。"}
        </span>
        {!isAws && (
          <span className={css.start}>
            <Button variant="outline" icon="sync" loading={minting} onClick={onGenerate}>
              重新生成命令
            </Button>
          </span>
        )}
      </Stack>
    );

  return (
    <Card
      variant="framed"
      title="部署"
      badges={<DocumentationLink href={KMIP_CLI_DOCS} subject="Infisical CLI" />}
      action={
        showCommands ? (
          <Tabs
            variant="segmented"
            label="部署方式"
            tabs={methods}
            value={method}
            onChange={setMethod}
          />
        ) : undefined
      }
    >
      {body}
    </Card>
  );
};

export const ConnectClientsCard = () => (
  <Card
    variant="framed"
    title="连接 KMIP 客户端"
    badges={<DocumentationLink href={KMIP_CLIENT_DOCS} subject="KMIP clients" />}
    hint="Clients connect with a client certificate and are managed per KMS project."
  >
    <ol className={css.steps}>
      <li className={css.step}>在目标主机上部署此 KMIP 服务器。</li>
      <li className={css.step}>在 KMS 项目的 KMIP 页面中创建 KMIP 客户端。</li>
      <li className={css.step}>为该客户端生成客户端证书。</li>
      <li className={css.step}>
        使用客户端证书将您的 KMIP 应用指向服务器地址。
      </li>
    </ol>
  </Card>
);

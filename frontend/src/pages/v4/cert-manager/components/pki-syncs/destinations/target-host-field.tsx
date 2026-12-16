import { useState } from "react";
import { Code } from "@infisical/cipher/ui/code";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { isWinRMPkiSync } from "@app/helpers/pkiSyncs";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { PkiSync } from "@app/hooks/api/pkiSyncs/enums";
import { useDebounce } from "@app/hooks/useDebounce";

import { useV4Adapter } from "../../../../data/adapters";
import { useDraftField, useDraftValue } from "../fields";
import { useCanSetTargetHost } from "../shared";
import { withCurrent } from "./list-field";

export function PkiSyncTargetHostField({ applicationId }: { applicationId?: string }) {
  const connection = useDraftValue<{ id?: string; app?: AppConnection } | undefined>("connection");
  const destination = useDraftValue<PkiSync>("destination");
  const host = useDraftField<string | undefined>("destinationConfig.host");
  const port = useDraftField<string | number | undefined>("destinationConfig.port");
  const sslEnabledField = useDraftField<boolean | undefined>("destinationConfig.sslEnabled");
  const sslCertificate = useDraftField<string | undefined>("destinationConfig.sslCertificate");
  const sslRejectUnauthorized = useDraftField<boolean | undefined>(
    "destinationConfig.sslRejectUnauthorized"
  );
  const sshHostKeys = useDraftField<string | undefined>("destinationConfig.sshHostKeys");
  const canSetTargetHost = useCanSetTargetHost(applicationId);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);

  const isLdapConnection = connection?.app === AppConnection.LDAP;
  const sslEnabled = sslEnabledField.value;

  const machines = useV4Adapter("pkiSyncs").useLdapMachines(
    connection?.id ?? "",
    debouncedSearch || undefined,
    { enabled: isLdapConnection && Boolean(connection?.id) }
  );

  if (!isLdapConnection) return null;

  const isListError = Boolean(machines.error);
  const windowsPortHint = sslEnabled ? "5986" : "5985";
  const defaultPortHint = isWinRMPkiSync(destination) ? windowsPortHint : "22";
  const disabled = !canSetTargetHost;

  return (
    <Stack gap={16}>
      <Field
        label="目标主机"
        description={
          isListError ? "无法列出目录，请输入主机名。" : undefined
        }
        error={host.error}
      >
        {isListError ? (
          <Input
            value={host.value ?? ""}
            onChange={(event) => host.onChange(event.target.value)}
            placeholder="server01.corp.example.com"
            disabled={disabled}
            invalid={Boolean(host.error)}
            mono
            autoComplete="off"
          />
        ) : (
          <Combobox
            label="目标主机"
            value={host.value ?? ""}
            onValueChange={(value) => host.onChange(value)}
            onSearch={setSearch}
            onCreate={(query) => host.onChange(query.trim())}
            createLabel={(query) => `Use "${query}"`}
            options={withCurrent(
              (machines.data ?? []).map((machine) => ({
                value: machine.hostname,
                label: machine.hostname
              })),
              host.value
            )}
            loading={machines.isPending}
            placeholder="选择或输入主机"
            emptyText="未找到任何机器。"
            disabled={disabled}
            invalid={Boolean(host.error)}
            mono
          />
        )}
      </Field>
      <Field
        label="端口"
        description={`留空以使用 ${defaultPortHint}。仅当侦听器位于非标准端口时才需设置。`}
        error={port.error}
      >
        <Input
          type="number"
          value={port.value ?? ""}
          onChange={(event) =>
            port.onChange(event.target.value === "" ? undefined : event.target.value)
          }
          placeholder={defaultPortHint}
          disabled={disabled}
          invalid={Boolean(port.error)}
        />
      </Field>
      {isWinRMPkiSync(destination) && (
        <>
          <Switch
            label="启用 SSL"
            description="通过 HTTPS 连接。禁用时，将使用带 NTLM 消息加密的 HTTP，且无需服务器证书。"
            checked={Boolean(sslEnabledField.value)}
            onCheckedChange={sslEnabledField.onChange}
            disabled={disabled}
          />
          {sslEnabled && (
            <>
              <Field
                label="SSL 证书"
                description="留空以使用系统信任库进行验证，或粘贴侦听器证书以验证自签名 WinRM HTTPS 侦听器。"
                error={sslCertificate.error}
              >
                <Textarea
                  value={(sslCertificate.value as string | undefined) ?? ""}
                  onChange={(event) => sslCertificate.onChange(event.target.value || undefined)}
                  placeholder={"-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"}
                  rows={6}
                  mono
                  disabled={disabled}
                  aria-invalid={Boolean(sslCertificate.error) || undefined}
                />
              </Field>
              <Switch
                label="拒绝未授权"
                description="仅当监听器提供有效且受信任的证书时，Infisical 才会连接。"
                checked={sslRejectUnauthorized.value !== false}
                onCheckedChange={sslRejectUnauthorized.onChange}
                disabled={disabled}
              />
            </>
          )}
        </>
      )}
      {destination === PkiSync.LinuxServer && (
        <Field
          label="受信任的主机密钥"
          optional
          description={
            <>
              仅当主机提供以下密钥之一时，此同步才会连接。请粘贴以下命令的输出：{" "}
              <Code>ssh-keyscan &lt;host&gt;</Code>.
            </>
          }
          error={sshHostKeys.error}
        >
          <Textarea
            value={(sshHostKeys.value as string | undefined) ?? ""}
            onChange={(event) => sshHostKeys.onChange(event.target.value || undefined)}
            placeholder={"ssh-rsa AAAAB3NzaC1yc2E...\necdsa-sha2-nistp256 AAAAE2VjZHNh..."}
            rows={4}
            mono
            disabled={disabled}
            aria-invalid={Boolean(sshHostKeys.error) || undefined}
          />
        </Field>
      )}
    </Stack>
  );
}

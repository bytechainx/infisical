import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Input,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { isWinRMPkiSync } from "@app/helpers/pkiSyncs";
import { useDebounce } from "@app/hooks";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { useLdapConnectionListMachines } from "@app/hooks/api/appConnections/ldap";
import { PkiSync } from "@app/hooks/api/pkiSyncs";
import { useCanSetTargetHost } from "@app/hooks/api/pkiSyncs/usePkiSyncPermissions";

import { TPkiSyncForm } from "./schemas/pki-sync-schema";

type Props = {
  applicationId?: string | null;
};

export const PkiSyncTargetHostField = ({ applicationId }: Props) => {
  const { control, watch } = useFormContext<
    TPkiSyncForm & {
      destination: PkiSync.LinuxServer | PkiSync.WindowsServer | PkiSync.WindowsCertificateStore;
    }
  >();

  const connection = watch("connection");
  const destination = watch("destination");
  const canSetTargetHost = useCanSetTargetHost(applicationId);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);

  const isLdapConnection = connection?.app === AppConnection.LDAP;
  const { sslEnabled } = (watch("destinationConfig") ?? {}) as { sslEnabled?: boolean };

  const {
    data: machines,
    isPending,
    isError
  } = useLdapConnectionListMachines(connection?.id ?? "", debouncedSearch || undefined, {
    enabled: isLdapConnection && Boolean(connection?.id)
  });

  if (!isLdapConnection) return null;

  const windowsPortHint = sslEnabled ? "5986" : "5985";
  const defaultPortHint = isWinRMPkiSync(destination) ? windowsPortHint : "22";

  const options = (machines ?? []).map((machine) => ({
    value: machine.hostname,
    label: machine.hostname
  }));

  const hostField = (
    <Controller
      name="destinationConfig.host"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel htmlFor="pki-sync-target-host">
            目标主机
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                此同步分发的目标机器。LDAP 连接提供凭据，因此一个连接可服务多台主机。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          {isError ? (
            <Input
              id="pki-sync-target-host"
              value={value ?? ""}
              onChange={(event) => onChange(event.target.value)}
              placeholder="server01.corp.example.com"
              disabled={!canSetTargetHost}
              isError={Boolean(error)}
            />
          ) : (
            <Combobox
              id="pki-sync-target-host"
              value={value ? { value, label: value } : null}
              onValueChange={(newValue) => onChange(newValue?.value ?? "")}
              creation={{ onCreate: (inputValue) => onChange(inputValue.trim()) }}
              onInputValueChange={setSearch}
              options={options}
              isLoading={isPending}
              getOptionLabel={(option) => option.label}
              getOptionValue={(option) => option.value}
              placeholder="选择或输入主机..."
              isDisabled={!canSetTargetHost}
              isError={Boolean(error)}
            />
          )}
          <FieldError errors={[error]} />
          {!error && (
            <FieldDescription>
              {isError
                ? "无法列出目录，请输入主机名。"
                : "从目录中选择一台机器，或输入此同步应连接的主机。"}
            </FieldDescription>
          )}
        </Field>
      )}
    />
  );

  return (
    <>
      {hostField}
      <Controller
        name="destinationConfig.port"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>端口</FieldLabel>
            <Input
              type="number"
              value={value ?? ""}
              onChange={(event) =>
                onChange(event.target.value === "" ? undefined : event.target.value)
              }
              placeholder={defaultPortHint}
              disabled={!canSetTargetHost}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
            {!error && (
              <FieldDescription>
                留空以使用 {defaultPortHint}。仅当监听器使用非标准端口时才设置此值。
              </FieldDescription>
            )}
          </Field>
        )}
      />
      {isWinRMPkiSync(destination) && (
        <>
          <Controller
            name="destinationConfig.sslEnabled"
            control={control}
            render={({ field: { value, onChange } }) => (
              <Field orientation="horizontal" className="mb-4">
                <FieldContent>
                  <FieldTitle>启用 SSL</FieldTitle>
                  <FieldDescription>
                    通过 HTTPS 连接。禁用时，将使用带 NTLM 消息加密的 HTTP，且无需服务器证书。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id="target-ssl-enabled"
                  checked={Boolean(value)}
                  onCheckedChange={onChange}
                  disabled={!canSetTargetHost}
                />
              </Field>
            )}
          />
          {sslEnabled && (
            <Controller
              name="destinationConfig.sslCertificate"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel>SSL 证书</FieldLabel>
                  <TextArea
                    value={(value as string) ?? ""}
                    onChange={(event) => onChange(event.target.value || undefined)}
                    placeholder={"-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"}
                    disabled={!canSetTargetHost}
                    isError={Boolean(error)}
                    className="min-h-32"
                  />
                  <FieldError errors={[error]} />
                  {!error && (
                    <FieldDescription>
                      留空以使用系统信任库进行验证，或粘贴侦听器证书以验证自签名 WinRM HTTPS 侦听器。
                    </FieldDescription>
                  )}
                </Field>
              )}
            />
          )}
          {sslEnabled && (
            <Controller
              name="destinationConfig.sslRejectUnauthorized"
              control={control}
              render={({ field: { value, onChange } }) => (
                <Field orientation="horizontal" className="mb-4">
                  <FieldContent>
                    <FieldTitle>拒绝未授权</FieldTitle>
                    <FieldDescription>
                      如果启用，Infisical 仅在监听器提供有效且受信任的证书时才进行连接。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    disabled={!canSetTargetHost}
                    id="target-ssl-reject-unauthorized"
                    checked={value !== false}
                    onCheckedChange={onChange}
                  />
                </Field>
              )}
            />
          )}
        </>
      )}
      {destination === PkiSync.LinuxServer && (
        <Controller
          name="destinationConfig.sshHostKeys"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                受信任的主机密钥 <span className="text-muted">（可选）</span>
              </FieldLabel>
              <TextArea
                value={(value as string) ?? ""}
                onChange={(event) => onChange(event.target.value || undefined)}
                placeholder={"ssh-rsa AAAAB3NzaC1yc2E...\necdsa-sha2-nistp256 AAAAE2VjZHNh..."}
                disabled={!canSetTargetHost}
                isError={Boolean(error)}
                className="min-h-24 font-mono text-xs"
              />
              <FieldError errors={[error]} />
              {!error && (
                <FieldDescription>
                  如果设置此项，同步操作仅在主机提供以下密钥之一时建立连接。请粘贴以下命令的输出 <code>ssh-keyscan &lt;host&gt;</code>.
                </FieldDescription>
              )}
            </Field>
          )}
        />
      )}
    </>
  );
};

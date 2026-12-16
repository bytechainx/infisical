import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { CopyButton, SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import { Spinner } from "@infisical/cipher/ui/spinner";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { z } from "zod";

import {
  getDynamicSecretProviderRuntimeMetadata,
  type TDynamicSecretLeaseOutput
} from "@app/components/dynamic-secrets/DynamicSecretProviderForm/runtimeMetadata";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

import { toMs } from "./dynamic-secret-leases";

import styles from "./dynamic-secret-actions.module.css";

export type LeaseRequest = { ttl?: string; config?: Record<string, unknown> };

export type LeaseResult = {
  expireAt: string;
  data: Record<string, unknown>;
};

export const LEASE_FORM_ID = "dynamic-secret-provision-lease-form";

function OutputFields({
  output,
  data
}: {
  output: Extract<TDynamicSecretLeaseOutput, { type: "fields" }>;
  data: Record<string, unknown>;
}) {
  return (
    <div className={styles.output}>
      {output.fields.map((field) => {
        const rawValue = data[field.key];
        if (field.isOptional && (rawValue === undefined || rawValue === null || rawValue === ""))
          return null;
        const value = field.format === "json" ? JSON.stringify(rawValue) : String(rawValue ?? "");
        return (
          <Field wide key={field.key} label={field.label}>
            <SecretValue value={value} label={field.label} />
          </Field>
        );
      })}
      {output.notice && (
        <Stack gap={8}>
          <SmallText muted>
            重要提示：请立即复制这些凭据。离开此视图后，您将无法再次查看它们。
          </SmallText>
          {output.notice === "one-time-delayed" && (
            <SmallText muted>
              凭据可能需要几分钟才能使用。
            </SmallText>
          )}
        </Stack>
      )}
    </div>
  );
}

function TotpOutput({
  totp,
  remainingSeconds,
  onRegenerate
}: {
  totp: string;
  remainingSeconds: number;
  onRegenerate: () => void;
}) {
  const [remainingTime, setRemainingTime] = useState(remainingSeconds);

  useEffect(() => {
    setRemainingTime(remainingSeconds);
    let remaining = remainingSeconds;
    const intervalId = window.setInterval(() => {
      remaining = Math.max(remaining - 1, 0);
      setRemainingTime(remaining);
      if (!remaining) window.clearInterval(intervalId);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [totp, remainingSeconds]);

  return (
    <div className={styles.output}>
      <Field wide label="基于时间的一次性密码">
        <SecretValue value={totp} label="基于时间的一次性密码" />
      </Field>
      <span className={styles.countdown} data-tone={remainingTime < 10 ? "bad" : undefined}>
        <Icon name="clock" size={16} />
        {remainingTime > 0
          ? `将在 ${remainingTime} ${remainingTime > 1 ? "seconds" : "second"} 后过期`
          : "已过期"}
      </span>
      {remainingTime === 0 && (
        <div>
          <Button onClick={onRegenerate}>重新生成</Button>
        </div>
      )}
    </div>
  );
}

const download = (filename: string, content: string) => {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

function SshOutput({
  data,
  firstPrincipal
}: {
  data: { PRIVATE_KEY: string; SIGNED_KEY: string };
  firstPrincipal: string;
}) {
  const chmodCommand = "chmod 600 key.pem";
  const sshCommand = `ssh -i key.pem -o CertificateFile=cert.pub ${firstPrincipal}@<hostname>`;
  return (
    <div className={styles.output}>
      {(
        [
          ["Private Key", data.PRIVATE_KEY, "key.pem", "Download private key"],
          ["Signed Certificate", data.SIGNED_KEY, "cert.pub", "Download signed certificate"]
        ] as const
      ).map(([label, value, filename, downloadLabel]) => (
        <Field wide key={label} label={label}>
          <Inline gap={8}>
            <div className={styles.grow}>
              <SecretValue value={value} label={label} />
            </div>
            <Tooltip content={`下载 ${filename}`}>
              <Button
                variant="outline"
                size="icon"
                iconOnly
                icon="download"
                aria-label={downloadLabel}
                onClick={() => download(filename, value)}
              />
            </Tooltip>
          </Inline>
        </Field>
      ))}
      {(
        [
          ["Set Private Key Permissions", chmodCommand, "Copy private key permissions command"],
          ["Connect to the Target Host", sshCommand, "Copy SSH connection command"]
        ] as const
      ).map(([label, command, copyLabel]) => (
        <Field wide key={label} label={label}>
          <Input
            value={command}
            readOnly
            mono
            trailing={<CopyButton value={command} label={copyLabel} iconOnly />}
          />
        </Field>
      ))}
      <SmallText muted>
        重要提示：请立即复制或下载这些凭据。离开此视图后，您将无法再次查看它们。
      </SmallText>
    </div>
  );
}

const ttlSchema = z
  .string()
  .refine((val) => (toMs(val) ?? 0) > 0, "TTL 必须为正数")
  .optional();

const formSchema = z.object({
  ttl: ttlSchema,
  namespace: z.string().optional(),
  principals: z.array(z.string().trim().min(1))
});

type TForm = z.infer<typeof formSchema>;

export function DynamicSecretLeaseProvision({
  provider,
  result,
  onProvision
}: {
  provider: DynamicSecretProviders;
  result?: LeaseResult;
  onProvision: (request: LeaseRequest) => void;
}) {
  const capabilities = getDynamicSecretProviderRuntimeMetadata(provider).leaseCapabilities;
  const { provisioner, fixedTtl, ttlDescription, output } = capabilities;
  const [principalInput, setPrincipalInput] = useState("");
  const schema =
    provisioner === "ssh"
      ? formSchema.extend({
          principals: z.array(z.string().trim().min(1)).min(1, "至少需要一个主体")
        })
      : formSchema;
  const { control, handleSubmit, setValue, watch } = useForm<TForm>({
    resolver: zodResolver(schema),
    defaultValues: { ttl: "1h", namespace: "", principals: [] }
  });
  const principals = watch("principals");

  const autoStarted = useRef(false);
  useEffect(() => {
    if (!capabilities.autoGenerate || autoStarted.current) return;
    autoStarted.current = true;
    onProvision({});
  }, [capabilities.autoGenerate, onProvision]);

  const addPrincipal = () => {
    const trimmed = principalInput.trim();
    if (trimmed && !principals.includes(trimmed))
      setValue("principals", [...principals, trimmed], { shouldValidate: true });
    setPrincipalInput("");
  };

  const submit = handleSubmit(({ ttl, namespace, principals: requested }) => {
    if (provisioner === "kubernetes")
      onProvision({ ttl, config: { namespace: namespace || undefined } });
    else if (provisioner === "ssh") onProvision({ ttl, config: { principals: requested } });
    else onProvision({ ttl });
  });

  const ttlFeedback = fixedTtl ? `This provider has a fixed TTL of ${fixedTtl}.` : ttlDescription;

  let body;
  if (!result && capabilities.autoGenerate) {
    body = (
      <div className={styles.loading}>
        <Spinner label="置备租约" />
      </div>
    );
  } else if (result && output.type === "totp") {
    body = (
      <TotpOutput
        totp={String(result.data.TOTP)}
        remainingSeconds={Number(result.data.TIME_REMAINING)}
        onRegenerate={() => onProvision({})}
      />
    );
  } else if (result && output.type === "ssh") {
    body = (
      <SshOutput
        data={result.data as { PRIVATE_KEY: string; SIGNED_KEY: string }}
        firstPrincipal={principals[0]}
      />
    );
  } else if (result && output.type === "fields") {
    body = <OutputFields output={output} data={result.data} />;
  } else {
    body = (
      <form id={LEASE_FORM_ID} noValidate onSubmit={submit}>
        <Stack gap={16}>
          {provisioner === "kubernetes" && (
            <Controller
              control={control}
              name="namespace"
              render={({ field, fieldState: { error } }) => (
                <Field
                  wide
                  label="命名空间"
                  description="默认使用第一个已配置的命名空间。"
                  error={error?.message}
                >
                  <Input {...field} invalid={Boolean(error)} />
                </Field>
              )}
            />
          )}
          {provisioner === "ssh" && (
            <Controller
              control={control}
              name="principals"
              render={({ fieldState: { error } }) => (
                <Stack gap={8}>
                  <Field
                    wide
                    label="主体"
                    description="要嵌入证书中的用户名。每个用户名都必须在允许列表中。"
                    error={error?.message}
                  >
                    <Inline gap={8}>
                      <div className={styles.grow}>
                        <Input
                          value={principalInput}
                          invalid={Boolean(error)}
                          placeholder="输入主体名称..."
                          onChange={(event) => setPrincipalInput(event.target.value)}
                          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                            if (event.key !== "Enter") return;
                            event.preventDefault();
                            addPrincipal();
                          }}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        icon="plus"
                        onClick={addPrincipal}
                        disabledReason={
                          principalInput.trim() ? undefined : "Enter a principal first"
                        }
                      >
                        添加
                      </Button>
                    </Inline>
                  </Field>
                  {principals.map((principal, index) => (
                    <Inline key={principal} gap={8}>
                      <div className={styles.grow}>
                        <Input value={principal} readOnly aria-label={`主体 ${principal}`} />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        iconOnly
                        icon="trash"
                        aria-label={`移除主体 ${principal}`}
                        onClick={() =>
                          setValue(
                            "principals",
                            principals.filter((_, itemIndex) => itemIndex !== index),
                            { shouldValidate: true }
                          )
                        }
                      />
                    </Inline>
                  ))}
                </Stack>
              )}
            />
          )}
          <Controller
            control={control}
            name="ttl"
            render={({ field, fieldState: { error } }) => (
              <Field
                wide
                label="默认有效期"
                description={provisioner === "default" ? ttlFeedback : undefined}
                error={error?.message}
              >
                <Input
                  {...field}
                  value={fixedTtl ?? field.value ?? ""}
                  disabled={Boolean(fixedTtl)}
                  invalid={Boolean(error)}
                />
              </Field>
            )}
          />
        </Stack>
      </form>
    );
  }

  return body;
}

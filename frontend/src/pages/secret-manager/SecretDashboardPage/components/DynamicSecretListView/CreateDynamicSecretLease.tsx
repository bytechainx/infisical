import { ReactNode, useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import FileSaver from "file-saver";
import { CheckIcon, Clock3Icon, CopyIcon, DownloadIcon, PlusIcon, Trash2Icon } from "lucide-react";
import ms from "ms";
import { z } from "zod";

import {
  dynamicSecretProviderRegistry,
  TDynamicSecretLeaseOutput
} from "@app/components/dynamic-secrets";
import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Button,
  DialogFooter,
  Field,
  FieldDescription,
  FieldFeedback,
  FieldLabel,
  IconButton,
  Input,
  SecretInput,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useTimedReset, useToggle } from "@app/hooks";
import { useCreateDynamicSecretLease } from "@app/hooks/api";
import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

const OutputDisplay = ({
  value,
  label,
  helperText,
  isVisible
}: {
  value: string;
  label: string;
  helperText?: ReactNode;
  isVisible?: boolean;
}) => {
  const inputId = useId();
  const [copyText, isCopying, setCopyText] = useTimedReset<string>({
    initialState: "Copy to clipboard"
  });

  return (
    <Field className="relative mb-4 last:mb-0">
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <div className="relative">
        <SecretInput
          id={inputId}
          isReadOnly
          isVisible={isVisible}
          value={value}
          aria-describedby={helperText ? `${inputId}-description` : undefined}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton
              aria-label={`复制 ${label}`}
              variant="ghost-muted"
              size="xs"
              className="absolute top-1 right-1"
              onClick={async () => {
                if (!(await copyToClipboardOrNotify(value))) return;
                setCopyText("Copied");
              }}
            >
              {isCopying ? <CheckIcon /> : <CopyIcon />}
            </IconButton>
          </TooltipTrigger>
          <TooltipContent>{copyText}</TooltipContent>
        </Tooltip>
      </div>
      {helperText && (
        <FieldDescription id={`${inputId}-description`}>{helperText}</FieldDescription>
      )}
    </Field>
  );
};

const TotpOutputDisplay = ({
  totp,
  remainingSeconds,
  triggerLeaseRegeneration
}: {
  totp: string;
  remainingSeconds: number;
  triggerLeaseRegeneration: (details: { ttl?: string }) => Promise<void>;
}) => {
  const [remainingTime, setRemainingTime] = useState(remainingSeconds);
  const [shouldShowRegenerate, setShouldShowRegenerate] = useToggle(false);

  useEffect(() => {
    setRemainingTime(remainingSeconds);
    setShouldShowRegenerate.off();

    // Set up countdown interval
    const intervalId = setInterval(() => {
      setRemainingTime((prevTime) => {
        if (prevTime <= 1) {
          clearInterval(intervalId);
          setShouldShowRegenerate.on();
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    // Cleanup interval on unmount or when totp changes
    return () => clearInterval(intervalId);
  }, [totp, remainingSeconds]);

  return (
    <div className="h-36">
      <OutputDisplay label="基于时间的一次性密码" value={totp} />
      {remainingTime > 0 ? (
        <div
          className={`flex items-center gap-1 text-sm ${
            remainingTime < 10 ? "text-danger" : "text-warning"
          } transition-colors duration-500`}
        >
          <Clock3Icon className="size-4" />
          <span>
            有效期 {remainingTime} {remainingTime > 1 ? "秒" : "秒"}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-1 text-sm text-danger">
          <Clock3Icon className="size-4" />
          已过期
        </div>
      )}
      {shouldShowRegenerate && (
        <Button className="mt-2" onClick={() => triggerLeaseRegeneration({})}>
          重新生成
        </Button>
      )}
    </div>
  );
};

const renderOutputForm = (
  output: TDynamicSecretLeaseOutput,
  data: unknown,
  triggerLeaseRegeneration: (details: { ttl?: string }) => Promise<void>
) => {
  if (output.type === "totp") {
    const { TOTP, TIME_REMAINING } = data as {
      TOTP: string;
      TIME_REMAINING: number;
    };

    return (
      <TotpOutputDisplay
        totp={TOTP}
        remainingSeconds={TIME_REMAINING}
        triggerLeaseRegeneration={triggerLeaseRegeneration}
      />
    );
  }

  if (output.type === "ssh") {
    throw new Error("SSH lease output must be rendered by the SSH provisioner.");
  }

  const values = data as Record<string, unknown>;

  return (
    <div>
      {output.fields.map((field) => {
        const rawValue = values[field.key];
        if (field.isOptional && (rawValue === undefined || rawValue === null || rawValue === "")) {
          return null;
        }

        const value = field.format === "json" ? JSON.stringify(rawValue) : String(rawValue ?? "");

        return (
          <OutputDisplay
            key={field.key}
            label={field.label}
            value={value}
            isVisible={field.format === "json"}
          />
        );
      })}
      {output.notice && (
        <div className="mt-2 space-y-2 text-xs text-muted">
          <p>
            重要提示：请立即复制这些凭据。关闭此对话框后，您将无法再次查看它们。
          </p>
          {output.notice === "one-time-delayed" && (
            <p className="font-medium">
              凭据可能需要几分钟才能使用。
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const kubernetesFormSchema = z.object({
  ttl: z
    .string()
    .refine((val) => ms(val) > 0, "TTL 必须为正数")
    .optional(),
  namespace: z.string().optional()
});

type TKubernetesForm = z.infer<typeof kubernetesFormSchema>;

export const CreateKubernetesDynamicSecretLease = ({
  onClose,
  projectSlug,
  dynamicSecretName,
  provider,
  secretPath,
  environment
}: Props) => {
  const {
    control,
    formState: { isSubmitting },
    handleSubmit
  } = useForm<TKubernetesForm>({
    resolver: zodResolver(kubernetesFormSchema),
    defaultValues: {
      ttl: "1h"
    }
  });

  const createDynamicSecretLease = useCreateDynamicSecretLease();

  const handleDynamicSecretLeaseCreate = async ({ ttl, namespace }: TKubernetesForm) => {
    if (createDynamicSecretLease.isPending) return;
    await createDynamicSecretLease.mutateAsync({
      environmentSlug: environment,
      projectSlug,
      path: secretPath,
      ttl,
      dynamicSecretName,
      config: {
        namespace: namespace || undefined
      },
      provider
    });

    createNotification({
      type: "success",
      text: "已成功租用动态密钥"
    });
  };

  const handleLeaseRegeneration = async (data: { ttl?: string }) => {
    handleDynamicSecretLeaseCreate(data);
  };

  const isOutputMode = Boolean(createDynamicSecretLease?.data);

  if (isOutputMode) {
    return renderOutputForm(
      dynamicSecretProviderRegistry.requireLeaseCapabilities(provider).output,
      createDynamicSecretLease.data?.data,
      handleLeaseRegeneration
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(handleDynamicSecretLeaseCreate)}>
      <Controller
        control={control}
        name="namespace"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="kubernetes-lease-namespace">命名空间</FieldLabel>
            <Input
              {...field}
              id="kubernetes-lease-namespace"
              isError={Boolean(error)}
              aria-describedby="kubernetes-lease-namespace-feedback"
            />
            <FieldFeedback
              id="kubernetes-lease-namespace-feedback"
              description="用于租用动态密钥的 Kubernetes 命名空间。如果省略，将使用第一个已配置的命名空间。"
              error={error?.message}
            />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="ttl"
        defaultValue="1h"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="kubernetes-lease-ttl">默认有效期</FieldLabel>
            <Input
              {...field}
              id="kubernetes-lease-ttl"
              isError={Boolean(error)}
              aria-describedby={error ? "kubernetes-lease-ttl-feedback" : undefined}
            />
            {error?.message && (
              <FieldFeedback id="kubernetes-lease-ttl-feedback" error={error.message} />
            )}
          </Field>
        )}
      />
      <DialogFooter>
        <Button variant="ghost" size="sm" onClick={onClose}>
          取消
        </Button>
        <Button type="submit" variant="project" size="sm" isPending={isSubmitting}>
          预配租约
        </Button>
      </DialogFooter>
    </form>
  );
};

const sshFormSchema = z.object({
  ttl: z
    .string()
    .refine((val) => ms(val) > 0, "TTL 必须为正数")
    .optional(),
  principals: z.array(z.string().trim().min(1)).min(1, "至少需要一个主体")
});

type TSshForm = z.infer<typeof sshFormSchema>;

const SshLeaseOutput = ({
  data,
  firstPrincipal
}: {
  data: { PRIVATE_KEY: string; SIGNED_KEY: string };
  firstPrincipal: string;
}) => {
  const [copyTextPrivateKey, isCopyingPrivateKey, setCopyTextPrivateKey] = useTimedReset<string>({
    initialState: "Copy to clipboard"
  });
  const [copyTextSignedKey, isCopyingSignedKey, setCopyTextSignedKey] = useTimedReset<string>({
    initialState: "Copy to clipboard"
  });

  const downloadTxtFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    FileSaver.saveAs(blob, filename);
  };

  const chmodCommand = "chmod 600 key.pem";
  const sshCommand = `ssh -i key.pem -o CertificateFile=cert.pub ${firstPrincipal}@<hostname>`;

  const copyCommand = async (cmd: string) => {
    if (!(await copyToClipboardOrNotify(cmd))) return;
    createNotification({ text: "命令已复制到剪贴板", type: "info" });
  };

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor="ssh-lease-private-key">私钥</FieldLabel>
          <div className="flex gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label="复制私钥"
                  variant="ghost-muted"
                  size="xs"
                  onClick={async () => {
                    if (!(await copyToClipboardOrNotify(data.PRIVATE_KEY))) return;
                    setCopyTextPrivateKey("Copied");
                  }}
                >
                  {isCopyingPrivateKey ? <CheckIcon /> : <CopyIcon />}
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>{copyTextPrivateKey}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label="下载私钥"
                  variant="ghost-muted"
                  size="xs"
                  onClick={() => downloadTxtFile("key.pem", data.PRIVATE_KEY)}
                >
                  <DownloadIcon />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>下载 key.pem</TooltipContent>
            </Tooltip>
          </div>
        </div>
        <SecretInput id="ssh-lease-private-key" isReadOnly value={data.PRIVATE_KEY} />
      </Field>
      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor="ssh-lease-signed-certificate">已签名证书</FieldLabel>
          <div className="flex gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label="复制已签名证书"
                  variant="ghost-muted"
                  size="xs"
                  onClick={async () => {
                    if (!(await copyToClipboardOrNotify(data.SIGNED_KEY))) return;
                    setCopyTextSignedKey("Copied");
                  }}
                >
                  {isCopyingSignedKey ? <CheckIcon /> : <CopyIcon />}
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>{copyTextSignedKey}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label="下载已签名证书"
                  variant="ghost-muted"
                  size="xs"
                  onClick={() => downloadTxtFile("cert.pub", data.SIGNED_KEY)}
                >
                  <DownloadIcon />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>下载 cert.pub</TooltipContent>
            </Tooltip>
          </div>
        </div>
        <SecretInput
          id="ssh-lease-signed-certificate"
          isReadOnly
          isVisible
          value={data.SIGNED_KEY}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="ssh-lease-chmod-command">设置私钥权限</FieldLabel>
        <div className="flex gap-2">
          <Input id="ssh-lease-chmod-command" value={chmodCommand} readOnly />
          <IconButton
            aria-label="复制私钥权限命令"
            variant="outline"
            onClick={() => copyCommand(chmodCommand)}
          >
            <CopyIcon />
          </IconButton>
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="ssh-lease-connect-command">连接到目标主机</FieldLabel>
        <div className="flex gap-2">
          <Input id="ssh-lease-connect-command" value={sshCommand} readOnly />
          <IconButton
            aria-label="复制 SSH 连接命令"
            variant="outline"
            onClick={() => copyCommand(sshCommand)}
          >
            <CopyIcon />
          </IconButton>
        </div>
      </Field>
      <p className="text-xs text-muted">
        重要提示：请立即复制或下载这些凭据。关闭此对话框后，您将无法再次查看它们。
      </p>
    </div>
  );
};

export const CreateSshDynamicSecretLease = ({
  onClose,
  projectSlug,
  dynamicSecretName,
  provider,
  secretPath,
  environment
}: Props) => {
  const {
    control,
    formState: { isSubmitting },
    handleSubmit,
    setValue,
    watch
  } = useForm<TSshForm>({
    resolver: zodResolver(sshFormSchema),
    defaultValues: {
      ttl: "1h",
      principals: []
    }
  });

  const [principalInput, setPrincipalInput] = useState("");
  const createDynamicSecretLease = useCreateDynamicSecretLease();
  const principals = watch("principals");

  const handleAddPrincipal = () => {
    const trimmed = principalInput.trim();
    if (trimmed && !principals.includes(trimmed)) {
      setValue("principals", [...principals, trimmed], { shouldValidate: true });
    }
    setPrincipalInput("");
  };

  const handleRemovePrincipal = (idx: number) => {
    setValue(
      "principals",
      principals.filter((_: string, i: number) => i !== idx),
      { shouldValidate: true }
    );
  };

  const handleDynamicSecretLeaseCreate = async ({ ttl, principals: reqPrincipals }: TSshForm) => {
    if (createDynamicSecretLease.isPending) return;
    await createDynamicSecretLease.mutateAsync({
      environmentSlug: environment,
      projectSlug,
      path: secretPath,
      ttl,
      dynamicSecretName,
      config: {
        principals: reqPrincipals
      },
      provider
    });

    createNotification({
      type: "success",
      text: "已成功租用动态密钥"
    });
  };

  const isOutputMode = Boolean(createDynamicSecretLease?.data);

  if (isOutputMode) {
    return (
      <SshLeaseOutput
        data={createDynamicSecretLease.data?.data as { PRIVATE_KEY: string; SIGNED_KEY: string }}
        firstPrincipal={principals[0]}
      />
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(handleDynamicSecretLeaseCreate)}>
      <Controller
        control={control}
        name="principals"
        render={({ fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="ssh-lease-principal">主体</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="ssh-lease-principal"
                value={principalInput}
                isError={Boolean(error)}
                aria-describedby="ssh-lease-principals-feedback"
                onChange={(event) => setPrincipalInput(event.target.value)}
                placeholder="输入主体名称..."
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleAddPrincipal();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleAddPrincipal}
                isDisabled={!principalInput.trim()}
              >
                <PlusIcon /> 添加
              </Button>
            </div>
            <FieldFeedback
              id="ssh-lease-principals-feedback"
              description="要嵌入证书中的用户名。每个主体都必须在允许列表中。"
              error={error?.message}
            />
            {principals.length > 0 && (
              <div className="flex flex-col gap-2">
                {principals.map((principal: string, idx: number) => (
                  <div key={principal} className="flex gap-2">
                    <Input value={principal} readOnly aria-label={`主体 ${principal}`} />
                    <IconButton
                      type="button"
                      variant="outline"
                      aria-label={`移除主体 ${principal}`}
                      onClick={() => handleRemovePrincipal(idx)}
                    >
                      <Trash2Icon />
                    </IconButton>
                  </div>
                ))}
              </div>
            )}
          </Field>
        )}
      />
      <Controller
        control={control}
        name="ttl"
        defaultValue="1h"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="ssh-lease-ttl">默认有效期</FieldLabel>
            <Input
              {...field}
              id="ssh-lease-ttl"
              isError={Boolean(error)}
              aria-describedby={error ? "ssh-lease-ttl-error" : undefined}
            />
            {error?.message && <FieldFeedback id="ssh-lease-ttl-error" error={error.message} />}
          </Field>
        )}
      />
      <DialogFooter>
        <Button variant="ghost" size="sm" onClick={onClose}>
          取消
        </Button>
        <Button type="submit" variant="project" size="sm" isPending={isSubmitting}>
          预配租约
        </Button>
      </DialogFooter>
    </form>
  );
};

const formSchema = z.object({
  ttl: z
    .string()
    .refine((val) => ms(val) > 0, "TTL 必须为正数")
    .optional()
});

type TForm = z.infer<typeof formSchema>;

type Props = {
  onClose: () => void;
  dynamicSecretName: string;
  provider: DynamicSecretProviders;
  projectSlug: string;
  environment: string;
  secretPath: string;
};

export const CreateDynamicSecretLease = ({
  onClose,
  projectSlug,
  dynamicSecretName,
  provider,
  secretPath,
  environment
}: Props) => {
  const leaseCapabilities = dynamicSecretProviderRegistry.requireLeaseCapabilities(provider);
  const {
    control,
    formState: { isSubmitting },
    handleSubmit
  } = useForm<TForm>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ttl: "1h"
    }
  });
  const [isPreloading, setIsPreloading] = useToggle(Boolean(leaseCapabilities.autoGenerate));

  const createDynamicSecretLease = useCreateDynamicSecretLease();

  const handleDynamicSecretLeaseCreate = async ({ ttl }: TForm) => {
    if (createDynamicSecretLease.isPending) return;
    await createDynamicSecretLease.mutateAsync({
      environmentSlug: environment,
      projectSlug,
      path: secretPath,
      ttl,
      dynamicSecretName,
      provider
    });

    createNotification({
      type: "success",
      text: "已成功租用动态密钥"
    });

    setIsPreloading.off();
  };

  const handleLeaseRegeneration = async (data: { ttl?: string }) => {
    setIsPreloading.on();
    handleDynamicSecretLeaseCreate(data);
  };

  useEffect(() => {
    if (leaseCapabilities.autoGenerate) {
      handleDynamicSecretLeaseCreate({});
    }
  }, [provider]);

  if (leaseCapabilities.provisioner === "kubernetes") {
    return (
      <CreateKubernetesDynamicSecretLease
        onClose={onClose}
        projectSlug={projectSlug}
        dynamicSecretName={dynamicSecretName}
        provider={provider}
        secretPath={secretPath}
        environment={environment}
      />
    );
  }

  if (leaseCapabilities.provisioner === "ssh") {
    return (
      <CreateSshDynamicSecretLease
        onClose={onClose}
        projectSlug={projectSlug}
        dynamicSecretName={dynamicSecretName}
        provider={provider}
        secretPath={secretPath}
        environment={environment}
      />
    );
  }

  const isOutputMode = Boolean(createDynamicSecretLease?.data);

  if (isPreloading) {
    return <Spinner className="mx-auto my-12" label="置备租约" />;
  }

  const { fixedTtl, ttlDescription } = leaseCapabilities;
  const ttlFeedback = fixedTtl ? `This provider has a fixed TTL of ${fixedTtl}.` : ttlDescription;

  if (isOutputMode) {
    return renderOutputForm(
      leaseCapabilities.output,
      createDynamicSecretLease.data?.data,
      handleLeaseRegeneration
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit(handleDynamicSecretLeaseCreate)}>
      <Controller
        control={control}
        name="ttl"
        defaultValue="1h"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor="dynamic-secret-lease-ttl">默认有效期</FieldLabel>
            <Input
              {...field}
              id="dynamic-secret-lease-ttl"
              disabled={Boolean(fixedTtl)}
              isError={Boolean(error)}
              aria-describedby={
                ttlFeedback || error?.message ? "dynamic-secret-lease-ttl-feedback" : undefined
              }
            />
            {(ttlFeedback || error?.message) && (
              <FieldFeedback
                id="dynamic-secret-lease-ttl-feedback"
                description={ttlFeedback}
                error={error?.message}
              />
            )}
          </Field>
        )}
      />
      <DialogFooter>
        <Button variant="ghost" size="sm" onClick={onClose}>
          取消
        </Button>
        <Button type="submit" variant="project" size="sm" isPending={isSubmitting}>
          预配租约
        </Button>
      </DialogFooter>
    </form>
  );
};

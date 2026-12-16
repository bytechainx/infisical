import { useCallback, useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { faCheck, faCopy, faDownload } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import {
  AlertTriangleIcon,
  EyeIcon,
  EyeOffIcon,
  FileKeyIcon,
  FileTextIcon,
  Plus,
  RotateCwIcon,
  TriangleAlertIcon
} from "lucide-react";
import { z } from "zod";

import { useConnectionCreation } from "@app/components/app-connections/useConnectionCreation";
import {
  CertificateEnrollmentUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CodeBlock,
  Combobox,
  DiscardChangesAlertDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FileDropzone,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { ProjectPermissionAppConnectionActions } from "@app/context/ProjectPermissionContext/types";
import { downloadFile } from "@app/helpers/download";
import { isInfisicalCloud } from "@app/helpers/platform";
import { bytesToBase64 } from "@app/helpers/string";
import { useDebounce, useDiscardChangesGuard, useToggle } from "@app/hooks";
import { useListAvailableAppConnections } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { useLdapConnectionListGroups } from "@app/hooks/api/appConnections/ldap";
import { isScepRaCaSigningSupported } from "@app/hooks/api/ca/capabilities";
import { CaType } from "@app/hooks/api/ca/enums";
import { enrollmentTypeToNameMap } from "@app/hooks/api/certificates/constants";
import {
  useGetMicrosoftAutoenrollmentServicePrincipal,
  useGetPkiApplicationEnrollment
} from "@app/hooks/api/pkiApplications";
import {
  useClearPkiApplicationAcmeEnrollment,
  useClearPkiApplicationApiEnrollment,
  useClearPkiApplicationEstEnrollment,
  useClearPkiApplicationMicrosoftAutoenrollmentEnrollment,
  useReenrollPkiApplicationMicrosoftAutoenrollmentComputers,
  useClearPkiApplicationScepEnrollment,
  useRevealPkiApplicationAcmeEabSecret,
  useRotatePkiApplicationAcmeEabSecret,
  useSetPkiApplicationAcmeEnrollment,
  useSetPkiApplicationApiEnrollment,
  useSetPkiApplicationEstEnrollment,
  useSetPkiApplicationMicrosoftAutoenrollmentEnrollment,
  useSetPkiApplicationScepEnrollment
} from "@app/hooks/api/pkiApplications/mutations";
import {
  MicrosoftAutoenrollmentChannelBindingStatus,
  ScepChallengeType,
  TMicrosoftAutoenrollmentEnrollment,
  TMicrosoftAutoenrollmentGroup,
  TMicrosoftAutoenrollmentOtherProfile,
  TPkiApplicationProfile
} from "@app/hooks/api/pkiApplications/types";

import { PkiDocsUrls } from "../../pki-docs-urls";

const COPY_RESET_MS = 1000;

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  profile: TPkiApplicationProfile | null;
  initialMethod?: EnrollmentMethod;
};

const SectionCard = ({
  title,
  actions,
  children,
  className
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <Card className={className}>
    <CardHeader>
      <CardTitle role="heading" aria-level={3}>
        {title}
      </CardTitle>
      {actions ? <CardAction className="flex items-center gap-2">{actions}</CardAction> : null}
    </CardHeader>
    <CardContent className="space-y-4">{children}</CardContent>
  </Card>
);

const CopyableField = ({
  label,
  value,
  helper
}: {
  label: string;
  value: string;
  helper?: React.ReactNode;
}) => {
  const [copied, setCopied] = useToggle(false);
  return (
    <div>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <InputGroup>
        <InputGroupInput value={value} readOnly className="font-mono text-xs" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label={`复制 ${label || "value"}`}
            onClick={async () => {
              if (!(await copyToClipboardOrNotify(value))) return;
              setCopied.on();
              setTimeout(() => setCopied.off(), COPY_RESET_MS);
            }}
          >
            <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {helper ? <p className="mt-1 text-xs text-accent">{helper}</p> : null}
    </div>
  );
};

const ConfirmActionButton = ({
  label,
  title,
  description,
  confirmLabel,
  confirmVariant,
  triggerSize,
  onConfirmed,
  isPending,
  isDisabled = false
}: {
  label: string;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  confirmVariant: "project" | "danger";
  triggerSize?: React.ComponentProps<typeof Button>["size"];
  onConfirmed: () => Promise<void>;
  isPending: boolean;
  isDisabled?: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const isActionPending = isPending || isConfirming;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={triggerSize}
        onClick={() => setIsOpen(true)}
        isDisabled={isActionPending || isDisabled}
      >
        {label}
      </Button>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen} isPending={isActionPending}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <AlertTriangleIcon className="text-warning" />
            </AlertDialogMedia>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isActionPending}>取消</AlertDialogCancel>
            <Button
              type="button"
              variant={confirmVariant}
              isPending={isActionPending}
              isDisabled={isActionPending}
              onClick={async () => {
                if (isActionPending) return;
                setIsConfirming(true);
                try {
                  await onConfirmed();
                  setIsOpen(false);
                } catch {
                  // oxlint-disable-next-line no-useless-return
                  return;
                } finally {
                  setIsConfirming(false);
                }
              }}
            >
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const DisableEnrollmentButton = ({
  method,
  consequence,
  onConfirmed,
  isPending
}: {
  method: "API" | "EST" | "ACME" | "SCEP" | "Microsoft Autoenrollment";
  consequence?: string;
  onConfirmed: () => Promise<void>;
  isPending: boolean;
}) => (
  <ConfirmActionButton
    label="禁用"
    title={`为此配置文件禁用 ${method === "Microsoft Autoenrollment" ? method : `${method} enrollment`}？`}
    description={`通过此应用针对此配置文件使用 ${method} 的客户端将无法再请求证书。${consequence ? ` ${consequence}` : ""}`}
    confirmLabel="Disable Enrollment"
    confirmVariant="danger"
    onConfirmed={onConfirmed}
    isPending={isPending}
  />
);

type ApiForm = { autoRenew: boolean; renewBeforeDays: number | null };

const handleOptionalIntChange =
  (onChange: (next: number | null) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.trim();
    if (raw === "") {
      onChange(null);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    onChange(Number.isNaN(parsed) ? null : parsed);
  };

const ApiPanel = ({
  applicationId,
  profileId,
  enabled,
  initial,
  onCancelPending,
  onDirtyChange,
  onPendingChange
}: {
  applicationId: string;
  profileId: string;
  enabled: boolean;
  onCancelPending: () => void;
  onDirtyChange: (method: EnrollmentMethod, isDirty: boolean) => void;
  onPendingChange: (method: EnrollmentMethod, isPending: boolean) => void;
  initial: { autoRenew: boolean; renewBeforeDays: number | null } | null;
}) => {
  const setMutation = useSetPkiApplicationApiEnrollment();
  const clearMutation = useClearPkiApplicationApiEnrollment();
  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { isDirty, isSubmitting }
  } = useForm<ApiForm>({
    defaultValues: {
      autoRenew: initial?.autoRenew ?? false,
      renewBeforeDays: initial?.renewBeforeDays ?? null
    }
  });

  useEffect(() => {
    reset({
      autoRenew: initial?.autoRenew ?? false,
      renewBeforeDays: initial?.renewBeforeDays ?? null
    });
  }, [initial?.autoRenew, initial?.renewBeforeDays, reset]);

  const autoRenew = watch("autoRenew");

  const isPending = setMutation.isPending || clearMutation.isPending || isSubmitting;
  useEffect(() => {
    onDirtyChange("api", isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onPendingChange("api", isPending);
  }, [isPending, onPendingChange]);
  useEffect(
    () => () => {
      onDirtyChange("api", false);
      onPendingChange("api", false);
    },
    [onDirtyChange, onPendingChange]
  );

  const onSave = handleSubmit(async (values) => {
    if (setMutation.isPending || clearMutation.isPending) return;
    await setMutation.mutateAsync({
      applicationId,
      profileId,
      autoRenew: values.autoRenew,
      renewBeforeDays: values.autoRenew ? (values.renewBeforeDays ?? undefined) : undefined
    });
    reset(values);
    createNotification({ type: "success", text: "API 注册已保存" });
  });

  const onDisable = async () => {
    await clearMutation.mutateAsync({ applicationId, profileId });

    createNotification({ type: "success", text: "API 注册已禁用" });
  };

  const apiEndpointUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1/cert-manager/certificates`
      : "/api/v1/cert-manager/certificates";

  return (
    <form className="contents" onSubmit={(event) => onSave(event).catch(() => undefined)}>
      <fieldset
        disabled={isPending}
        className="min-h-0 thin-scrollbar flex-1 space-y-5 overflow-y-auto p-4"
      >
        <SectionCard title="端点">
          <CopyableField
            label="API 端点 URL"
            value={apiEndpointUrl}
            helper={
              <>
                使用以下内容向此端点发送 POST 请求 <code className="font-mono">applicationId</code>,{" "}
                <code className="font-mono">profileId</code>，以及一个{" "}
                <code className="font-mono">attributes</code> 对象（commonName、ttl 等）以签发证书。{" "}
                <a
                  href="https://infisical.com/docs/api-reference/endpoints/certificates/create-certificate"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-project"
                >
                  查看 API 参考
                </a>
              </>
            }
          />
        </SectionCard>
        <SectionCard title="续期">
          <Controller
            control={control}
            name="autoRenew"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label>自动续期</Label>
                  <FieldDescription>
                    在通过此证书配置文件签发的证书到期前自动续期。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  variant="project"
                  id="api-auto-renew"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
          {autoRenew && (
            <Controller
              control={control}
              name="renewBeforeDays"
              rules={{
                validate: (value) =>
                  value === null || (value >= 1 && value <= 365) || "Must be between 1 and 365"
              }}
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel>提前续期（天）</FieldLabel>
                  <FieldContent>
                    <Input
                      ref={field.ref}
                      name={field.name}
                      onBlur={field.onBlur}
                      type="number"
                      inputMode="numeric"
                      value={field.value ?? ""}
                      onChange={handleOptionalIntChange(field.onChange)}
                      placeholder="30"
                      isError={Boolean(error)}
                    />
                  </FieldContent>
                  {error ? (
                    <FieldError>{error.message ?? "必须在 1 到 365 之间"}</FieldError>
                  ) : null}
                  <FieldDescription>
                    在到期前多少天触发续期。
                  </FieldDescription>
                </Field>
              )}
            />
          )}
        </SectionCard>
      </fieldset>
      <SheetFooter className="justify-end border-t">
        {enabled && (
          <DisableEnrollmentButton method="API" onConfirmed={onDisable} isPending={isPending} />
        )}
        <Button type="button" variant="ghost" onClick={onCancelPending} isDisabled={isPending}>
          取消
        </Button>
        <Button
          type="submit"
          variant="project"
          isPending={setMutation.isPending || isSubmitting}
          isDisabled={isPending}
        >
          {enabled ? "保存" : "启用"}
        </Button>
      </SheetFooter>
    </form>
  );
};

type EstForm = { passphrase: string; disableBootstrapCaValidation: boolean; caChain?: string };

const EstPanel = ({
  applicationId,
  profileId,
  enabled,
  initial,
  onCancelPending,
  onDirtyChange,
  onPendingChange
}: {
  applicationId: string;
  profileId: string;
  enabled: boolean;
  onCancelPending: () => void;
  onDirtyChange: (method: EnrollmentMethod, isDirty: boolean) => void;
  onPendingChange: (method: EnrollmentMethod, isPending: boolean) => void;
  initial: { disableBootstrapCaValidation: boolean; estEndpointUrl: string } | null;
}) => {
  const setMutation = useSetPkiApplicationEstEnrollment();
  const clearMutation = useClearPkiApplicationEstEnrollment();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting }
  } = useForm<EstForm>({
    defaultValues: {
      passphrase: "",
      disableBootstrapCaValidation: initial?.disableBootstrapCaValidation ?? false,
      caChain: ""
    }
  });

  useEffect(() => {
    reset({
      passphrase: "",
      disableBootstrapCaValidation: initial?.disableBootstrapCaValidation ?? false,
      caChain: ""
    });
  }, [initial?.disableBootstrapCaValidation, reset]);

  const isPending = setMutation.isPending || clearMutation.isPending || isSubmitting;
  useEffect(() => {
    onDirtyChange("est", isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onPendingChange("est", isPending);
  }, [isPending, onPendingChange]);
  useEffect(
    () => () => {
      onDirtyChange("est", false);
      onPendingChange("est", false);
    },
    [onDirtyChange, onPendingChange]
  );

  const onSave = handleSubmit(async (values) => {
    if (setMutation.isPending || clearMutation.isPending) return;
    await setMutation.mutateAsync({
      applicationId,
      profileId,
      passphrase: values.passphrase,
      disableBootstrapCaValidation: values.disableBootstrapCaValidation,
      caChain: values.caChain || undefined
    });
    reset({
      passphrase: "",
      disableBootstrapCaValidation: values.disableBootstrapCaValidation,
      caChain: values.caChain
    });
    createNotification({ type: "success", text: "已保存 EST 注册" });
  });

  const onDisable = async () => {
    await clearMutation.mutateAsync({ applicationId, profileId });

    createNotification({ type: "success", text: "已禁用 EST 注册" });
  };

  return (
    <form className="contents" onSubmit={(event) => onSave(event).catch(() => undefined)}>
      <fieldset
        disabled={isPending}
        className="min-h-0 thin-scrollbar flex-1 space-y-5 overflow-y-auto p-4"
      >
        {enabled && initial?.estEndpointUrl ? (
          <SectionCard title="端点">
            <CopyableField
              label="EST 端点基础 URL"
              value={initial.estEndpointUrl}
              helper={
                <>
                  追加 <code className="font-mono">/simpleenroll</code>,{" "}
                  <code className="font-mono">/simplereenroll</code>，或{" "}
                  <code className="font-mono">/cacerts</code> 具体取决于操作。
                </>
              }
            />
          </SectionCard>
        ) : null}
        <SectionCard title="认证">
          <Controller
            control={control}
            name="passphrase"
            rules={{ required: !enabled, minLength: 8 }}
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>{enabled ? "新密码短语" : "密码短语"}</FieldLabel>
                <FieldContent>
                  <Input
                    type="password"
                    {...field}
                    placeholder="••••••••"
                    isError={Boolean(error)}
                  />
                </FieldContent>
                <FieldDescription>
                  {enabled
                    ? "留空以保留当前密码短语。"
                    : "至少 8 个字符。EST 客户端使用此密码短语进行身份验证。"}
                </FieldDescription>
                {error ? <FieldError>至少 8 个字符</FieldError> : null}
              </Field>
            )}
          />
          <Controller
            control={control}
            name="caChain"
            render={({ field }) => (
              <Field>
                <FieldLabel>CA 证书链（可选）</FieldLabel>
                <FieldContent>
                  <TextArea
                    {...field}
                    rows={4}
                    placeholder={
                      "-----BEGIN CERTIFICATE-----\nMIIDdzCCAl+gAwIBAgIUJrK4...\n-----END CERTIFICATE-----"
                    }
                    className="font-mono text-xs"
                  />
                </FieldContent>
                <FieldDescription>EST 端点返回的 PEM 编码证书链。</FieldDescription>
              </Field>
            )}
          />
        </SectionCard>
        <SectionCard title="高级选项">
          <Controller
            control={control}
            name="disableBootstrapCaValidation"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label>禁用引导 CA 验证</Label>
                  <FieldDescription>
                    允许 EST 客户端在注册期间跳过服务器证书验证。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  variant="project"
                  id="est-disable-bootstrap"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
        </SectionCard>
      </fieldset>
      <SheetFooter className="justify-end border-t">
        {enabled && (
          <DisableEnrollmentButton method="EST" onConfirmed={onDisable} isPending={isPending} />
        )}
        <Button type="button" variant="ghost" onClick={onCancelPending} isDisabled={isPending}>
          取消
        </Button>
        <Button
          type="submit"
          variant="project"
          isPending={setMutation.isPending || isSubmitting}
          isDisabled={isPending}
        >
          {enabled ? "保存" : "启用"}
        </Button>
      </SheetFooter>
    </form>
  );
};

type AcmeForm = { skipDnsOwnershipVerification: boolean; skipEabBinding: boolean };

const AcmePanel = ({
  applicationId,
  profileId,
  enabled,
  initial,
  onCancelPending,
  onDirtyChange,
  onPendingChange
}: {
  applicationId: string;
  profileId: string;
  enabled: boolean;
  onCancelPending: () => void;
  onDirtyChange: (method: EnrollmentMethod, isDirty: boolean) => void;
  onPendingChange: (method: EnrollmentMethod, isPending: boolean) => void;
  initial: {
    skipDnsOwnershipVerification: boolean;
    skipEabBinding: boolean;
    directoryUrl: string;
  } | null;
}) => {
  const setMutation = useSetPkiApplicationAcmeEnrollment();
  const clearMutation = useClearPkiApplicationAcmeEnrollment();
  const revealMutation = useRevealPkiApplicationAcmeEabSecret();
  const rotateMutation = useRotatePkiApplicationAcmeEabSecret();
  const [credentials, setCredentials] = useState<{ eabKid: string; eabSecret: string } | null>(
    null
  );
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { isDirty, isSubmitting }
  } = useForm<AcmeForm>({
    defaultValues: {
      skipDnsOwnershipVerification: initial?.skipDnsOwnershipVerification ?? false,
      skipEabBinding: initial?.skipEabBinding ?? false
    }
  });

  useEffect(() => {
    reset({
      skipDnsOwnershipVerification: initial?.skipDnsOwnershipVerification ?? false,
      skipEabBinding: initial?.skipEabBinding ?? false
    });
  }, [initial?.skipDnsOwnershipVerification, initial?.skipEabBinding, reset]);

  const skipDns = watch("skipDnsOwnershipVerification");
  const skipEab = watch("skipEabBinding");

  const isPending =
    setMutation.isPending ||
    clearMutation.isPending ||
    isSubmitting ||
    revealMutation.isPending ||
    rotateMutation.isPending;
  useEffect(() => {
    onDirtyChange("acme", isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onPendingChange("acme", isPending);
  }, [isPending, onPendingChange]);
  useEffect(
    () => () => {
      onDirtyChange("acme", false);
      onPendingChange("acme", false);
    },
    [onDirtyChange, onPendingChange]
  );

  const onSave = handleSubmit(async (values) => {
    if (
      setMutation.isPending ||
      clearMutation.isPending ||
      revealMutation.isPending ||
      rotateMutation.isPending
    )
      return;
    if (values.skipDnsOwnershipVerification && values.skipEabBinding) {
      createNotification({
        type: "error",
        text: "以下选项最多只能选择一项：跳过 DNS 所有权验证、跳过 EAB 绑定。"
      });
      return;
    }
    await setMutation.mutateAsync({ applicationId, profileId, ...values });
    reset(values);
    createNotification({ type: "success", text: "ACME 注册已保存" });
  });

  const onDisable = async () => {
    await clearMutation.mutateAsync({ applicationId, profileId });
    setCredentials(null);
    createNotification({ type: "success", text: "ACME 注册已禁用" });
  };

  const onReveal = async () => {
    if (credentials) {
      setCredentials(null);
      return;
    }
    const data = await revealMutation.mutateAsync({ applicationId, profileId });
    setCredentials({ eabKid: data.eabKid, eabSecret: data.eabSecret });
  };

  const onRotate = async () => {
    await rotateMutation.mutateAsync({ applicationId, profileId });
    const data = await revealMutation.mutateAsync({ applicationId, profileId });
    setCredentials({ eabKid: data.eabKid, eabSecret: data.eabSecret });
    createNotification({ type: "success", text: "ACME EAB 密钥已轮换" });
  };

  return (
    <form className="contents" onSubmit={(event) => onSave(event).catch(() => undefined)}>
      <fieldset
        disabled={isPending}
        className="min-h-0 thin-scrollbar flex-1 space-y-5 overflow-y-auto p-4"
      >
        {enabled && initial?.directoryUrl ? (
          <SectionCard title="端点">
            <CopyableField
              label="ACME 目录 URL"
              value={initial.directoryUrl}
              helper="Point your ACME client at this URL to register an account."
            />
          </SectionCard>
        ) : null}
        {enabled && (
          <SectionCard
            title="EAB 凭据"
            actions={
              <>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onReveal().catch(() => undefined)}
                  isPending={revealMutation.isPending}
                >
                  {credentials ? <EyeOffIcon /> : <EyeIcon />}
                  {credentials ? "隐藏" : "显示"}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onRotate().catch(() => undefined)}
                  isPending={rotateMutation.isPending}
                >
                  <RotateCwIcon />
                  轮换
                </Button>
              </>
            }
          >
            {credentials ? (
              <>
                <CopyableField label="EAB KID" value={credentials.eabKid} />
                <CopyableField
                  label="EAB 密钥"
                  value={credentials.eabSecret}
                  helper="External Account Binding key + secret used by ACME clients to register against this profile."
                />
              </>
            ) : (
              <p className="text-xs text-accent">
                EAB 凭据默认处于隐藏状态。请显示凭据以复制到您的 ACME 客户端。
              </p>
            )}
          </SectionCard>
        )}
        <SectionCard title="高级选项">
          <Controller
            control={control}
            name="skipDnsOwnershipVerification"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label>跳过 DNS 所有权验证</Label>
                  <FieldDescription>
                    在注册期间跳过 DNS-01 / HTTP-01 质询校验。
                  </FieldDescription>
                </FieldContent>
                {skipEab ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* span wrapper lets the tooltip listen for hover on a disabled control */}
                      <span className="inline-flex">
                        <Toggle
                          variant="project"
                          id="acme-skip-dns"
                          checked={field.value}
                          onCheckedChange={(v) => {
                            field.onChange(v);
                            if (v) setValue("skipEabBinding", false);
                          }}
                          disabled
                        />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      一次只能启用其中一项。请先禁用“跳过 EAB 绑定”。
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Toggle
                    variant="project"
                    id="acme-skip-dns"
                    checked={field.value}
                    onCheckedChange={(v) => {
                      field.onChange(v);
                      if (v) setValue("skipEabBinding", false);
                    }}
                  />
                )}
              </Field>
            )}
          />
          <Controller
            control={control}
            name="skipEabBinding"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label>跳过 EAB 绑定</Label>
                  <FieldDescription>
                    允许 ACME 账户在未提供 EAB 密钥的情况下注册。
                  </FieldDescription>
                </FieldContent>
                {skipDns ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex">
                        <Toggle
                          variant="project"
                          id="acme-skip-eab"
                          checked={field.value}
                          onCheckedChange={(v) => {
                            field.onChange(v);
                            if (v) setValue("skipDnsOwnershipVerification", false);
                          }}
                          disabled
                        />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      一次只能启用其中一项。请先禁用“跳过 DNS 所有权验证”。
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Toggle
                    variant="project"
                    id="acme-skip-eab"
                    checked={field.value}
                    onCheckedChange={(v) => {
                      field.onChange(v);
                      if (v) setValue("skipDnsOwnershipVerification", false);
                    }}
                  />
                )}
              </Field>
            )}
          />
        </SectionCard>
      </fieldset>
      <SheetFooter className="justify-end border-t">
        {enabled && (
          <DisableEnrollmentButton
            method="ACME"
            consequence="They can't answer challenges or finalize orders already in progress either. An order that was already finalized can still finish, and certificates already issued can still be downloaded. If you enable ACME enrollment again, registered clients can order again. Enabling it creates new EAB credentials, so new clients need the new EAB KID and EAB Secret unless Skip EAB binding is on."
            onConfirmed={onDisable}
            isPending={isPending}
          />
        )}
        <Button type="button" variant="ghost" onClick={onCancelPending} isDisabled={isPending}>
          取消
        </Button>
        <Button
          type="submit"
          variant="project"
          isPending={setMutation.isPending || isSubmitting}
          isDisabled={isPending}
        >
          {enabled ? "保存" : "启用"}
        </Button>
      </SheetFooter>
    </form>
  );
};

const ScepPanel = ({
  applicationId,
  profileId,
  profileSlug,
  enabled,
  caType,
  initial,
  onCancelPending,
  onDirtyChange,
  onPendingChange
}: {
  applicationId: string;
  profileId: string;
  profileSlug: string;
  enabled: boolean;
  caType: CaType;
  onCancelPending: () => void;
  onDirtyChange: (method: EnrollmentMethod, isDirty: boolean) => void;
  onPendingChange: (method: EnrollmentMethod, isPending: boolean) => void;
  initial: {
    challengeType: ScepChallengeType;
    includeCaCertInResponse: boolean;
    allowCertBasedRenewal: boolean;
    dynamicChallengeExpiryMinutes: number | null;
    dynamicChallengeMaxPending: number | null;
    scepEndpointUrl: string;
    challengeEndpointUrl: string | null;
    raCertificatePem: string;
    raCertExpiresAt: string;
    validationConnectionId: string | null;
    signRaWithCa: boolean;
  } | null;
}) => {
  const { currentProject } = useProject();
  const setMutation = useSetPkiApplicationScepEnrollment();
  const clearMutation = useClearPkiApplicationScepEnrollment();
  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { isDirty, isSubmitting }
  } = useForm<{
    challengeType: ScepChallengeType;
    challengePassword?: string;
    includeCaCertInResponse: boolean;
    allowCertBasedRenewal: boolean;
    dynamicChallengeExpiryMinutes?: number;
    dynamicChallengeMaxPending?: number;
    validationConnectionId?: string;
    signRaWithCa: boolean;
  }>({
    defaultValues: {
      challengeType: initial?.challengeType ?? ScepChallengeType.STATIC,
      challengePassword: "",
      includeCaCertInResponse: initial?.includeCaCertInResponse ?? true,
      allowCertBasedRenewal: initial?.allowCertBasedRenewal ?? true,
      dynamicChallengeExpiryMinutes: initial?.dynamicChallengeExpiryMinutes ?? 60,
      dynamicChallengeMaxPending: initial?.dynamicChallengeMaxPending ?? 100,
      validationConnectionId: initial?.validationConnectionId ?? undefined,
      signRaWithCa: initial?.signRaWithCa ?? false
    }
  });

  useEffect(() => {
    reset({
      challengeType: initial?.challengeType ?? ScepChallengeType.STATIC,
      challengePassword: "",
      includeCaCertInResponse: initial?.includeCaCertInResponse ?? true,
      allowCertBasedRenewal: initial?.allowCertBasedRenewal ?? true,
      dynamicChallengeExpiryMinutes: initial?.dynamicChallengeExpiryMinutes ?? 60,
      dynamicChallengeMaxPending: initial?.dynamicChallengeMaxPending ?? 100,
      validationConnectionId: initial?.validationConnectionId ?? undefined,
      signRaWithCa: initial?.signRaWithCa ?? false
    });
  }, [
    initial?.challengeType,
    initial?.includeCaCertInResponse,
    initial?.allowCertBasedRenewal,
    initial?.dynamicChallengeExpiryMinutes,
    initial?.dynamicChallengeMaxPending,
    initial?.validationConnectionId,
    initial?.signRaWithCa,
    reset
  ]);

  const challengeType = watch("challengeType");
  const isIntune = challengeType === ScepChallengeType.MICROSOFT_INTUNE;
  const isScepConfigured = Boolean(initial);
  const raCaSigningSupported = isScepRaCaSigningSupported(caType);

  const { permission } = useProjectPermission();
  const canCreateConnection = permission.can(
    ProjectPermissionAppConnectionActions.Create,
    ProjectPermissionSub.AppConnections
  );
  const connectionCreation = useConnectionCreation(AppConnection.MicrosoftIntune, (connection) =>
    setValue("validationConnectionId", connection.id, { shouldDirty: true, shouldValidate: true })
  );

  useEffect(() => {
    if (isIntune && !isScepConfigured && raCaSigningSupported) setValue("signRaWithCa", true);
  }, [isIntune, isScepConfigured, raCaSigningSupported, setValue]);

  const { data: intuneConnections, isPending: isIntuneConnectionsLoading } =
    useListAvailableAppConnections(AppConnection.MicrosoftIntune, currentProject.id, {
      enabled: isIntune
    });

  const isPending = setMutation.isPending || clearMutation.isPending || isSubmitting;
  useEffect(() => {
    onDirtyChange("scep", isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onPendingChange("scep", isPending);
  }, [isPending, onPendingChange]);
  useEffect(
    () => () => {
      onDirtyChange("scep", false);
      onPendingChange("scep", false);
    },
    [onDirtyChange, onPendingChange]
  );

  const onSave = handleSubmit(async (values) => {
    if (setMutation.isPending || clearMutation.isPending) return;
    const signRaWithCa = raCaSigningSupported && values.signRaWithCa;
    const payload = isIntune
      ? {
          applicationId,
          profileId,
          challengeType: values.challengeType,
          includeCaCertInResponse: values.includeCaCertInResponse,
          // Cert-based renewal would bypass Intune's per-request validation, so it is always off.
          allowCertBasedRenewal: false,
          signRaWithCa,
          validationConnectionId: values.validationConnectionId
        }
      : { applicationId, profileId, ...values, signRaWithCa, validationConnectionId: undefined };
    await setMutation.mutateAsync(payload);
    reset({ ...values, challengePassword: "" });
    createNotification({ type: "success", text: "已保存 SCEP 注册" });
  });

  const onDisable = async () => {
    await clearMutation.mutateAsync({ applicationId, profileId });
    createNotification({ type: "success", text: "已禁用 SCEP 注册" });
  };

  const raCertExpiresAtLabel = initial?.raCertExpiresAt
    ? new Date(initial.raCertExpiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    : null;

  return (
    <form className="contents" onSubmit={(event) => onSave(event).catch(() => undefined)}>
      <fieldset
        disabled={isPending}
        className="min-h-0 thin-scrollbar flex-1 space-y-5 overflow-y-auto p-4"
      >
        {enabled && initial ? (
          <SectionCard title="端点">
            <CopyableField
              label="SCEP 端点 URL"
              value={initial.scepEndpointUrl}
              helper="Configure your MDM or SCEP client to point at this URL. For Windows devices, remove /pkiclient.exe from the end."
            />
            {initial.challengeType === ScepChallengeType.DYNAMIC && initial.challengeEndpointUrl ? (
              <CopyableField
                label="质询端点 URL"
                value={initial.challengeEndpointUrl}
                helper="Authenticated POST endpoint to mint a one-time challenge (e.g. the JAMF SCEPChallenge webhook)."
              />
            ) : null}
          </SectionCard>
        ) : null}
        {enabled && initial?.raCertificatePem ? (
          <SectionCard
            title="RA 证书"
            actions={
              <Button
                variant="outline"
                size="xs"
                onClick={() =>
                  downloadFile(
                    initial.raCertificatePem,
                    `${profileSlug}-ra-cert.pem`,
                    "application/x-pem-file"
                  )
                }
              >
                <FontAwesomeIcon icon={faDownload} />
                下载 PEM
              </Button>
            }
          >
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-foreground/[0.04] text-accent">
                <FileTextIcon />
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-sm text-foreground">{profileSlug}-ra-cert.pem</span>
                <span className="text-xs text-accent">
                  到期 {raCertExpiresAtLabel ?? "未知"}
                </span>
              </div>
            </div>
          </SectionCard>
        ) : null}
        <SectionCard title="质询">
          <Controller
            control={control}
            name="challengeType"
            render={({ field }) => (
              <Field>
                <FieldLabel>质询类型</FieldLabel>
                <FieldContent>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ScepChallengeType.STATIC}>静态密码</SelectItem>
                      <SelectItem value={ScepChallengeType.DYNAMIC}>
                        动态（按客户端）
                      </SelectItem>
                      <SelectItem value={ScepChallengeType.MICROSOFT_INTUNE}>
                        Microsoft Intune
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FieldContent>
                <FieldDescription>
                  {(() => {
                    if (field.value === ScepChallengeType.STATIC)
                      return "All clients present the same shared challenge password.";
                    if (field.value === ScepChallengeType.DYNAMIC)
                      return "Each client requests a fresh, one-time challenge before enrolling.";
                    return "Requests are validated with Microsoft Intune, which seals its own challenge into each device request.";
                  })()}
                </FieldDescription>
              </Field>
            )}
          />
          {isIntune && (
            <Controller
              control={control}
              name="validationConnectionId"
              rules={{ required: true }}
              render={({
                field: { value, onChange, onBlur, name, ref },
                fieldState: { error }
              }) => {
                const selected = intuneConnections?.find((c) => c.id === value) ?? null;
                return (
                  <Field>
                    <FieldLabel htmlFor="scep-intune-connection">
                      Microsoft Intune 连接
                    </FieldLabel>
                    <FieldContent>
                      <Combobox
                        ref={ref}
                        id="scep-intune-connection"
                        name={name}
                        onBlur={onBlur}
                        isDisabled={isPending}
                        value={selected}
                        isError={Boolean(error)}
                        isLoading={isIntuneConnectionsLoading}
                        onValueChange={(newValue) => {
                          onChange(newValue?.id ?? undefined);
                        }}
                        options={intuneConnections ?? []}
                        placeholder="选择连接..."
                        getOptionLabel={(option) => option.name}
                        getOptionValue={(option) => option.id}
                        creation={connectionCreation}
                      />
                    </FieldContent>
                    <FieldDescription>
                      只需选择连接即可。事务和证书请求会随设备请求一同到达，且预期的主题和 SAN 将由 Intune 验证。请参阅{" "}
                      <a
                        href={PkiDocsUrls.appConnections.microsoftIntune}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-project hover:text-project"
                      >
                        配置指南
                      </a>{" "}
                      以了解需要在 Intune 端配置的内容。
                    </FieldDescription>
                    {!isIntuneConnectionsLoading &&
                    !intuneConnections?.length &&
                    !canCreateConnection ? (
                      <FieldDescription className="text-warning">
                        您无权访问任何 Microsoft Intune 连接。请联系管理员创建一个。
                      </FieldDescription>
                    ) : null}
                    {error ? (
                      <FieldError>需要 Microsoft Intune 连接。</FieldError>
                    ) : null}
                  </Field>
                );
              }}
            />
          )}
          {challengeType === ScepChallengeType.STATIC && (
            <Controller
              control={control}
              name="challengePassword"
              rules={{ required: !enabled }}
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel>
                    {enabled ? "新质询密码" : "质询密码"}
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      type="password"
                      {...field}
                      placeholder="••••••••"
                      isError={Boolean(error)}
                    />
                  </FieldContent>
                  <FieldDescription>
                    {enabled
                      ? "留空以保留当前质询密码。"
                      : "每个 SCEP 客户端在注册期间提供的共享密码。"}
                  </FieldDescription>
                  {error ? <FieldError>必填</FieldError> : null}
                </Field>
              )}
            />
          )}
          {challengeType === ScepChallengeType.DYNAMIC && (
            <div className="grid grid-cols-2 gap-4">
              <Controller
                control={control}
                name="dynamicChallengeExpiryMinutes"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>质询有效期（分钟）</FieldLabel>
                    <FieldContent>
                      <Input
                        ref={field.ref}
                        name={field.name}
                        onBlur={field.onBlur}
                        type="number"
                        inputMode="numeric"
                        value={field.value ?? ""}
                        onChange={handleOptionalIntChange(field.onChange)}
                      />
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="dynamicChallengeMaxPending"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>最大待处理质询数</FieldLabel>
                    <FieldContent>
                      <Input
                        ref={field.ref}
                        name={field.name}
                        onBlur={field.onBlur}
                        type="number"
                        inputMode="numeric"
                        value={field.value ?? ""}
                        onChange={handleOptionalIntChange(field.onChange)}
                      />
                    </FieldContent>
                  </Field>
                )}
              />
            </div>
          )}
        </SectionCard>
        <SectionCard title="高级选项">
          <Controller
            control={control}
            name="signRaWithCa"
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <FieldLabel>使用 CA 签发 RA 证书</FieldLabel>
                  <p className="text-xs text-accent">
                    从此配置文件的 CA 颁发 SCEP RA 证书，以便客户端能够构建到其已信任的 CA 的证书链。Apple 和 Microsoft Intune 等严格客户端需要此设置，因为它们会拒绝自签名 RA。仅适用于内部证书颁发机构。
                  </p>
                </div>
                {raCaSigningSupported && !isScepConfigured ? (
                  <Toggle
                    variant="project"
                    id="scep-sign-ra-with-ca"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <Toggle
                          variant="project"
                          id="scep-sign-ra-with-ca"
                          checked={raCaSigningSupported && field.value}
                          disabled
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      {raCaSigningSupported
                        ? "设置 SCEP 注册后无法更改。请先禁用 SCEP 注册再重新设置以进行修改。"
                        : `不支持 ${caType} 证书颁发机构。`}
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            )}
          />
          <Controller
            control={control}
            name="includeCaCertInResponse"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label>在响应中包含 CA 证书</Label>
                  <FieldDescription>
                    随签发的证书一并内联返回签发 CA 证书。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  variant="project"
                  id="scep-include-ca"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
          {!isIntune && (
            <Controller
              control={control}
              name="allowCertBasedRenewal"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <Label>允许基于证书的续期</Label>
                    <FieldDescription>
                      允许客户端使用现有证书作为身份验证进行续期。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    variant="project"
                    id="scep-cert-renewal"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />
          )}
        </SectionCard>
      </fieldset>
      <SheetFooter className="justify-end border-t">
        {enabled && (
          <DisableEnrollmentButton method="SCEP" onConfirmed={onDisable} isPending={isPending} />
        )}
        <Button type="button" variant="ghost" onClick={onCancelPending} isDisabled={isPending}>
          取消
        </Button>
        <Button
          type="submit"
          variant="project"
          isPending={setMutation.isPending || isSubmitting}
          isDisabled={isPending}
        >
          {enabled ? "保存" : "启用"}
        </Button>
      </SheetFooter>
    </form>
  );
};

const DEFAULT_RENEW_BEFORE_DAYS = 42;
const MAX_RENEW_BEFORE_DAYS = 3650;
const MAX_ALLOWED_GROUPS = 50;
const MAX_GROUP_SEARCH_LENGTH = 64;
const MAX_GROUP_RESULTS = 50;
const MAX_KEYTAB_BYTES = 64 * 1024;
const KEYTAB_FILE_NAME = "infisical.keytab";

const createMicrosoftAutoenrollmentFormSchema = (
  isKeytabRequired: boolean,
  isReuseCandidateOffered: boolean
) =>
  z
    .object({
      connectionId: z.string().nullable(),
      allowedGroups: z.array(z.custom<TMicrosoftAutoenrollmentGroup>()),
      renewBeforeDays: z.number().nullable(),
      keytabFile: z.instanceof(File).nullable(),
      reuseFrom: z.custom<TMicrosoftAutoenrollmentOtherProfile>().nullable(),
      allowAnyChannelBinding: z.boolean()
    })
    .superRefine((values, ctx) => {
      if (values.keytabFile && values.keytabFile.size === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["keytabFile"],
          message: "The keytab file is empty."
        });
      }
      if (values.keytabFile && values.keytabFile.size > MAX_KEYTAB_BYTES) {
        ctx.addIssue({
          code: "custom",
          path: ["keytabFile"],
          message: "The keytab must be 64 KB or smaller."
        });
      }
      if (isKeytabRequired && !values.keytabFile && !values.reuseFrom) {
        ctx.addIssue({
          code: "custom",
          path: ["keytabFile"],
          message: isReuseCandidateOffered
            ? "Upload a keytab, or select Use This Keytab."
            : "Upload the keytab the command created."
        });
      }
      if (!values.connectionId) {
        ctx.addIssue({
          code: "custom",
          path: ["connectionId"],
          message: "Select an LDAP connection."
        });
      }
      if (values.allowedGroups.length > MAX_ALLOWED_GROUPS) {
        ctx.addIssue({
          code: "custom",
          path: ["allowedGroups"],
          message: `Select at most ${MAX_ALLOWED_GROUPS} groups.`
        });
      }
      if (
        values.renewBeforeDays === null ||
        !Number.isInteger(values.renewBeforeDays) ||
        values.renewBeforeDays < 1 ||
        values.renewBeforeDays > MAX_RENEW_BEFORE_DAYS
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["renewBeforeDays"],
          message: `Must be between 1 and ${MAX_RENEW_BEFORE_DAYS}`
        });
      }
    });

type MicrosoftAutoenrollmentForm = z.infer<
  ReturnType<typeof createMicrosoftAutoenrollmentFormSchema>
>;

const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;

const formatRenewalPeriod = (seconds: number) => {
  const days = Math.floor(seconds / SECONDS_PER_DAY);
  const hours = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
  const parts = [
    days ? `${days} ${days === 1 ? "day" : "days"}` : null,
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : null
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : "less than an hour";
};

const MIN_WINDOWS_RENEWAL_PERIOD_SECONDS = 8 * SECONDS_PER_HOUR;

const getRenewalPeriodNote = (initial: TMicrosoftAutoenrollmentEnrollment | null) => {
  const seconds = initial?.effectiveRenewBeforeSeconds;
  if (seconds == null || !initial) return null;
  if (seconds <= MIN_WINDOWS_RENEWAL_PERIOD_SECONDS) {
    return " Windows never renews certificates this short-lived, so computers request a new one instead.";
  }
  if (seconds === initial.renewBeforeDays * SECONDS_PER_DAY) return null;
  return ` For this profile, Windows renews ${formatRenewalPeriod(seconds)} before expiry.`;
};

const getMicrosoftAutoenrollmentFormValues = (
  initial: TMicrosoftAutoenrollmentEnrollment | null
): MicrosoftAutoenrollmentForm => ({
  connectionId: initial?.connectionId ?? null,
  allowedGroups: initial?.allowedGroups ?? [],
  renewBeforeDays: initial?.renewBeforeDays ?? DEFAULT_RENEW_BEFORE_DAYS,
  keytabFile: null,
  reuseFrom: null,
  allowAnyChannelBinding: initial?.allowAnyChannelBinding ?? false
});

const KeytabFileRow = ({ details, action }: { details: string; action?: React.ReactNode }) => (
  <div className="flex items-center gap-3">
    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-foreground/[0.04] text-accent">
      <FileKeyIcon />
    </div>
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="font-mono text-sm text-foreground">{KEYTAB_FILE_NAME}</span>
      <span className="text-xs break-all text-accent">{details}</span>
    </div>
    {action}
  </div>
);

const MicrosoftAutoenrollmentPanel = ({
  applicationId,
  profileId,
  enabled,
  initial,
  otherProfiles,
  onUpgradeRequired,
  onCancelPending,
  onDirtyChange,
  onPendingChange
}: {
  applicationId: string;
  profileId: string;
  enabled: boolean;
  initial: TMicrosoftAutoenrollmentEnrollment | null;
  otherProfiles: TMicrosoftAutoenrollmentOtherProfile[];
  onUpgradeRequired?: () => void;
  onCancelPending: () => void;
  onDirtyChange: (method: EnrollmentMethod, isDirty: boolean) => void;
  onPendingChange: (method: EnrollmentMethod, isPending: boolean) => void;
}) => {
  const { currentProject } = useProject();
  const setMutation = useSetPkiApplicationMicrosoftAutoenrollmentEnrollment();
  const clearMutation = useClearPkiApplicationMicrosoftAutoenrollmentEnrollment();
  const reenrollMutation = useReenrollPkiApplicationMicrosoftAutoenrollmentComputers();
  const [isReplacingKeytab, setIsReplacingKeytab] = useState(false);
  const [connectionBeforeReuse, setConnectionBeforeReuse] = useState<string | null>(null);
  const [groupSearch, setGroupSearch] = useState("");
  const [debouncedGroupSearch] = useDebounce(groupSearch, 300);
  const { data: servicePrincipal, error: servicePrincipalError } =
    useGetMicrosoftAutoenrollmentServicePrincipal(applicationId, profileId);
  const instanceServicePrincipalName = servicePrincipal?.servicePrincipalName.toLowerCase();
  const savedPrincipalName = initial?.servicePrincipalName.toLowerCase();
  const reuseCandidate = instanceServicePrincipalName
    ? otherProfiles
        .filter(
          (p) =>
            p.servicePrincipalName.split("@")[0].toLowerCase() === instanceServicePrincipalName &&
            (!initial ||
              p.servicePrincipalName.toLowerCase() !== initial.servicePrincipalName.toLowerCase() ||
              p.keyVersion > initial.keyVersion)
        )
        .reduce<TMicrosoftAutoenrollmentOtherProfile | undefined>((best, p) => {
          if (!best) return p;
          const isCandidateSamePrincipal =
            p.servicePrincipalName.toLowerCase() === savedPrincipalName;
          const isBestSamePrincipal =
            best.servicePrincipalName.toLowerCase() === savedPrincipalName;
          if (isCandidateSamePrincipal !== isBestSamePrincipal) {
            return isCandidateSamePrincipal ? p : best;
          }
          return p.keyVersion > best.keyVersion ? p : best;
        }, undefined)
    : undefined;
  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    clearErrors,
    formState: { isDirty, isSubmitting, dirtyFields }
  } = useForm<MicrosoftAutoenrollmentForm>({
    resolver: zodResolver(
      createMicrosoftAutoenrollmentFormSchema(
        !initial || isReplacingKeytab,
        Boolean(reuseCandidate)
      )
    ),
    defaultValues: getMicrosoftAutoenrollmentFormValues(initial)
  });

  const savedFormValuesKey = JSON.stringify(getMicrosoftAutoenrollmentFormValues(initial));
  useEffect(() => {
    reset(getMicrosoftAutoenrollmentFormValues(initial));
    setIsReplacingKeytab(false);
  }, [savedFormValuesKey, reset]);

  const connectionId = watch("connectionId");
  const keytabFile = watch("keytabFile");
  const reuseFrom = watch("reuseFrom");
  const allowAnyChannelBinding = watch("allowAnyChannelBinding");
  const channelBindingStatus = initial?.channelBinding.status;
  const isCloud = isInfisicalCloud();

  const { data: ldapConnections, isPending: isLdapConnectionsLoading } =
    useListAvailableAppConnections(AppConnection.LDAP, currentProject.id);
  const connectionCreation = useConnectionCreation(AppConnection.LDAP, (connection) =>
    setValue("connectionId", connection.id, { shouldDirty: true, shouldValidate: true })
  );
  const {
    data: groupSearchResult,
    isFetching: isGroupsFetching,
    isError: isGroupsError,
    error: groupsError
  } = useLdapConnectionListGroups(
    connectionId ?? undefined,
    debouncedGroupSearch.trim().slice(0, MAX_GROUP_SEARCH_LENGTH) || undefined
  );

  const isPending =
    setMutation.isPending || clearMutation.isPending || reenrollMutation.isPending || isSubmitting;
  useEffect(() => {
    onDirtyChange("microsoft-autoenrollment", isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onPendingChange("microsoft-autoenrollment", isPending);
  }, [isPending, onPendingChange]);
  useEffect(
    () => () => {
      onDirtyChange("microsoft-autoenrollment", false);
      onPendingChange("microsoft-autoenrollment", false);
    },
    [onDirtyChange, onPendingChange]
  );

  const isKeytabUploadShown = !reuseFrom && (!initial || isReplacingKeytab);
  const reuseCandidateConnectionName = ldapConnections?.find(
    (c) => c.id === reuseCandidate?.connectionId
  )?.name;

  const onUseReuseCandidate = () => {
    if (!reuseCandidate) return;
    setConnectionBeforeReuse(connectionId);
    setValue("keytabFile", null);
    setValue("reuseFrom", reuseCandidate, { shouldDirty: true, shouldValidate: true });
    setValue("connectionId", reuseCandidate.connectionId, {
      shouldDirty: true,
      shouldValidate: true
    });
  };

  const onReplaceKeytab = () => {
    if (reuseFrom && connectionId === reuseFrom.connectionId) {
      setValue("connectionId", connectionBeforeReuse, { shouldDirty: true });
    }
    setValue("reuseFrom", null, { shouldDirty: true });
    setIsReplacingKeytab(true);
  };

  const onKeepCurrentKeytab = () => {
    setValue("keytabFile", null, { shouldDirty: true });
    clearErrors("keytabFile");
    setIsReplacingKeytab(false);
  };

  const onSave = handleSubmit(async (values) => {
    if (setMutation.isPending || clearMutation.isPending) return;
    if (onUpgradeRequired) {
      onUpgradeRequired();
      return;
    }
    await setMutation.mutateAsync({
      applicationId,
      profileId,
      connectionId:
        !initial || dirtyFields.connectionId ? (values.connectionId ?? undefined) : undefined,
      allowedGroupSids:
        !initial || dirtyFields.allowedGroups
          ? values.allowedGroups.map((group) => group.sid)
          : undefined,
      renewBeforeDays:
        !initial || dirtyFields.renewBeforeDays ? (values.renewBeforeDays ?? undefined) : undefined,
      keytab: values.keytabFile
        ? bytesToBase64(new Uint8Array(await values.keytabFile.arrayBuffer()))
        : undefined,
      reuseKeytab: values.reuseFrom ? { profileId: values.reuseFrom.profileId } : undefined,
      allowAnyChannelBinding:
        !initial || dirtyFields.allowAnyChannelBinding ? values.allowAnyChannelBinding : undefined
    });
    reset({ ...values, keytabFile: null, reuseFrom: null });
    setIsReplacingKeytab(false);
    createNotification({ type: "success", text: "已保存 Microsoft 自动注册" });
  });

  const onDisable = async () => {
    await clearMutation.mutateAsync({ applicationId, profileId });
    createNotification({ type: "success", text: "已禁用 Microsoft 自动注册" });
  };

  const ktpassServicePrincipalName = servicePrincipal?.servicePrincipalName;
  const ktpassCommand = ktpassServicePrincipalName
    ? `ktpass -princ ${ktpassServicePrincipalName}@<REALM> -mapuser <DOMAIN>\\<service-account> -crypto AES256-SHA1 -ptype KRB5_NT_PRINCIPAL -pass * -out ${KEYTAB_FILE_NAME}`
    : null;

  let ktpassContent: React.ReactNode = <Skeleton className="h-20 w-full" />;
  if (ktpassCommand) {
    ktpassContent = <CodeBlock value={ktpassCommand} />;
  } else if (servicePrincipalError) {
    ktpassContent = (
      <Alert variant="danger">
        <TriangleAlertIcon />
        <AlertTitle>无法构建 ktpass 命令</AlertTitle>
        <AlertDescription>
          {(servicePrincipalError as AxiosError<{ message?: string }>)?.response?.data?.message ??
            servicePrincipalError.message}
        </AlertDescription>
      </Alert>
    );
  }

  const savedKeytabServicePrincipalName = initial?.servicePrincipalName.split("@")[0];
  const isSavedKeytabForOtherHost =
    Boolean(initial && instanceServicePrincipalName) &&
    !isReplacingKeytab &&
    !reuseFrom &&
    savedKeytabServicePrincipalName?.toLowerCase() !== instanceServicePrincipalName;

  let keytabRow: React.ReactNode = null;
  if (reuseFrom) {
    keytabRow = (
      <KeytabFileRow
        details={`${reuseFrom.servicePrincipalName} · key version ${reuseFrom.keyVersion} · same as ${reuseFrom.profileName}`}
      />
    );
  } else if (initial && !isReplacingKeytab) {
    keytabRow = (
      <KeytabFileRow
        details={`${initial.servicePrincipalName} · key version ${initial.keyVersion}`}
      />
    );
  }

  let keytabActions: React.ReactNode;
  if (keytabRow) {
    keytabActions = (
      <Button variant="outline" size="xs" onClick={onReplaceKeytab}>
        替换
      </Button>
    );
  } else if (initial && isReplacingKeytab) {
    keytabActions = (
      <Button variant="outline" size="xs" onClick={onKeepCurrentKeytab}>
        保留当前 keytab
      </Button>
    );
  }

  return (
    <form className="contents" onSubmit={(event) => onSave(event).catch(() => undefined)}>
      <fieldset
        disabled={isPending}
        className="min-h-0 thin-scrollbar min-w-0 flex-1 space-y-5 overflow-y-auto p-4"
      >
        {enabled && initial ? (
          <SectionCard title="端点">
            <CopyableField
              label="注册策略 URL"
              value={initial.policyUrl}
              helper="Add it in Group Policy under Certificate Enrollment Policy, with Windows integrated authentication."
            />
            <CopyableField label="策略 ID" value={initial.policyId} />
          </SectionCard>
        ) : null}
        {isKeytabUploadShown && !keytabFile && reuseCandidate ? (
          <SectionCard title={`确定要复用 ${reuseCandidate.profileName} 的 keytab 吗？`}>
            <KeytabFileRow
              details={[
                reuseCandidate.servicePrincipalName,
                `key version ${reuseCandidate.keyVersion}`,
                reuseCandidateConnectionName ? `LDAP ${reuseCandidateConnectionName}` : null
              ]
                .filter(Boolean)
                .join(" · ")}
              action={
                <Button variant="outline" onClick={onUseReuseCandidate}>
                  使用此 keytab
                </Button>
              }
            />
          </SectionCard>
        ) : null}
        <SectionCard title="Kerberos keytab" actions={keytabActions}>
          {keytabRow}
          {isSavedKeytabForOtherHost ? (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>Keytab 适用于其他主机名</AlertTitle>
              <AlertDescription>
                <p>
                  计算机请求{" "}
                  <span className="font-mono">{servicePrincipal?.servicePrincipalName}</span>。请将 keytab 替换为对应名称的 keytab。
                </p>
              </AlertDescription>
            </Alert>
          ) : null}
          {isKeytabUploadShown ? (
            <>
              <p className="text-sm text-accent">
                请先在域控制器上为服务账户启用 AES。否则，票据可能会使用 RC4 加密，导致 keytab 无法读取。
              </p>
              <CodeBlock value="Set-ADUser <service-account> -KerberosEncryptionType AES128,AES256" />
              <p className="text-sm text-accent">
                然后使用您的 Realm 和服务账户运行此命令，并上传其生成的文件。
              </p>
              {ktpassContent}
              <p className="text-xs text-warning">
                运行中 <span className="font-mono">ktpass</span> 再次为账户执行此操作会使其先前生成的 keytab 失效。请将新的 keytab 上传到每个使用该 keytab 的配置文件中。
              </p>
              <Controller
                control={control}
                name="keytabFile"
                render={({ field, fieldState: { error } }) => (
                  <Field ref={field.ref} tabIndex={-1} className="scroll-mb-20 outline-none">
                    <FileDropzone
                      accept=".keytab"
                      title="上传 keytab"
                      description="该命令生成的 .keytab 文件"
                      files={field.value ? [field.value] : undefined}
                      onFilesSelect={(files) => {
                        if (files[0]) field.onChange(files[0]);
                      }}
                      onFileRemove={() => field.onChange(null)}
                      isDisabled={isPending}
                    />
                    {error ? <FieldError>{error.message}</FieldError> : null}
                  </Field>
                )}
              />
            </>
          ) : null}
        </SectionCard>
        <SectionCard title="Active Directory">
          <Controller
            control={control}
            name="connectionId"
            render={({ field: { value, onChange, onBlur, name, ref }, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="microsoft-autoenrollment-connection">
                  LDAP 连接
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    ref={ref}
                    id="microsoft-autoenrollment-connection"
                    name={name}
                    onBlur={onBlur}
                    isDisabled={isPending}
                    value={ldapConnections?.find((c) => c.id === value) ?? null}
                    isError={Boolean(error)}
                    isLoading={isLdapConnectionsLoading}
                    onValueChange={(newValue) => onChange(newValue?.id ?? null)}
                    options={ldapConnections ?? []}
                    placeholder="选择 LDAP 连接"
                    getOptionLabel={(option) => option.name}
                    getOptionValue={(option) => option.id}
                    creation={connectionCreation}
                  />
                </FieldContent>
                <FieldDescription>
                  需要使用 Active Directory 提供程序的 LDAP 连接。将在域中查找每台计算机的 DNS 名称。
                </FieldDescription>
                {error ? <FieldError>{error.message}</FieldError> : null}
              </Field>
            )}
          />
        </SectionCard>
        <SectionCard title="允许的计算机">
          <Controller
            control={control}
            name="allowedGroups"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="microsoft-autoenrollment-groups">
                  AD 用户组（可选）
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    id="microsoft-autoenrollment-groups"
                    multiple
                    isDisabled={isPending}
                    options={groupSearchResult?.groups ?? []}
                    value={field.value}
                    onValueChange={field.onChange}
                    getOptionValue={(option) => option.sid}
                    getOptionLabel={(option) => option.name}
                    renderOption={(option) => (
                      <div className="flex min-w-0 items-center justify-between gap-4">
                        <span className="truncate">{option.name}</span>
                        <span className="shrink-0 font-mono text-xs text-muted">{option.sid}</span>
                      </div>
                    )}
                    onSearchChange={setGroupSearch}
                    isLoading={isGroupsFetching}
                    isError={Boolean(error)}
                    placeholder="按名称搜索用户组"
                    listFooter={
                      groupSearchResult?.isTruncated
                        ? `Showing the first ${MAX_GROUP_RESULTS} groups. Type to narrow the search.`
                        : undefined
                    }
                    emptyMessage={(() => {
                      if (!connectionId) return "Select an LDAP connection first.";
                      if (isGroupsError) {
                        return (
                          (groupsError as AxiosError<{ message?: string }>)?.response?.data
                            ?.message ?? "Could not search Active Directory."
                        );
                      }
                      return "No groups match the search.";
                    })()}
                  />
                </FieldContent>
                <FieldDescription>
                  仅属于以下任一组中的计算机可以注册。留空则允许域内的所有计算机。
                </FieldDescription>
                {error ? <FieldError>{error.message}</FieldError> : null}
              </Field>
            )}
          />
        </SectionCard>
        <SectionCard title="TLS 通道绑定">
          <p className="text-sm text-accent">
            Windows 会将每次登录绑定到计算机所见的 HTTPS 证书。绑定到其他证书的登录将被拒绝，因此其他站点捕获的登录无法用于在此获取证书。
          </p>
          {!allowAnyChannelBinding &&
          channelBindingStatus === MicrosoftAutoenrollmentChannelBindingStatus.Unverifiable ? (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>无法检查通道绑定</AlertTitle>
              <AlertDescription>
                <p>
                  {isCloud
                    ? "Infisical 目前无法检查 TLS 通道绑定，因此请求已被拒绝。请联系 Infisical 支持团队。"
                    : `${initial?.channelBinding.reason} 请求已被拒绝。如果无法解决此问题，请开启下方的“跳过通道绑定检查”。`}
                </p>
              </AlertDescription>
            </Alert>
          ) : null}
          <Controller
            control={control}
            name="allowAnyChannelBinding"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="microsoft-autoenrollment-allow-any-channel-binding">
                    跳过通道绑定检查
                  </Label>
                  <FieldDescription>
                    {isCloud
                      ? "仅当计算机通过会检查 HTTPS 流量的代理访问 Infisical 时才开启此项。"
                      : "仅当计算机通过会检查 HTTPS 流量的代理访问 Infisical 时才开启此项，否则此实例将无法校验绑定关系。"}{" "}
                    开启时，引导计算机向其登录的站点可以该计算机的身份请求证书。
                  </FieldDescription>
                  {!isCloud &&
                  !allowAnyChannelBinding &&
                  channelBindingStatus ===
                    MicrosoftAutoenrollmentChannelBindingStatus.NotChecked ? (
                    <FieldDescription>{initial?.channelBinding.reason}</FieldDescription>
                  ) : null}
                </FieldContent>
                <Toggle
                  variant="project"
                  id="microsoft-autoenrollment-allow-any-channel-binding"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
        </SectionCard>
        <SectionCard title="续期">
          <Controller
            control={control}
            name="renewBeforeDays"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="microsoft-autoenrollment-renew-before-days">
                  提前续期（天）
                </FieldLabel>
                <FieldContent>
                  <Input
                    id="microsoft-autoenrollment-renew-before-days"
                    ref={field.ref}
                    name={field.name}
                    onBlur={field.onBlur}
                    type="number"
                    inputMode="numeric"
                    value={field.value ?? ""}
                    onChange={handleOptionalIntChange(field.onChange)}
                    isError={Boolean(error)}
                    className="scroll-mb-20"
                  />
                </FieldContent>
                {error ? <FieldError>{error.message}</FieldError> : null}
                <FieldDescription>
                  Windows 在证书过期前续订证书的天数。
                  {getRenewalPeriodNote(initial)}
                </FieldDescription>
              </Field>
            )}
          />
          {enabled && (
            <Field>
              <FieldLabel>重新注册计算机</FieldLabel>
              <FieldDescription>
                {isDirty
                  ? "在重新注册计算机之前，请保存或放弃您的更改。"
                  : "使每台仍可注册的计算机在下次获取注册策略时请求新证书。"}
              </FieldDescription>
              <div>
                <ConfirmActionButton
                  label="重新注册所有计算机"
                  title={`确定要为 ${initial?.templateName ?? ""} 重新注册所有计算机吗？`}
                  description="每台持有此证书配置文件所签发证书且仍具备注册资格的计算机，将在下次获取注册策略时请求新证书，该过程最多可能需要 8 小时。如果该配置文件受审批策略管控，每次请求都将等待审批。"
                  confirmLabel="Re-enroll"
                  confirmVariant="project"
                  triggerSize="sm"
                  isPending={isPending}
                  isDisabled={isDirty}
                  onConfirmed={async () => {
                    if (onUpgradeRequired) {
                      onUpgradeRequired();
                      return;
                    }
                    await reenrollMutation.mutateAsync({ applicationId, profileId });
                    createNotification({
                      type: "success",
                      text: "计算机将在 8 小时内下次获取注册策略时请求新证书。"
                    });
                  }}
                />
              </div>
            </Field>
          )}
        </SectionCard>
      </fieldset>
      <SheetFooter className="justify-end border-t">
        {enabled && (
          <DisableEnrollmentButton
            method="Microsoft Autoenrollment"
            consequence="Computers keep asking this profile for certificates until you remove its enrollment policy URL from Group Policy, and approved requests that computers haven't picked up yet can no longer be collected."
            onConfirmed={onDisable}
            isPending={isPending}
          />
        )}
        <Button type="button" variant="ghost" onClick={onCancelPending} isDisabled={isPending}>
          取消
        </Button>
        <Button
          type="submit"
          variant="project"
          isPending={setMutation.isPending || isSubmitting}
          isDisabled={isPending}
        >
          {enabled ? "保存" : "启用"}
        </Button>
      </SheetFooter>
    </form>
  );
};

export type EnrollmentMethod = "api" | "est" | "acme" | "scep" | "microsoft-autoenrollment";

const METHOD_DOCS: Record<EnrollmentMethod, string> = {
  api: PkiDocsUrls.applications.enrollment.api,
  est: PkiDocsUrls.applications.enrollment.est,
  acme: PkiDocsUrls.applications.enrollment.acme,
  scep: PkiDocsUrls.applications.enrollment.scep,
  "microsoft-autoenrollment": PkiDocsUrls.applications.enrollment.microsoftAutoenrollment
};

const MethodDescription = ({ method }: { method: EnrollmentMethod }) => {
  const docLink = (
    <a
      href={METHOD_DOCS[method]}
      target="_blank"
      rel="noopener noreferrer"
      className="underline hover:text-foreground"
    >
      {enrollmentTypeToNameMap[method]}
    </a>
  );

  switch (method) {
    case "api":
      return <>通过 UI 手动颁发证书，或通过以下方式以编程方式颁发 {docLink}.</>;
    case "est":
      return <>注册企业设备和 IoT，使用 {docLink} 协议。</>;
    case "acme":
      return <>通过以下方式自动化证书生命周期： {docLink} 如 Certbot 或 Caddy 等客户端。</>;
    case "scep":
      return (
        <>
          通过 Jamf 或 Intune 等 MDM 平台预配设备证书，使用 {docLink}.
        </>
      );
    case "microsoft-autoenrollment":
      return <>通过组策略注册已加入域的 Windows 计算机，使用 {docLink}.</>;
    default:
      return null;
  }
};

export const ConfigureEnrollmentModal = ({
  isOpen,
  onOpenChange,
  applicationId,
  profile,
  initialMethod
}: Props) => {
  const profileId = profile?.profileId ?? "";
  const { data, isLoading, isError } = useGetPkiApplicationEnrollment(applicationId, profileId);
  const isLoadFailed = isError && !data;

  const configuredMethods: EnrollmentMethod[] = [];
  if (data?.api) configuredMethods.push("api");
  if (data?.estConfigured) configuredMethods.push("est");
  if (data?.acmeConfigured) configuredMethods.push("acme");
  if (data?.scepConfigured) configuredMethods.push("scep");
  if (data?.microsoftAutoenrollmentConfigured) configuredMethods.push("microsoft-autoenrollment");

  const [pendingMethods, setPendingMethods] = useState<EnrollmentMethod[]>([]);
  const [activeTab, setActiveTab] = useState<EnrollmentMethod | "">("");
  const [dirtyMethods, setDirtyMethods] = useState<Partial<Record<EnrollmentMethod, boolean>>>({});
  const [pendingByMethod, setPendingByMethod] = useState<
    Partial<Record<EnrollmentMethod, boolean>>
  >({});
  const discardMethod = useRef<EnrollmentMethod | null>(null);
  const isPending = Object.values(pendingByMethod).some(Boolean);

  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();

  const ALL_ORDER: EnrollmentMethod[] = ["api", "est", "acme", "scep", "microsoft-autoenrollment"];
  const visibleMethods = ALL_ORDER.filter(
    (m) => configuredMethods.includes(m) || pendingMethods.includes(m)
  );
  const addableMethods = ALL_ORDER.filter(
    (m) => !configuredMethods.includes(m) && !pendingMethods.includes(m)
  );
  // API and ACME are available on every plan.
  const lockedMethods: Partial<Record<EnrollmentMethod, boolean>> = {
    est: !subscription.pkiEst,
    scep: !subscription.pkiScep,
    "microsoft-autoenrollment": !subscription.pkiMicrosoftAutoenrollment
  };
  const unsupportedReasons: Partial<Record<EnrollmentMethod, string | null>> = {
    scep: data?.scepUnsupportedReason,
    "microsoft-autoenrollment": data?.microsoftAutoenrollmentUnsupportedReason
  };

  useEffect(() => {
    if (!isOpen) {
      setPendingMethods([]);
      setActiveTab("");
      setDirtyMethods({});
      setPendingByMethod({});
    }
  }, [isOpen, profileId]);

  useEffect(() => {
    if (visibleMethods.length === 0) {
      setActiveTab("");
      return;
    }
    if (!activeTab || !visibleMethods.includes(activeTab as EnrollmentMethod)) {
      setActiveTab(
        initialMethod && visibleMethods.includes(initialMethod) ? initialMethod : visibleMethods[0]
      );
    }
  }, [visibleMethods, activeTab, initialMethod]);

  useEffect(() => {
    setPendingMethods((prev) => prev.filter((m) => !configuredMethods.includes(m)));
  }, [data]);

  const handleAdd = (method: EnrollmentMethod) => {
    setPendingMethods((prev) => (prev.includes(method) ? prev : [...prev, method]));
    setActiveTab(method);
  };

  const openEnrollmentUpgradeGate = (method: EnrollmentMethod) =>
    openUpgradeGate({
      intent: CertificateEnrollmentUpgradeIntent,
      paywallKey: `cert-manager.application-enrollment.${method}`
    });

  const handleAddMethod = (method: EnrollmentMethod) => {
    if (isPending) return;
    if (!lockedMethods[method]) {
      handleAdd(method);
      return;
    }

    openEnrollmentUpgradeGate(method);
  };

  const handleDirtyChange = useCallback(
    (method: EnrollmentMethod, isDirty: boolean) =>
      setDirtyMethods((prev) =>
        Boolean(prev[method]) === isDirty ? prev : { ...prev, [method]: isDirty }
      ),
    []
  );

  const hasUnsavedWork = pendingMethods.length > 0 || Object.values(dirtyMethods).some(Boolean);
  const handlePendingChange = useCallback(
    (method: EnrollmentMethod, pending: boolean) =>
      setPendingByMethod((prev) =>
        Boolean(prev[method]) === pending ? prev : { ...prev, [method]: pending }
      ),
    []
  );
  const { requestDiscard, isDiscardDialogOpen, setIsDiscardDialogOpen, confirmDiscard } =
    useDiscardChangesGuard({
      isDirty: hasUnsavedWork,
      onDiscard: () => {
        const method = discardMethod.current;
        if (method) {
          setPendingMethods((prev) => prev.filter((m) => m !== method));
          setDirtyMethods((prev) => ({ ...prev, [method]: false }));
          return;
        }
        onOpenChange(false);
      }
    });

  const isUnsaved = (method: EnrollmentMethod) =>
    pendingMethods.includes(method) || Boolean(dirtyMethods[method]);

  const handleDismiss = () => {
    if (isPending) return;
    discardMethod.current = null;
    requestDiscard();
  };
  const handleCancelPending = (method: EnrollmentMethod) => {
    if (isPending) return;
    discardMethod.current = method;
    requestDiscard();
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleDismiss();
      }}
    >
      <SheetContent size="form" isPending={isPending}>
        <SheetHeader>
          <SheetTitle>配置以下对象的注册方式： {profile?.profileSlug}</SheetTitle>
          <SheetDescription>
            启用一种注册方式，以允许客户端使用此配置文件请求证书。{" "}
            <a
              href={PkiDocsUrls.applications.enrollment.overview}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-foreground"
            >
              了解更多
            </a>
          </SheetDescription>
        </SheetHeader>

        {!profile || isLoading || isLoadFailed ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-4">
            {isLoadFailed ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>无法加载注册方法</EmptyTitle>
                  <EmptyDescription>关闭此面板并重试。</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Spinner size="sm" />
            )}
          </div>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              if (!isPending) setActiveTab(v as EnrollmentMethod);
            }}
            className="min-h-0 flex-1"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 pt-4">
              <div className="min-w-0 flex-1">
                {visibleMethods.length > 0 ? (
                  <TabsList variant="project" className="border-b-0">
                    {visibleMethods.map((m) => (
                      <TabsTrigger key={m} value={m} disabled={isPending}>
                        {enrollmentTypeToNameMap[m]}
                        {isUnsaved(m) && (
                          <span className="ml-1.5 text-xs text-muted">（未保存）</span>
                        )}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                ) : (
                  <div />
                )}
              </div>
              {addableMethods.length > 0 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="mb-2" isDisabled={isPending}>
                      <Plus className="size-4" />
                      添加注册方式
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {addableMethods.map((m) => {
                      const isLocked = lockedMethods[m] ?? false;
                      const unsupportedReason = unsupportedReasons[m] ?? null;
                      const isUnsupported = Boolean(unsupportedReason);
                      const item = (
                        <DropdownMenuItem
                          key={m}
                          onClick={() => handleAddMethod(m)}
                          isDisabled={isPending || isUnsupported}
                          isDisabledFocusable={isUnsupported}
                        >
                          <div className="flex flex-col">
                            <span className="flex items-center gap-2 font-medium">
                              {enrollmentTypeToNameMap[m]}
                              {isLocked && <Badge variant="info">企业版</Badge>}
                            </span>
                            <span className="text-xs text-accent">
                              <MethodDescription method={m} />
                            </span>
                          </div>
                        </DropdownMenuItem>
                      );
                      if (!isUnsupported) return item;
                      return (
                        <Tooltip key={m}>
                          <TooltipTrigger asChild>{item}</TooltipTrigger>
                          <TooltipContent side="left" className="max-w-xs">
                            {unsupportedReason}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>

            {visibleMethods.length === 0 ? (
              <div className="min-h-0 thin-scrollbar flex-1 overflow-y-auto p-4">
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>未配置注册方法</EmptyTitle>
                    <EmptyDescription>
                      <span className="font-medium">添加注册方式</span> 以上选项，以允许客户端从此配置文件请求证书。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <>
                {activeTab && (
                  <p className="px-4 pt-4 text-sm text-accent">
                    <MethodDescription method={activeTab as EnrollmentMethod} />
                  </p>
                )}
                {visibleMethods.includes("api") ? (
                  <TabsContent
                    value="api"
                    className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                    forceMount
                  >
                    <ApiPanel
                      applicationId={applicationId}
                      profileId={profileId}
                      enabled={Boolean(data?.api)}
                      initial={data?.api ?? null}
                      onCancelPending={data?.api ? handleDismiss : () => handleCancelPending("api")}
                      onDirtyChange={handleDirtyChange}
                      onPendingChange={handlePendingChange}
                    />
                  </TabsContent>
                ) : null}
                {visibleMethods.includes("est") ? (
                  <TabsContent
                    value="est"
                    className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                    forceMount
                  >
                    <EstPanel
                      applicationId={applicationId}
                      profileId={profileId}
                      enabled={Boolean(data?.estConfigured)}
                      initial={data?.est ?? null}
                      onCancelPending={
                        data?.estConfigured ? handleDismiss : () => handleCancelPending("est")
                      }
                      onDirtyChange={handleDirtyChange}
                      onPendingChange={handlePendingChange}
                    />
                  </TabsContent>
                ) : null}
                {visibleMethods.includes("acme") ? (
                  <TabsContent
                    value="acme"
                    className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                    forceMount
                  >
                    <AcmePanel
                      applicationId={applicationId}
                      profileId={profileId}
                      enabled={Boolean(data?.acmeConfigured)}
                      initial={data?.acme ?? null}
                      onCancelPending={
                        data?.acmeConfigured ? handleDismiss : () => handleCancelPending("acme")
                      }
                      onDirtyChange={handleDirtyChange}
                      onPendingChange={handlePendingChange}
                    />
                  </TabsContent>
                ) : null}
                {visibleMethods.includes("scep") ? (
                  <TabsContent
                    value="scep"
                    className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                    forceMount
                  >
                    <ScepPanel
                      applicationId={applicationId}
                      profileId={profileId}
                      profileSlug={profile?.profileSlug ?? ""}
                      enabled={Boolean(data?.scepConfigured)}
                      caType={data?.caType ?? CaType.INTERNAL}
                      initial={data?.scep ?? null}
                      onCancelPending={
                        data?.scepConfigured ? handleDismiss : () => handleCancelPending("scep")
                      }
                      onDirtyChange={handleDirtyChange}
                      onPendingChange={handlePendingChange}
                    />
                  </TabsContent>
                ) : null}
                {visibleMethods.includes("microsoft-autoenrollment") ? (
                  <TabsContent
                    value="microsoft-autoenrollment"
                    className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
                    forceMount
                  >
                    <MicrosoftAutoenrollmentPanel
                      applicationId={applicationId}
                      profileId={profileId}
                      enabled={Boolean(data?.microsoftAutoenrollmentConfigured)}
                      initial={data?.microsoftAutoenrollment ?? null}
                      otherProfiles={data?.microsoftAutoenrollmentOtherProfiles ?? []}
                      onUpgradeRequired={
                        lockedMethods["microsoft-autoenrollment"]
                          ? () => openEnrollmentUpgradeGate("microsoft-autoenrollment")
                          : undefined
                      }
                      onCancelPending={
                        data?.microsoftAutoenrollmentConfigured
                          ? handleDismiss
                          : () => handleCancelPending("microsoft-autoenrollment")
                      }
                      onDirtyChange={handleDirtyChange}
                      onPendingChange={handlePendingChange}
                    />
                  </TabsContent>
                ) : null}
              </>
            )}
          </Tabs>
        )}
        {(!profile || isLoading || visibleMethods.length === 0) && (
          <SheetFooter className="justify-end border-t">
            <Button type="button" variant="ghost" onClick={handleDismiss} isDisabled={isPending}>
              取消
            </Button>
          </SheetFooter>
        )}
        <DiscardChangesAlertDialog
          open={isDiscardDialogOpen}
          onOpenChange={setIsDiscardDialogOpen}
          onDiscard={confirmDiscard}
          title="确定要放弃注册更改吗？"
          description={
            discardMethod.current
              ? `未保存的 ${enrollmentTypeToNameMap[discardMethod.current]} 注册设置将会丢失。`
              : "所有未保存的注册设置和新增方式都将丢失。"
          }
        />
      </SheetContent>
      {upgradeGate}
    </Sheet>
  );
};

import { type JSX, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { AlertTriangleIcon, Ban, InfoIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  GatewayPicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle
} from "@app/components/v3";
import { Skeleton } from "@app/components/v3/generic/Skeleton";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { hasPolicyNumberError } from "@app/helpers/pamPolicies";
import {
  getAzureContainerNameError,
  PAM_RECORDING_BACKEND_CONNECTION_APPS,
  TPamExternalRecordingBackend
} from "@app/helpers/pamRecordingStorage";
import {
  AppConnection,
  useListAvailableAppConnectionsForApps
} from "@app/hooks/api/appConnections";
import {
  accountTypeRequiresRecording,
  getRotationIntervalOptions,
  isRotatablePamAccountType,
  maxGeneratedPasswordLength,
  PamAccountType,
  pamAccountTypeSupportsSessionLogMasking,
  PamPolicyType,
  useGetPamAccountTemplate,
  usePamAccountTypeMap,
  useUpdatePamAccountTemplate
} from "@app/hooks/api/pam";
import { PAM_RECORDING_CONNECTION_APPS } from "@app/hooks/api/pam/constants";
import { ApiErrorTypes, TApiErrors } from "@app/hooks/api/types";
import { PamSheetTab, usePamSheetState } from "@app/hooks/usePamSheetState";

import { AccountPlatformIcon } from "../../components/AccountPlatformIcon";
import { formatDetailDate, PamDetailSheet } from "../../components/PamDetailSheet";
import { PAM_TEMPLATE_TABS } from "../../components/pamResourceTabs";
import { POLICY_EDITORS } from "../../components/policyEditors";
import { SheetSaveBar } from "../../components/SheetSaveBar";
import { PamDocsUrls } from "../../pam-docs-urls";
import { RecordingConnectionPicker } from "../../PamAccountsPage/components/RecordingConnectionPicker";

const STORAGE_SWITCH_WARNING =
  "Recordings made before switching storage backends can't be viewed in Infisical, even if you copy them.";

const configSchema = z.object({
  name: z.string().min(1, "名称为必填项").max(64),
  description: z.string().max(256).optional()
});

type ConfigForm = z.infer<typeof configSchema>;

const buildSettingsSchema = (maxPwLength: number) =>
  z
    .object({
      gatewayId: z.string().nullable(),
      gatewayPoolId: z.string().nullable(),
      recordingStorageBackend: z.enum(["postgres", "aws-s3", "azure-blob"]),
      recordingConnectionId: z.string().nullable(),
      s3Bucket: z.string().optional(),
      s3Region: z.string().optional(),
      s3KeyPrefix: z.string().optional(),
      azureContainer: z.string().optional(),
      azureKeyPrefix: z.string().optional(),
      policies: z
        .record(z.unknown())
        .refine((policies) => !hasPolicyNumberError(policies), "请使用整数"),
      settings: z.object({
        sessionLogMaskingPatterns: z.string().optional(),
        sessionLogMaskingBuiltInDetection: z.boolean().optional(),
        rotationEnabled: z.boolean().optional(),
        heartbeatEnabled: z.boolean().optional(),
        heartbeatIntervalSeconds: z.number().optional(),
        rotationIntervalSeconds: z.number().nullable().optional(),
        pwLength: z.coerce.number().optional(),
        pwUppercase: z.coerce.number().optional(),
        pwLowercase: z.coerce.number().optional(),
        pwDigits: z.coerce.number().optional(),
        pwSymbols: z.coerce.number().optional(),
        pwAllowedSymbols: z.string().optional()
      })
    })
    .superRefine((data, ctx) => {
      if (data.recordingStorageBackend !== "postgres") {
        if (!data.recordingConnectionId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["recordingConnectionId"],
            message: "Select a connection"
          });
        }
      }
      if (data.recordingStorageBackend === "aws-s3" && !data.s3Bucket?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["s3Bucket"],
          message: "Bucket is required"
        });
      }
      if (data.recordingStorageBackend === "azure-blob") {
        const containerError = getAzureContainerNameError(data.azureContainer?.trim() ?? "");
        if (containerError) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["azureContainer"],
            message: containerError
          });
        }
      }

      const length = data.settings.pwLength ?? Math.min(32, maxPwLength);
      const mins = {
        uppercase: data.settings.pwUppercase ?? 0,
        lowercase: data.settings.pwLowercase ?? 0,
        digits: data.settings.pwDigits ?? 0,
        symbols: data.settings.pwSymbols ?? 0
      };
      if (length < 1 || length > maxPwLength) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["settings", "pwLength"],
          message: `Length must be between 1 and ${maxPwLength}`
        });
      }
      (["pwUppercase", "pwLowercase", "pwDigits", "pwSymbols"] as const).forEach((key) => {
        const value = data.settings[key];
        if (value !== undefined && value < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["settings", key],
            message: "Cannot be negative"
          });
        }
      });
      const totalRequired = mins.uppercase + mins.lowercase + mins.digits + mins.symbols;
      if (totalRequired === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["settings", "pwLength"],
          message: "Require at least one character type"
        });
      } else if (totalRequired > length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["settings", "pwLength"],
          message: "Length must be at least the sum of the minimums"
        });
      }
    });

type SettingsForm = z.infer<ReturnType<typeof buildSettingsSchema>>;

type Props = {
  isOpen: boolean;
  templateId?: string;
  onOpenChange: (open: boolean) => void;
};

const ConfigurationTab = ({
  templateId,
  onDirtyChange
}: {
  templateId: string;
  onDirtyChange?: (isDirty: boolean) => void;
}) => {
  const { data: template, isLoading } = useGetPamAccountTemplate(templateId);
  const updateTemplate = useUpdatePamAccountTemplate();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty }
  } = useForm<ConfigForm>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      name: "",
      description: ""
    }
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (template) {
      reset({
        name: template.name,
        description: template.description ?? ""
      });
    }
  }, [template, reset]);

  const onSubmit = (data: ConfigForm) => {
    updateTemplate.mutate(
      {
        templateId,
        name: data.name,
        description: data.description || null
      },
      {
        onSuccess: () => createNotification({ type: "success", text: "模板已更新" })
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-4 p-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">配置</CardTitle>
          <CardDescription>编辑模板名称和描述。</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>
                  名称<span className="text-product-pam">*</span>
                </FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    isError={!!fieldState.error}
                    autoComplete="off"
                    name="pam-template-name"
                  />
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>描述</FieldLabel>
                <FieldContent>
                  <TextArea {...field} rows={3} isError={!!fieldState.error} />
                  <FieldError>{fieldState.error?.message}</FieldError>
                </FieldContent>
              </Field>
            )}
          />
        </CardContent>
      </Card>

      <div aria-hidden className="h-8 shrink-0" />
      {isDirty && <SheetSaveBar isPending={updateTemplate.isPending} onDiscard={() => reset()} />}
    </form>
  );
};

const SettingsTab = ({
  templateId,
  onDirtyChange
}: {
  templateId: string;
  onDirtyChange?: (isDirty: boolean) => void;
}) => {
  const { data: template, isLoading } = useGetPamAccountTemplate(templateId);
  const updateTemplate = useUpdatePamAccountTemplate({ skipValidationToast: true });
  const { connections: recordingConnections } = useListAvailableAppConnectionsForApps(
    PAM_RECORDING_CONNECTION_APPS
  );
  const { map: accountTypeMap } = usePamAccountTypeMap();

  const maxPwLength = maxGeneratedPasswordLength(template?.type);
  const defaultPwLength = Math.min(32, maxPwLength);
  const settingsSchema = useMemo(() => buildSettingsSchema(maxPwLength), [maxPwLength]);
  // Policy editors keep a half-typed entry and its error in their own state, so discarding remounts them.
  const [discards, setDiscards] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { isDirty }
  } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      gatewayId: null,
      gatewayPoolId: null,
      recordingStorageBackend: "postgres",
      recordingConnectionId: null,
      s3Bucket: "",
      s3Region: "",
      s3KeyPrefix: "",
      azureContainer: "",
      azureKeyPrefix: "",
      policies: {},
      settings: {
        sessionLogMaskingPatterns: "",
        sessionLogMaskingBuiltInDetection: false,
        rotationEnabled: false,
        heartbeatEnabled: false,
        heartbeatIntervalSeconds: 86400,
        rotationIntervalSeconds: 86400,
        pwLength: defaultPwLength,
        pwUppercase: 1,
        pwLowercase: 1,
        pwDigits: 1,
        pwSymbols: 1,
        pwAllowedSymbols: "-_.~!*"
      }
    }
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (template) {
      const settings = (template.settings ?? {}) as Record<string, unknown>;
      const s3Config = (settings.recordingS3Config ?? {}) as Record<string, string>;
      const azureConfig = (settings.recordingAzureBlobConfig ?? {}) as Record<string, string>;
      const savedBackend = settings.recordingStorageBackend as
        | "postgres"
        | "aws-s3"
        | "azure-blob"
        | undefined;
      reset({
        gatewayId: template.gatewayId ?? null,
        gatewayPoolId: template.gatewayPoolId ?? null,
        recordingStorageBackend: savedBackend ?? "postgres",
        recordingConnectionId: template.recordingConnectionId ?? null,
        s3Bucket: s3Config.bucket ?? "",
        s3Region: s3Config.region ?? "",
        s3KeyPrefix: s3Config.keyPrefix ?? "",
        azureContainer: azureConfig.container ?? "",
        azureKeyPrefix: azureConfig.keyPrefix ?? "",
        policies: (template.policies as Record<string, unknown>) ?? {},
        settings: {
          sessionLogMaskingPatterns: (settings.sessionLogMaskingPatterns as string) ?? "",
          sessionLogMaskingBuiltInDetection:
            (settings.sessionLogMaskingBuiltInDetection as boolean) ?? false,
          ...(() => {
            const rotation = (settings.rotation ?? {}) as {
              enabled?: boolean;
              intervalSeconds?: number | null;
            };
            const heartbeat = (settings.heartbeat ?? {}) as {
              enabled?: boolean;
              intervalSeconds?: number | null;
            };
            const pw = (settings.passwordRequirements ?? {}) as {
              length?: number;
              required?: {
                uppercase?: number;
                lowercase?: number;
                digits?: number;
                symbols?: number;
              };
              allowedSymbols?: string;
            };
            return {
              rotationEnabled: rotation.enabled ?? false,
              heartbeatEnabled: heartbeat.enabled ?? false,
              heartbeatIntervalSeconds: heartbeat.intervalSeconds ?? 86400,
              rotationIntervalSeconds:
                rotation.intervalSeconds !== undefined ? rotation.intervalSeconds : 86400,
              pwLength: pw.length ?? defaultPwLength,
              pwUppercase: pw.required?.uppercase ?? 1,
              pwLowercase: pw.required?.lowercase ?? 1,
              pwDigits: pw.required?.digits ?? 1,
              pwSymbols: pw.required?.symbols ?? 1,
              pwAllowedSymbols: pw.allowedSymbols ?? "-_.~!*"
            };
          })()
        }
      });
    }
  }, [template, reset]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (!template) return null;

  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const policies = watch("policies");
  const storageBackend = watch("recordingStorageBackend");
  const recordingConnectionApp = recordingConnections.find(
    (conn) => conn.id === watch("recordingConnectionId")
  )?.app;
  const backendConnectionApps =
    storageBackend === "postgres" ? [] : PAM_RECORDING_BACKEND_CONNECTION_APPS[storageBackend];
  const backendConnectionNames = backendConnectionApps
    .map((app) => APP_CONNECTION_MAP[app].name)
    .join(" or ");
  const rotationEnabled = watch("settings.rotationEnabled");
  const heartbeatEnabled = watch("settings.heartbeatEnabled");
  const savedSettings = (template.settings ?? {}) as {
    rotation?: { intervalSeconds?: number | null };
    heartbeat?: { intervalSeconds?: number | null };
    recordingStorageBackend?: string;
  };
  const isSwitchingStorageBackend =
    storageBackend !== (savedSettings.recordingStorageBackend ?? "postgres");
  const requiresRecording = accountTypeRequiresRecording(template.type);
  const supportsSessionLogMasking = pamAccountTypeSupportsSessionLogMasking(template.type);

  const typeName = accountTypeMap[template.type]?.name ?? template.type;
  const isRotatableTemplateType = isRotatablePamAccountType(template.type);
  const requiresApproval = policies[PamPolicyType.RequiresApproval] === true;
  // These only apply to approval requests, so they follow Require Approval
  const approvalDependentPolicies = [
    PamPolicyType.AllowAutoApproval,
    PamPolicyType.AllowBreakGlass,
    PamPolicyType.MaxAccessDuration
  ];
  const applicablePolicies = (accountTypeMap[template.type]?.applicablePolicies ?? []).filter(
    (p) => POLICY_EDITORS[p.key] && (!approvalDependentPolicies.includes(p.key) || requiresApproval)
  );

  const onSubmit = (data: SettingsForm) => {
    const settings: Record<string, unknown> = {
      ...((template.settings ?? {}) as Record<string, unknown>),
      recordingStorageBackend: data.recordingStorageBackend
    };

    if (data.recordingStorageBackend === "aws-s3" && data.s3Bucket) {
      settings.recordingS3Config = {
        bucket: data.s3Bucket,
        ...(recordingConnectionApp === AppConnection.S3Compatible
          ? {}
          : { region: data.s3Region || "us-east-1" }),
        ...(data.s3KeyPrefix ? { keyPrefix: data.s3KeyPrefix } : {})
      };
    } else {
      delete settings.recordingS3Config;
    }

    if (data.recordingStorageBackend === "azure-blob" && data.azureContainer) {
      settings.recordingAzureBlobConfig = {
        container: data.azureContainer.trim(),
        ...(data.azureKeyPrefix ? { keyPrefix: data.azureKeyPrefix } : {})
      };
    } else {
      delete settings.recordingAzureBlobConfig;
    }

    const maskingPatterns = data.settings.sessionLogMaskingPatterns?.trim();
    if (maskingPatterns) {
      settings.sessionLogMaskingPatterns = maskingPatterns;
    } else {
      delete settings.sessionLogMaskingPatterns;
    }

    // Never deleted when false: an absent key means "never configured", which is a different thing.
    settings.sessionLogMaskingBuiltInDetection = Boolean(
      data.settings.sessionLogMaskingBuiltInDetection
    );

    const isHeartbeatOn = Boolean(data.settings.heartbeatEnabled);
    settings.heartbeat = {
      enabled: isHeartbeatOn,
      intervalSeconds: isHeartbeatOn ? (data.settings.heartbeatIntervalSeconds ?? 86400) : null
    };

    if (isRotatableTemplateType) {
      const isRotationOn = Boolean(data.settings.rotationEnabled);
      settings.rotation = {
        enabled: isRotationOn,
        intervalSeconds: isRotationOn ? (data.settings.rotationIntervalSeconds ?? 86400) : null
      };
      settings.passwordRequirements = {
        length: data.settings.pwLength ?? defaultPwLength,
        required: {
          uppercase: data.settings.pwUppercase ?? 0,
          lowercase: data.settings.pwLowercase ?? 0,
          digits: data.settings.pwDigits ?? 0,
          symbols: data.settings.pwSymbols ?? 0
        },
        ...(data.settings.pwAllowedSymbols
          ? { allowedSymbols: data.settings.pwAllowedSymbols }
          : {})
      };
    } else {
      delete settings.rotation;
      delete settings.passwordRequirements;
    }

    updateTemplate.mutate(
      {
        templateId,
        policies: data.policies,
        gatewayId: data.gatewayId,
        gatewayPoolId: data.gatewayPoolId,
        settings,
        recordingConnectionId:
          data.recordingStorageBackend === "postgres" ? null : data.recordingConnectionId
      },
      {
        onError: (error) => {
          if (axios.isAxiosError(error)) {
            const responseData = error.response?.data as TApiErrors | undefined;
            if (responseData?.error === ApiErrorTypes.ValidationError) {
              const maskingIssue = responseData.message.find((issue) =>
                issue.path.join(".").includes("sessionLogMaskingPatterns")
              );
              if (maskingIssue) {
                setError("settings.sessionLogMaskingPatterns", {
                  type: "server",
                  message: maskingIssue.message
                });
                return;
              }
              // Surface the specific validation issue rather than the opaque generic toast.
              createNotification({
                type: "error",
                text: responseData.message[0]?.message ?? "更新模板失败"
              });
              return;
            }
            const msg = (error.response?.data as { message?: string })?.message;
            createNotification({
              type: "error",
              text: typeof msg === "string" ? msg : "更新模板失败"
            });
            return;
          }
          createNotification({ type: "error", text: "更新模板失败" });
        },
        // oxlint-disable-next-line react/no-unstable-nested-components -- a callback that builds a toast, not a component
        onSuccess: async (result) => {
          createNotification({ type: "success", text: "模板已更新" });
          const { corsProbeUrl } = result as { corsProbeUrl?: string | null };
          if (corsProbeUrl) {
            try {
              await fetch(corsProbeUrl, { mode: "cors" });
            } catch {
              createNotification(
                {
                  title: "未配置存储 CORS",
                  type: "warning",
                  text: "会话回放需要存储桶或存储账户允许来自此源的 GET 请求。",
                  callToAction: (
                    <a
                      href={PamDocsUrls.sessions.externalStorage}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs underline"
                    >
                      CORS 配置文档
                    </a>
                  )
                },
                { autoClose: 10000 }
              );
            }
          }
        }
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-4 p-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">策略</CardTitle>
          <CardDescription>
            适用于以下对象的策略： {typeName} 个使用此模板的账户。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {applicablePolicies.map((p) => {
            const Editor = POLICY_EDITORS[p.key]!;
            return (
              <Editor
                key={`${p.key}:${discards}`}
                accountType={template.type as PamAccountType}
                label={p.label}
                description={p.description}
                value={policies[p.key]}
                onChange={(value) => {
                  const next = { ...policies };
                  if (value === null || value === undefined) delete next[p.key];
                  else next[p.key] = value;
                  if (p.key === PamPolicyType.RequiresApproval && value !== true) {
                    approvalDependentPolicies.forEach((key) => delete next[key]);
                  }
                  setValue("policies", next, { shouldDirty: true });
                }}
              />
            );
          })}
        </CardContent>
      </Card>

      {isRotatableTemplateType && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base">凭据设置</CardTitle>
            <CardDescription>
              使用此模板的账户凭据的轮换方式，以及生成密码的格式。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {/* Requirements are a policy independent of rotation: they apply to onboarded credentials and to the
                passwords generated during rotation, so they show whether or not automatic rotation is on. */}
            <div>
              <p className="text-sm font-medium text-foreground">要求</p>
              <p className="text-xs text-muted">
                无论是账户纳管时还是轮换期间生成密码时，所有凭据都必须符合这些规则。
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { name: "settings.pwLength", label: "最小长度" },
                  { name: "settings.pwUppercase", label: "最少大写字母数" },
                  { name: "settings.pwLowercase", label: "最少小写字母数" },
                  { name: "settings.pwDigits", label: "最少数字数" },
                  { name: "settings.pwSymbols", label: "最少符号数" }
                ] as const
              ).map(({ name, label }) => (
                <Controller
                  key={name}
                  control={control}
                  name={name}
                  render={({ field, fieldState }) => (
                    <Field>
                      <FieldLabel>{label}</FieldLabel>
                      <Input
                        type="number"
                        max={name === "settings.pwLength" ? maxPwLength : undefined}
                        value={field.value ?? 0}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                      {name === "settings.pwLength" && !fieldState.error && (
                        <FieldDescription>1 至 {maxPwLength} 个字符</FieldDescription>
                      )}
                      {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                    </Field>
                  )}
                />
              ))}
            </div>
            <Controller
              control={control}
              name="settings.pwAllowedSymbols"
              render={({ field }) => (
                <Field>
                  <FieldLabel>允许的符号</FieldLabel>
                  <Input value={field.value ?? ""} onChange={field.onChange} placeholder="-_.~!*" />
                  <FieldDescription>
                    凭据中可使用的符号。不允许使用引号、反引号、反斜杠、分号和问号。
                  </FieldDescription>
                </Field>
              )}
            />
            <div className="flex flex-col gap-4 border-t border-border pt-4">
              <Controller
                control={control}
                name="settings.rotationEnabled"
                render={({ field }) => (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        自动轮换凭据
                      </p>
                      <p className="text-xs text-muted">
                        Infisical 按固定计划轮换凭据。关闭时，仅在手动触发时轮换凭据。
                      </p>
                    </div>
                    <Toggle
                      variant="pam"
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                )}
              />
              {rotationEnabled &&
                template.rotationImpact &&
                (template.rotationImpact.needsRotationAccount > 0 ? (
                  <Alert variant="warning">
                    <AlertTriangleIcon />
                    <AlertTitle>
                      {template.rotationImpact.needsRotationAccount}{" "}
                      {template.rotationImpact.needsRotationAccount === 1 ? "账户" : "账户"}{" "}
                      暂不轮换
                    </AlertTitle>
                    <AlertDescription>
                      在以下对象上设置轮换账户{" "}
                      {template.rotationImpact.needsRotationAccount === 1 ? "它" : "它们"} 以启用轮换。
                      {template.rotationImpact.willRotate > 0 &&
                        `${template.rotationImpact.willRotate} ${template.rotationImpact.willRotate === 1 ? "account is" : "accounts are"} 已准备好轮换。`}
                    </AlertDescription>
                  </Alert>
                ) : (
                  // Nothing misconfigured: only surface while editing; the warning above always shows (actionable gap).
                  isDirty && (
                    <Alert variant="info">
                      <InfoIcon />
                      <AlertTitle>
                        {template.rotationImpact.willRotate === 0
                          ? "暂无需要轮换的账户"
                          : `${template.rotationImpact.willRotate} ${template.rotationImpact.willRotate === 1 ? "account" : "accounts"} 将执行轮换`}
                      </AlertTitle>
                      <AlertDescription>
                        {template.rotationImpact.willRotate === 0
                          ? "使用此模板的账户将在配置轮换账户后执行轮换。"
                          : "使用此模板的每个账户都有一个轮换账户。"}
                      </AlertDescription>
                    </Alert>
                  )
                ))}
              {rotationEnabled && (
                <Controller
                  control={control}
                  name="settings.rotationIntervalSeconds"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>每隔</FieldLabel>
                      <Select
                        value={String(field.value ?? 86400)}
                        onValueChange={(value) => field.onChange(Number(value))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {getRotationIntervalOptions(savedSettings.rotation?.intervalSeconds).map(
                            (option) => (
                              <SelectItem key={option.seconds} value={String(option.seconds)}>
                                {option.label}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>
                      <FieldDescription>
                        使用此模板的账户自动轮换凭据的频率。
                      </FieldDescription>
                    </Field>
                  )}
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">凭据健康状态</CardTitle>
          <CardDescription>
            Infisical 会检查已存储的凭据是否仍然有效，并在每个账户上显示结果。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <Controller
              control={control}
              name="settings.heartbeatEnabled"
              render={({ field }) => (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">检查凭据</p>
                  <Toggle
                    variant="pam"
                    checked={field.value ?? false}
                    onCheckedChange={field.onChange}
                  />
                </div>
              )}
            />
            {heartbeatEnabled && (
              <Controller
                control={control}
                name="settings.heartbeatIntervalSeconds"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>检查周期：每</FieldLabel>
                    <Select
                      value={String(field.value ?? 86400)}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {getRotationIntervalOptions(savedSettings.heartbeat?.intervalSeconds).map(
                          (option) => (
                            <SelectItem key={option.seconds} value={String(option.seconds)}>
                              {option.label}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      检查使用此模板的账户的频率。
                    </FieldDescription>
                  </Field>
                )}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">系统设置</CardTitle>
          <CardDescription>使用此模板的账户的系统级默认设置。</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Field>
            <FieldLabel>网关</FieldLabel>
            <FieldContent>
              <GatewayPicker
                value={{ gatewayId, gatewayPoolId }}
                onChange={(value) => {
                  setValue("gatewayId", value.gatewayId, { shouldDirty: true });
                  setValue("gatewayPoolId", value.gatewayPoolId, { shouldDirty: true });
                }}
                noGatewayLabel="No Gateway"
                noGatewayIcon={Ban}
              />
              <FieldDescription>
                用于访问账户，除非在账户上进行了覆盖。
              </FieldDescription>
            </FieldContent>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">会话录制</CardTitle>
          <CardDescription>
            使用此模板的账户的会话录像存储位置。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Controller
            name="recordingStorageBackend"
            control={control}
            render={({ field }) => (
              <Field>
                <FieldLabel>存储后端</FieldLabel>
                <FieldContent>
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      const selectedApp = recordingConnections.find(
                        (conn) => conn.id === watch("recordingConnectionId")
                      )?.app;
                      const fitsBackend =
                        v !== "postgres" &&
                        selectedApp !== undefined &&
                        PAM_RECORDING_BACKEND_CONNECTION_APPS[
                          v as TPamExternalRecordingBackend
                        ].includes(selectedApp);
                      if (!fitsBackend) {
                        setValue("recordingConnectionId", null, { shouldDirty: true });
                      }
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="postgres">内部数据库</SelectItem>
                      <SelectItem value="aws-s3">S3 存储桶</SelectItem>
                      <SelectItem value="azure-blob">Azure Blob Storage</SelectItem>
                    </SelectContent>
                  </Select>
                </FieldContent>
              </Field>
            )}
          />

          {requiresRecording && storageBackend === "postgres" && (
            <Alert variant="warning">
              <AlertTriangleIcon />
              <AlertTitle>无法启动账户</AlertTitle>
              <AlertDescription>
                {typeName} 账户需要外部录制存储后端。仍可使用此模板创建账户，但在配置外部存储之前无法启动会话。
              </AlertDescription>
            </Alert>
          )}

          {storageBackend === "postgres" && isSwitchingStorageBackend && (
            <Alert variant="warning">
              <AlertTriangleIcon />
              <AlertTitle>更改存储后端会影响现有录制内容</AlertTitle>
              <AlertDescription>{STORAGE_SWITCH_WARNING}</AlertDescription>
            </Alert>
          )}

          {storageBackend !== "postgres" && (
            <>
              <Alert variant="warning">
                <AlertTriangleIcon />
                <AlertTitle>
                  正在更改 {storageBackend === "azure-blob" ? "容器" : "存储桶"} 影响现有录制
                </AlertTitle>
                <AlertDescription>
                  现有录制内容将保留在旧的{" "}
                  {storageBackend === "azure-blob" ? "容器" : "存储桶"}。请按相同名称将其复制过去，以便继续回放。 {STORAGE_SWITCH_WARNING}
                </AlertDescription>
              </Alert>

              <Controller
                name="recordingConnectionId"
                control={control}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor="template-recording-connection">连接</FieldLabel>
                    <FieldContent>
                      <RecordingConnectionPicker
                        id="template-recording-connection"
                        value={field.value}
                        onChange={field.onChange}
                        apps={backendConnectionApps}
                        isError={Boolean(fieldState.error)}
                      />
                      {fieldState.error ? (
                        <FieldError>{fieldState.error.message}</FieldError>
                      ) : (
                        <FieldDescription>
                          该 {backendConnectionNames} 用于访问{" "}
                          {storageBackend === "azure-blob" ? "容器" : "存储桶"}.
                        </FieldDescription>
                      )}
                    </FieldContent>
                  </Field>
                )}
              />

              {storageBackend === "azure-blob" && (
                <>
                  <Controller
                    name="azureContainer"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field>
                        <FieldLabel>容器</FieldLabel>
                        <FieldContent>
                          <Input
                            {...field}
                            placeholder="pam-recordings"
                            isError={!!fieldState.error}
                          />
                          <FieldError>{fieldState.error?.message}</FieldError>
                        </FieldContent>
                      </Field>
                    )}
                  />
                  <Controller
                    name="azureKeyPrefix"
                    control={control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel>Blob 名称前缀（可选）</FieldLabel>
                        <FieldContent>
                          <Input {...field} placeholder="pam-recordings/" />
                          <FieldDescription>
                            容器中 Blob 名称的可选前缀。
                          </FieldDescription>
                        </FieldContent>
                      </Field>
                    )}
                  />
                </>
              )}

              {storageBackend === "aws-s3" && (
                <>
                  <Controller
                    name="s3Bucket"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field>
                        <FieldLabel>S3 存储桶</FieldLabel>
                        <FieldContent>
                          <Input
                            {...field}
                            placeholder="my-recordings-bucket"
                            isError={!!fieldState.error}
                          />
                          <FieldError>{fieldState.error?.message}</FieldError>
                        </FieldContent>
                      </Field>
                    )}
                  />

                  {recordingConnectionApp !== AppConnection.S3Compatible && (
                    <Controller
                      name="s3Region"
                      control={control}
                      render={({ field }) => (
                        <Field>
                          <FieldLabel>区域</FieldLabel>
                          <FieldContent>
                            <Input {...field} placeholder="us-east-1" />
                          </FieldContent>
                        </Field>
                      )}
                    />
                  )}

                  <Controller
                    name="s3KeyPrefix"
                    control={control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel>密钥前缀（可选）</FieldLabel>
                        <FieldContent>
                          <Input {...field} placeholder="pam-recordings/" />
                          <FieldDescription>S3 对象键的可选前缀。</FieldDescription>
                        </FieldContent>
                      </Field>
                    )}
                  />
                </>
              )}
            </>
          )}

          {supportsSessionLogMasking && (
            <div className="flex flex-col gap-4 border-t border-border pt-6">
              <div>
                <p className="text-sm font-medium text-foreground">会话日志脱敏</p>
                <p className="text-xs text-muted">
                  使用此模板的账户在录像中需要脱敏的内容。
                </p>
              </div>

              <Controller
                control={control}
                name="settings.sessionLogMaskingBuiltInDetection"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>
                        内置检测
                        <Badge variant="success">推荐</Badge>
                      </FieldTitle>
                      <FieldDescription>
                        来自已知提供商的 API 密钥和令牌，以及账户自身的凭据，都会自动脱敏。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      variant="pam"
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                    />
                  </Field>
                )}
              />

              <Controller
                control={control}
                name="settings.sessionLogMaskingPatterns"
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>自定义模式</FieldLabel>
                    <FieldContent>
                      <TextArea
                        rows={5}
                        placeholder={"acme_[a-z0-9]{24}\ninternal-vault://\\S+"}
                        value={field.value ?? ""}
                        isError={!!fieldState.error}
                        onChange={(e) => {
                          const val = e.target.value;
                          field.onChange(val.trim() ? val : "");
                        }}
                      />
                      <FieldDescription>每行一个正则表达式。</FieldDescription>
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div aria-hidden className="h-8 shrink-0" />
      {isDirty && (
        <SheetSaveBar
          isPending={updateTemplate.isPending}
          onDiscard={() => {
            reset();
            setDiscards((count) => count + 1);
          }}
        />
      )}
    </form>
  );
};

export const TemplateDetailSheet = ({ isOpen, templateId, onOpenChange }: Props) => {
  const { data: template, isLoading } = useGetPamAccountTemplate(isOpen ? templateId : undefined);
  const { tab, setTab } = usePamSheetState("templateId");
  const [isFormDirty, setIsFormDirty] = useState(false);

  const { map: accountTypeMap } = usePamAccountTypeMap();
  const accountType = template?.type as PamAccountType | undefined;
  const typeInfo = accountType ? accountTypeMap[accountType] : undefined;

  const metadata = template
    ? [
        ...(template.description ? [{ label: "描述", value: template.description }] : []),
        {
          label: "账户",
          value: `${template.accountCount ?? 0} using this template`
        },
        { label: "已创建", value: formatDetailDate(template.createdAt) }
      ]
    : [];

  const tabContent: Partial<Record<PamSheetTab, JSX.Element | null>> = {
    [PamSheetTab.General]: templateId ? (
      <SettingsTab templateId={templateId} onDirtyChange={setIsFormDirty} />
    ) : null,
    [PamSheetTab.Configuration]: templateId ? (
      <ConfigurationTab templateId={templateId} onDirtyChange={setIsFormDirty} />
    ) : null
  };

  return (
    <PamDetailSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isLoading={isLoading}
      accountType={accountType}
      title={template?.name}
      typeBadge={typeInfo?.name}
      activeTab={tab}
      onTabChange={setTab}
      icon={
        accountType ? (
          <div className="mb-4 flex size-16 items-center justify-center rounded-lg border border-border bg-container">
            <AccountPlatformIcon accountType={accountType} size={40} />
          </div>
        ) : undefined
      }
      metadata={metadata}
      tabs={PAM_TEMPLATE_TABS.map((tabDef) => ({
        value: tabDef.value,
        label: tabDef.label,
        icon: <tabDef.icon className="mr-1.5 size-4" />,
        content: tabContent[tabDef.value] ?? null
      }))}
      isDirty={isFormDirty}
    />
  );
};

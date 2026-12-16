import { type HTMLAttributes, useId, useRef, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Select } from "@infisical/cipher/ui/select";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import {
  Sheet,
  SheetAside,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Switch } from "@infisical/cipher/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@infisical/cipher/ui/tabs";
import { SmallText } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { useParams } from "@tanstack/react-router";
import { format } from "date-fns";

import { cleanOutputMasking, parseOutputMasking } from "@app/helpers/pamColumnMasking";
import { hasPolicyNumberError } from "@app/helpers/pamPolicies";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  accountTypeRequiresRecording,
  getRotationIntervalOptions,
  isRotatablePamAccountType,
  maxGeneratedPasswordLength,
  pamAccountTypeSupportsSessionLogMasking,
  PamPolicyType,
  type TPamAccountTemplateDetail,
  type TPamAccountTypeMetadata,
  type TUpdatePamAccountTemplateDTO
} from "@app/hooks/api/pam";
import { PamSheetTab } from "@app/hooks/usePamSheetState";
import { providerMedia } from "@app/pages/v4/components/provider-label";
import { ProviderLogo } from "@app/pages/v4/components/provider-logo";

import { errorMessage, failed, saved, toast } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { GatewayPicker } from "../../networking/gateway-picker";
import { SaveFooterSlot, SheetSaveFooter, useSheetDiscardGuard } from "../sheet-save";
import {
  BooleanPolicyEditor,
  CommandBlockingEditor,
  DurationPolicyEditor,
  MaxRowsReturnedEditor,
  OutputMaskingPolicyEditor,
  type PolicyEditorProps
} from "./policy-editors";

const POLICY_EDITORS: Partial<
  Record<PamPolicyType, (props: PolicyEditorProps) => React.JSX.Element>
> = {
  [PamPolicyType.RequiresApproval]: BooleanPolicyEditor,
  [PamPolicyType.AllowAutoApproval]: BooleanPolicyEditor,
  [PamPolicyType.AllowBreakGlass]: BooleanPolicyEditor,
  [PamPolicyType.RequireMfa]: BooleanPolicyEditor,
  [PamPolicyType.RequireReason]: BooleanPolicyEditor,
  [PamPolicyType.MaxSessionDuration]: DurationPolicyEditor,
  [PamPolicyType.CommandBlocking]: CommandBlockingEditor,
  [PamPolicyType.OutputMasking]: OutputMaskingPolicyEditor,
  [PamPolicyType.MaxRowsReturned]: MaxRowsReturnedEditor
};

const APPROVAL_DEPENDENT_POLICIES = [
  PamPolicyType.AllowAutoApproval,
  PamPolicyType.AllowBreakGlass
];
const DEFAULT_INTERVAL = 86400;

type Policies = Record<string, unknown>;
type TabProps = {
  template: TPamAccountTemplateDetail;
  panel: HTMLAttributes<HTMLDivElement>;
  onDirtyChange: (dirty: boolean) => void;
};

const settingsOf = (template: TPamAccountTemplateDetail) =>
  (template.settings ?? {}) as Record<string, unknown>;
const policiesOf = (template: TPamAccountTemplateDetail) => (template.policies ?? {}) as Policies;

const stable = (value: unknown) =>
  JSON.stringify(value, (_key, entry: unknown) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? Object.fromEntries(
          Object.entries(entry as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
        )
      : entry
  );
const same = (a: unknown, b: unknown) => stable(a) === stable(b);

const isEmptyMasking = (value: unknown) => cleanOutputMasking(parseOutputMasking(value)) === null;

const cleanPolicies = (policies: Policies) => {
  const out: Policies = {};
  Object.entries(policies).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    if (typeof value === "string" && !value.trim()) return;
    if (key === PamPolicyType.OutputMasking && isEmptyMasking(value)) return;
    out[key] = value;
  });
  if (out[PamPolicyType.RequiresApproval] !== true)
    APPROVAL_DEPENDENT_POLICIES.forEach((dependent) => delete out[dependent]);
  return out;
};

const useTemplateSave = (template: TPamAccountTemplateDetail) => {
  const update = useV4Adapter("pam").useUpdateTemplate();
  const save = async (patch: Omit<TUpdatePamAccountTemplateDTO, "templateId">) => {
    try {
      const result = await update.mutateAsync({ templateId: template.id, ...patch });
      saved("Template updated");
      return result;
    } catch (error) {
      failed("Could not update the template", error);
      return undefined;
    }
  };
  return { save, pending: update.isPending };
};

const intervalOptions = (current?: number | null) =>
  getRotationIntervalOptions(current).map((option) => ({
    value: String(option.seconds),
    label: option.label
  }));

type Requirements = {
  length: number;
  uppercase: number;
  lowercase: number;
  digits: number;
  symbols: number;
  allowedSymbols: string;
};

const REQUIREMENT_FIELDS = [
  { key: "length", label: "最小长度" },
  { key: "uppercase", label: "最少大写字母数" },
  { key: "lowercase", label: "最少小写字母数" },
  { key: "digits", label: "最少数字数" },
  { key: "symbols", label: "最少符号数" }
] as const;

const requirementsOf = (
  template: TPamAccountTemplateDetail,
  defaultLength: number
): Requirements => {
  const pw = (settingsOf(template).passwordRequirements ?? {}) as {
    length?: number;
    required?: Partial<Record<"uppercase" | "lowercase" | "digits" | "symbols", number>>;
    allowedSymbols?: string;
  };
  return {
    length: pw.length ?? defaultLength,
    uppercase: pw.required?.uppercase ?? 1,
    lowercase: pw.required?.lowercase ?? 1,
    digits: pw.required?.digits ?? 1,
    symbols: pw.required?.symbols ?? 1,
    allowedSymbols: pw.allowedSymbols ?? "-_.~!*"
  };
};

const requirementErrors = (values: Requirements, maxLength: number) => {
  const errors: Partial<Record<keyof Requirements, string>> = {};
  (["uppercase", "lowercase", "digits", "symbols"] as const).forEach((key) => {
    if (values[key] < 0) errors[key] = "Cannot be negative";
  });
  const total = values.uppercase + values.lowercase + values.digits + values.symbols;
  if (values.length < 1 || values.length > maxLength)
    errors.length = `Length must be between 1 and ${maxLength}`;
  else if (total === 0) errors.length = "Require at least one character type";
  else if (total > values.length) errors.length = "Length must be at least the sum of the minimums";
  return errors;
};

type Schedule = { enabled: boolean; intervalSeconds: number };

const scheduleOf = (template: TPamAccountTemplateDetail, key: "rotation" | "heartbeat") => {
  const schedule = (settingsOf(template)[key] ?? {}) as {
    enabled?: boolean;
    intervalSeconds?: number | null;
  };
  return {
    enabled: Boolean(schedule.enabled),
    intervalSeconds: schedule.intervalSeconds ?? DEFAULT_INTERVAL
  };
};

const RotationImpact = ({ template }: { template: TPamAccountTemplateDetail }) => {
  const impact = template.rotationImpact;
  if (!impact || impact.needsRotationAccount === 0) return null;
  const one = impact.needsRotationAccount === 1;
  const ready =
    impact.willRotate > 0
      ? ` ${impact.willRotate} ${impact.willRotate === 1 ? "account is" : "accounts are"} ready to rotate.`
      : "";
  return (
    <Alert
      tone="warn"
      title={`${impact.needsRotationAccount} ${one ? "account" : "accounts"} 暂不轮换`}
    >
      {`在 ${one ? "it" : "them"} 上设置轮换账户以启用轮换。${ready}`}
    </Alert>
  );
};

type Recording = {
  backend: "postgres" | "aws-s3";
  connectionId: string | null;
  bucket: string;
  region: string;
  keyPrefix: string;
};

const recordingOf = (template: TPamAccountTemplateDetail): Recording => {
  const settings = settingsOf(template);
  const s3 = (settings.recordingS3Config ?? {}) as Record<string, string>;
  return {
    backend: (settings.recordingStorageBackend as Recording["backend"] | undefined) ?? "postgres",
    connectionId: template.recordingConnectionId ?? null,
    bucket: s3.bucket ?? "",
    region: s3.region ?? "",
    keyPrefix: s3.keyPrefix ?? ""
  };
};

const probeCors = async (url: string) => {
  try {
    await fetch(url, { mode: "cors" });
  } catch {
    toast({
      tone: "bad",
      title: "存储桶未配置 CORS",
      description: "会话回放需要存储桶允许来自此源的 GET 请求。",
      action: {
        label: "CORS 配置文档",
        onClick: () =>
          window.open(
            "https://infisical.com/docs/documentation/platform/pam/recording-storage",
            "_blank",
            "noopener,noreferrer"
          )
      }
    });
  }
};

type Masking = { builtIn: boolean; patterns: string };

type GeneralDraft = {
  policies: Policies;
  requirements: Requirements;
  rotation: Schedule;
  heartbeat: Schedule;
  gateway: { gatewayId: string | null; gatewayPoolId: string | null };
  recording: Recording;
  masking: Masking;
};

const generalOf = (template: TPamAccountTemplateDetail): GeneralDraft => {
  const settings = settingsOf(template);
  return {
    policies: policiesOf(template),
    requirements: requirementsOf(template, Math.min(32, maxGeneratedPasswordLength(template.type))),
    rotation: scheduleOf(template, "rotation"),
    heartbeat: scheduleOf(template, "heartbeat"),
    gateway: {
      gatewayId: template.gatewayId ?? null,
      gatewayPoolId: template.gatewayPoolId ?? null
    },
    recording: recordingOf(template),
    masking: {
      builtIn: settings.sessionLogMaskingBuiltInDetection === true,
      patterns:
        typeof settings.sessionLogMaskingPatterns === "string"
          ? settings.sessionLogMaskingPatterns
          : ""
    }
  };
};

const changedParts = (draft: GeneralDraft, stored: GeneralDraft) => ({
  policies: !same(cleanPolicies(draft.policies), cleanPolicies(stored.policies)),
  requirements: !same(draft.requirements, stored.requirements),
  rotation: !same(draft.rotation, stored.rotation),
  heartbeat: !same(draft.heartbeat, stored.heartbeat),
  gateway: !same(draft.gateway, stored.gateway),
  recording: !same(draft.recording, stored.recording),
  masking: !same(draft.masking, stored.masking)
});

const PoliciesCard = ({
  template,
  meta,
  policies,
  onChange
}: {
  template: TPamAccountTemplateDetail;
  meta?: TPamAccountTypeMetadata;
  policies: Policies;
  onChange: (policies: Policies) => void;
}) => {
  const requiresApproval = policies[PamPolicyType.RequiresApproval] === true;
  const applicable = (meta?.applicablePolicies ?? []).filter(
    (policy) =>
      POLICY_EDITORS[policy.key] &&
      (!APPROVAL_DEPENDENT_POLICIES.includes(policy.key) || requiresApproval)
  );

  return (
    <SettingsCard title="策略">
      {applicable.length ? (
        <Stack gap={20}>
          {applicable.map((policy) => {
            const Editor = POLICY_EDITORS[policy.key]!;
            return (
              <Editor
                key={policy.key}
                policy={policy}
                accountType={template.type}
                value={policies[policy.key]}
                onChange={(value) => onChange({ ...policies, [policy.key]: value })}
              />
            );
          })}
        </Stack>
      ) : (
        <SmallText muted>没有适用于此账户类型的策略。</SmallText>
      )}
    </SettingsCard>
  );
};

const RequirementsCard = ({
  values,
  errors,
  maxLength,
  onChange
}: {
  values: Requirements;
  errors: Partial<Record<keyof Requirements, string>>;
  maxLength: number;
  onChange: (values: Requirements) => void;
}) => {
  const edit = (patch: Partial<Requirements>) => onChange({ ...values, ...patch });
  return (
    <SettingsCard
      title="凭据要求"
      description="在初始配置和轮换时生效。"
    >
      <Stack gap={16}>
        <Grid columns={2} gap={12}>
          {REQUIREMENT_FIELDS.map(({ key, label }) => (
            <Field
              key={key}
              label={label}
              error={errors[key]}
              description={key === "length" ? `1 到 ${maxLength} 个字符` : undefined}
            >
              <Input
                type="number"
                width="xs"
                max={key === "length" ? maxLength : undefined}
                value={String(values[key])}
                invalid={Boolean(errors[key])}
                onChange={(event) => edit({ [key]: Number(event.target.value) })}
                onWheel={(event) => event.currentTarget.blur()}
              />
            </Field>
          ))}
        </Grid>
        <Field
          label="允许的符号"
          description="不允许包含引号、反引号、反斜杠、分号和问号。"
        >
          <Input
            mono
            placeholder="-_.~!*"
            value={values.allowedSymbols}
            onChange={(event) => edit({ allowedSymbols: event.target.value })}
          />
        </Field>
      </Stack>
    </SettingsCard>
  );
};

const ScheduleCard = ({
  value,
  storedInterval,
  title,
  description,
  switchLabel,
  intervalLabel,
  onChange,
  children
}: {
  value: Schedule;
  storedInterval: number;
  title: string;
  description?: string;
  switchLabel: string;
  intervalLabel: string;
  onChange: (value: Schedule) => void;
  children?: React.ReactNode;
}) => (
  <SettingsCard
    title={title}
    description={description}
    action={
      <Switch
        aria-label={switchLabel}
        checked={value.enabled}
        onCheckedChange={(enabled) => onChange({ ...value, enabled })}
      />
    }
  >
    {value.enabled && (
      <Stack gap={16}>
        {children}
        <Field label={intervalLabel}>
          <Select
            label={intervalLabel}
            width="md"
            value={String(value.intervalSeconds)}
            options={intervalOptions(storedInterval)}
            onValueChange={(next) => onChange({ ...value, intervalSeconds: Number(next) })}
          />
        </Field>
      </Stack>
    )}
  </SettingsCard>
);

const GatewayCard = ({
  value,
  onChange
}: {
  value: GeneralDraft["gateway"];
  onChange: (value: GeneralDraft["gateway"]) => void;
}) => (
  <SettingsCard title="网关">
    <Field description="用于访问账户，除非在账户上进行了覆盖。">
      <GatewayPicker
        label="网关"
        noGatewayLabel="No gateway"
        value={value}
        onChange={onChange}
      />
    </Field>
  </SettingsCard>
);

const recordingErrors = (values: Recording) => {
  const isS3 = values.backend === "aws-s3";
  return {
    connectionId: isS3 && !values.connectionId ? "Select a connection" : undefined,
    bucket: isS3 && !values.bucket.trim() ? "Bucket is required" : undefined
  };
};

const RecordingCard = ({
  template,
  typeName,
  values,
  showErrors,
  onChange
}: {
  template: TPamAccountTemplateDetail;
  typeName: string;
  values: Recording;
  showErrors: boolean;
  onChange: (values: Recording) => void;
}) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const { data: projectId = "" } = useV4Adapter("access").usePamProjectId(orgId);
  const { data: connections = [] } = useV4Adapter("pam").useRecordingConnections(projectId);
  const edit = (patch: Partial<Recording>) => onChange({ ...values, ...patch });
  const isS3 = values.backend === "aws-s3";
  const connectionApp = connections.find(
    (connection) => connection.id === values.connectionId
  )?.app;
  const errors: Partial<ReturnType<typeof recordingErrors>> = showErrors
    ? recordingErrors(values)
    : {};

  return (
    <SettingsCard title="会话录制">
      <Stack gap={16}>
        <Field label="存储后端">
          <Select
            label="存储后端"
            value={values.backend}
            options={[
              { value: "postgres", label: "内部数据库" },
              { value: "aws-s3", label: "S3 存储桶" }
            ]}
            onValueChange={(backend) => edit({ backend: backend as Recording["backend"] })}
          />
        </Field>
        {accountTypeRequiresRecording(template.type) && !isS3 && (
          <Alert tone="warn" title="无法启动账户">
            {`${typeName} 账户需要外部录制存储。仍可使用此模板创建账户，但在配置完成前无法启动会话。`}
          </Alert>
        )}
        {isS3 && (
          <>
            <Alert tone="warn" title="更改存储桶会影响现有录制内容">
              录制文件仍保留在旧存储桶中，除非您逐个迁移对象，否则将无法访问。轮换凭据时请保持相同的存储桶和键前缀。
            </Alert>
            <Field
              label="连接"
              error={errors.connectionId}
              description={
                connections.length
                  ? undefined
                  : "未找到 AWS 或兼容 S3 的存储连接。请在“应用连接”页面中创建一个。"
              }
            >
              <Combobox
                label="连接"
                placeholder="选择连接"
                value={values.connectionId ?? ""}
                invalid={Boolean(errors.connectionId)}
                options={connections.map((connection) => ({
                  value: connection.id,
                  label: connection.name,
                  meta: connection.providerName,
                  media: providerMedia("app-connection", connection.app)
                }))}
                onValueChange={(connectionId) => edit({ connectionId: connectionId || null })}
              />
            </Field>
            <Field label="存储桶" error={errors.bucket}>
              <Input
                mono
                placeholder="my-recordings-bucket"
                value={values.bucket}
                invalid={Boolean(errors.bucket)}
                onChange={(event) => edit({ bucket: event.target.value })}
              />
            </Field>
            {connectionApp !== AppConnection.S3Compatible && (
              <Field label="区域">
                <Input
                  mono
                  width="md"
                  placeholder="us-east-1"
                  value={values.region}
                  onChange={(event) => edit({ region: event.target.value })}
                />
              </Field>
            )}
            <Field label="密钥前缀" optional>
              <Input
                mono
                placeholder="pam-recordings/"
                value={values.keyPrefix}
                onChange={(event) => edit({ keyPrefix: event.target.value })}
              />
            </Field>
          </>
        )}
      </Stack>
    </SettingsCard>
  );
};

const MaskingCard = ({
  values,
  onChange
}: {
  values: Masking;
  onChange: (values: Masking) => void;
}) => (
  <SettingsCard title="会话日志脱敏">
    <Stack gap={16}>
      <Switch
        layout="row"
        label={
          <Inline gap={8} align="center">
            内置检测
            <Badge tone="ok">推荐</Badge>
          </Inline>
        }
        description="来自已知提供商的 API 密钥和令牌，以及账户自身的凭据，都会自动脱敏。"
        checked={values.builtIn}
        onCheckedChange={(builtIn) => onChange({ ...values, builtIn })}
      />
      <Field label="自定义模式" description="每行一个正则表达式。">
        <Textarea
          mono
          rows={5}
          placeholder={"acme_[a-z0-9]{24}\ninternal-vault://\\S+"}
          value={values.patterns}
          onChange={(event) => onChange({ ...values, patterns: event.target.value })}
        />
      </Field>
    </Stack>
  </SettingsCard>
);

const generalSettings = (
  template: TPamAccountTemplateDetail,
  draft: GeneralDraft,
  changed: ReturnType<typeof changedParts>,
  connectionApp?: AppConnection
) => {
  const settings: Record<string, unknown> = { ...settingsOf(template) };
  const { requirements, recording, masking } = draft;
  if (changed.requirements)
    settings.passwordRequirements = {
      length: requirements.length,
      required: {
        uppercase: requirements.uppercase,
        lowercase: requirements.lowercase,
        digits: requirements.digits,
        symbols: requirements.symbols
      },
      ...(requirements.allowedSymbols ? { allowedSymbols: requirements.allowedSymbols } : {})
    };
  (["rotation", "heartbeat"] as const).forEach((key) => {
    if (changed[key])
      settings[key] = {
        enabled: draft[key].enabled,
        intervalSeconds: draft[key].enabled ? draft[key].intervalSeconds : null
      };
  });
  if (changed.recording) {
    settings.recordingStorageBackend = recording.backend;
    if (recording.backend === "aws-s3" && recording.bucket)
      settings.recordingS3Config = {
        bucket: recording.bucket,
        ...(connectionApp === AppConnection.S3Compatible
          ? {}
          : { region: recording.region || "us-east-1" }),
        ...(recording.keyPrefix ? { keyPrefix: recording.keyPrefix } : {})
      };
    else delete settings.recordingS3Config;
  }
  if (changed.masking) {
    settings.sessionLogMaskingBuiltInDetection = masking.builtIn;
    if (masking.patterns.trim()) settings.sessionLogMaskingPatterns = masking.patterns.trim();
    else delete settings.sessionLogMaskingPatterns;
  }
  return settings;
};

const GeneralTab = ({
  template,
  meta,
  panel,
  onDirtyChange
}: TabProps & { meta?: TPamAccountTypeMetadata }) => {
  const { orgId } = useParams({ from: v4Path("/organizations/$orgId") });
  const { data: projectId = "" } = useV4Adapter("access").usePamProjectId(orgId);
  const { data: connections = [] } = useV4Adapter("pam").useRecordingConnections(projectId);
  const { save, pending } = useTemplateSave(template);
  const stored = generalOf(template);
  const [draft, setDraftState] = useState<GeneralDraft | null>(null);
  // Policy editors keep a half-typed entry and its error in their own state, so discarding remounts them.
  const [discards, setDiscards] = useState(0);
  const draftRef = useRef(draft);
  const values = draft ?? stored;
  const changed = changedParts(values, stored);
  const dirty = Object.values(changed).some(Boolean);
  const setDraft = (next: GeneralDraft | null) => {
    draftRef.current = next;
    setDraftState(next);
    onDirtyChange(Boolean(next) && Object.values(changedParts(next!, stored)).some(Boolean));
  };
  const edit = (patch: Partial<GeneralDraft>) => setDraft({ ...values, ...patch });
  const typeName = meta?.name ?? template.type;
  const showGatewaySettings = meta?.requiresGateway !== false;
  const rotatable = isRotatablePamAccountType(template.type);
  const maxLength = maxGeneratedPasswordLength(template.type);
  const requirementProblems =
    rotatable && changed.requirements ? requirementErrors(values.requirements, maxLength) : {};
  const recordingProblems =
    showGatewaySettings && changed.recording ? recordingErrors(values.recording) : {};
  const hasErrors =
    Object.keys(requirementProblems).length > 0 ||
    Object.values(recordingProblems).some(Boolean) ||
    (changed.policies && hasPolicyNumberError(values.policies));

  const submit = async () => {
    if (hasErrors) return;
    const submitted = draft;
    const connectionApp = connections.find(
      (connection) => connection.id === values.recording.connectionId
    )?.app;
    const settingsChanged =
      changed.requirements ||
      changed.rotation ||
      changed.heartbeat ||
      changed.recording ||
      changed.masking;
    const result = await save({
      ...(changed.policies ? { policies: cleanPolicies(values.policies) } : {}),
      ...(settingsChanged
        ? { settings: generalSettings(template, values, changed, connectionApp) }
        : {}),
      ...(changed.gateway ? values.gateway : {}),
      ...(changed.recording
        ? {
            recordingConnectionId:
              values.recording.backend === "aws-s3" ? values.recording.connectionId : null
          }
        : {})
    });
    if (!result) return;
    if (draftRef.current === submitted) setDraft(null);
    else onDirtyChange(true);
    if (changed.recording && result.corsProbeUrl) await probeCors(result.corsProbeUrl);
  };

  return (
    <>
      <SheetBody {...panel}>
        <Stack gap={16}>
          <PoliciesCard
            key={discards}
            template={template}
            meta={meta}
            policies={values.policies}
            onChange={(policies) => edit({ policies })}
          />
          {rotatable && (
            <>
              <RequirementsCard
                values={values.requirements}
                errors={requirementProblems}
                maxLength={maxLength}
                onChange={(requirements) => edit({ requirements })}
              />
              <ScheduleCard
                value={values.rotation}
                storedInterval={stored.rotation.intervalSeconds}
                title="自动轮换"
                description="关闭时，仅在手动触发时才会轮换凭据。"
                switchLabel="Automatically rotate credentials"
                intervalLabel="Rotate every"
                onChange={(rotation) => edit({ rotation })}
              >
                <RotationImpact template={template} />
              </ScheduleCard>
            </>
          )}
          <ScheduleCard
            value={values.heartbeat}
            storedInterval={stored.heartbeat.intervalSeconds}
            title="凭据健康状态"
            description="检查已存储的凭据是否仍然有效，并在每个账户上显示结果。"
            switchLabel="Check credentials"
            intervalLabel="Check every"
            onChange={(heartbeat) => edit({ heartbeat })}
          />
          {showGatewaySettings && (
            <>
              <GatewayCard value={values.gateway} onChange={(gateway) => edit({ gateway })} />
              <RecordingCard
                template={template}
                typeName={typeName}
                values={values.recording}
                showErrors={changed.recording}
                onChange={(recording) => edit({ recording })}
              />
              {pamAccountTypeSupportsSessionLogMasking(template.type) && (
                <MaskingCard values={values.masking} onChange={(masking) => edit({ masking })} />
              )}
            </>
          )}
        </Stack>
      </SheetBody>
      <SheetSaveFooter
        dirty={dirty}
        pending={pending}
        disabledReason={hasErrors ? "Fix the highlighted fields first" : undefined}
        onDiscard={() => {
          setDraft(null);
          setDiscards((count) => count + 1);
        }}
        onSave={submit}
      />
    </>
  );
};

type Details = { name: string; description: string };

const DetailsTab = ({ template, panel, onDirtyChange }: TabProps) => {
  const { save, pending } = useTemplateSave(template);
  const stored: Details = { name: template.name, description: template.description ?? "" };
  const [draft, setDraftState] = useState<Details | null>(null);
  const draftRef = useRef(draft);
  const values = draft ?? stored;
  const dirty = !same(values, stored);
  const setDraft = (next: Details | null) => {
    draftRef.current = next;
    setDraftState(next);
    onDirtyChange(Boolean(next) && !same(next, stored));
  };
  const edit = (patch: Partial<Details>) => setDraft({ ...values, ...patch });
  const errors = {
    name: values.name.trim() ? undefined : "Name is required",
    description:
      values.description.length > 256 ? "描述请控制在 256 个字符以内" : undefined
  };
  if (!errors.name && values.name.length > 64) errors.name = "Keep the name under 64 characters";
  const hasErrors = Boolean(errors.name || errors.description);

  return (
    <>
      <SheetBody {...panel}>
        <form
          id="pam-template-details"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!dirty || hasErrors) return;
            const submitted = draft;
            const result = await save({
              name: values.name.trim(),
              description: values.description || null
            });
            if (result && draftRef.current === submitted) setDraft(null);
          }}
        >
          <SettingsCard title="详情">
            <Stack gap={16}>
              <Field label="名称" error={errors.name}>
                <Input
                  value={values.name}
                  invalid={Boolean(errors.name)}
                  autoComplete="off"
                  onChange={(event) => edit({ name: event.target.value })}
                />
              </Field>
              <Field label="描述" optional error={errors.description}>
                <Textarea
                  rows={3}
                  value={values.description}
                  aria-invalid={Boolean(errors.description) || undefined}
                  onChange={(event) => edit({ description: event.target.value })}
                />
              </Field>
            </Stack>
          </SettingsCard>
        </form>
      </SheetBody>
      <SheetSaveFooter
        dirty={dirty}
        pending={pending}
        form="pam-template-details"
        disabledReason={hasErrors ? "Fix the highlighted fields first" : undefined}
        onDiscard={() => setDraft(null)}
      />
    </>
  );
};

const TemplateSummary = ({ template }: { template: TPamAccountTemplateDetail }) => (
  <DataList
    variant="props"
    items={[
      ...(template.description ? [["Description", template.description] as [string, string]] : []),
      ["Accounts", `${template.accountCount} using this template`],
      ["Created", format(new Date(template.createdAt), "MMM d, yyyy")]
    ]}
  />
);

const TemplateTabContent = ({
  template,
  tab,
  meta,
  error,
  panel,
  onDirtyChange
}: {
  template?: TPamAccountTemplateDetail;
  tab: PamSheetTab;
  meta?: TPamAccountTypeMetadata;
  error: unknown;
  panel: HTMLAttributes<HTMLDivElement>;
  onDirtyChange: (dirty: boolean) => void;
}) => {
  if (template && tab === PamSheetTab.Configuration)
    return (
      <DetailsTab
        key={template.id}
        template={template}
        panel={panel}
        onDirtyChange={onDirtyChange}
      />
    );
  if (template)
    return (
      <GeneralTab
        key={template.id}
        template={template}
        meta={meta}
        panel={panel}
        onDirtyChange={onDirtyChange}
      />
    );
  return (
    <SheetBody>
      {error ? (
        <EmptyState
          size="sm"
          icon="alert"
          title="无法加载此模板"
          description={errorMessage(error) || "请重试。"}
        />
      ) : (
        <Stack gap={16}>
          <Skeleton height={32} width={240} />
          <Skeleton lines={6} />
        </Stack>
      )}
    </SheetBody>
  );
};

const TEMPLATE_TABS = [
  { value: PamSheetTab.General, label: "常规" },
  { value: PamSheetTab.Configuration, label: "配置" }
];

export const TemplateSheet = ({
  templateId,
  tab,
  onTabChange,
  onClose
}: {
  templateId?: string;
  tab: PamSheetTab;
  onTabChange: (tab: string) => void;
  onClose: () => void;
}) => {
  const pam = useV4Adapter("pam");
  const { data: template, error } = pam.useTemplate(templateId);
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const [dirty, setDirty] = useState(false);
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const guard = useSheetDiscardGuard({
    dirty,
    onClose: () => {
      setDirty(false);
      onClose();
    },
    onTabChange: (next) => {
      setDirty(false);
      onTabChange(next);
    }
  });
  const meta = accountTypes.find((entry) => entry.type === template?.type);
  const tabsId = useId();
  const panel = {
    role: "tabpanel",
    id: `${tabsId}-panel`,
    "aria-labelledby": `${tabsId}-${tab}`
  };

  return (
    <>
      <Sheet open={Boolean(templateId)} onOpenChange={(open) => !open && guard.requestClose()}>
        <SheetContent size="xl">
          <SheetAside
            mainLabel="Template"
            media={meta && <ProviderLogo icon={meta.icon} alt={meta.name} />}
            title={template?.name ?? "模板"}
            badges={template && <Badge tone="outline">{meta?.name ?? template.type}</Badge>}
          >
            {template ? <TemplateSummary template={template} /> : <Skeleton lines={4} />}
          </SheetAside>
          <SheetHeader
            tabs={
              template && (
                <Tabs value={tab} onChange={guard.requestTab}>
                  <TabsList aria-label="模板分区">
                    {TEMPLATE_TABS.map(({ value, label }) => (
                      <TabsTrigger
                        key={value}
                        value={value}
                        id={`${tabsId}-${value}`}
                        aria-controls={panel.id}
                      >
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              )
            }
          />
          <SaveFooterSlot value={footer}>
            <TemplateTabContent
              template={template}
              tab={tab}
              meta={meta}
              error={error}
              panel={panel}
              onDirtyChange={setDirty}
            />
          </SaveFooterSlot>
          {template && <SheetFooter ref={setFooter} />}
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        {...guard.discardDialogProps}
        description="您对此模板未保存的更改将会丢失。"
      />
    </>
  );
};

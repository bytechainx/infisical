import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList, type DataListItem } from "@infisical/cipher/ui/list";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetAside,
  SheetBody,
  SheetContent,
  SheetFooter
} from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Switch } from "@infisical/cipher/ui/switch";
import { Meta, StatusText, Text } from "@infisical/cipher/ui/text";
import { Textarea } from "@infisical/cipher/ui/textarea";

import type {
  TAutoApprovalInputDetails,
  TAutoApprovalInputValue
} from "@app/hooks/api/approvalPolicies";
import {
  PamAccessStatus,
  PamAccessType,
  PamApproverType,
  PamFieldWidget,
  type TPamAccessRequest,
  type TPamAccountListItem,
  type TPamAccountTypeMetadata,
  type TPamApprovalWorkflowStep,
  type TPamFieldDescriptor
} from "@app/hooks/api/pam";
import { ProviderIcon } from "@app/pages/v4/components/provider-icon";
import { ProviderLogo } from "@app/pages/v4/components/provider-logo";

import { failed, readableFailure, saved, toast } from "../../access/toast";
import { copyText } from "../../clipboard";
import { useV4Adapter } from "../../data/adapters";
import type { PamAccessAdapter } from "../../data/pam-access/contract";

const DURATION_OPTIONS = [
  { value: "15m", label: "15 分钟" },
  { value: "1h", label: "1 小时" },
  { value: "4h", label: "4 小时" },
  { value: "1d", label: "1 天" },
  { value: "3d", label: "3 天" },
  { value: "7d", label: "1 周" }
];

const BREAK_GLASS_MIN = 10;
const GRANTED_BY_BREAK_GLASS = "Access granted. The approvers you skipped have been notified.";

const inputKey = (input: { connectionId: string; subject: string }) =>
  `${input.connectionId}:${input.subject}`;

const toInputValues = (
  inputs: TAutoApprovalInputDetails[],
  values: Record<string, string>
): TAutoApprovalInputValue[] =>
  inputs
    .map((input) => ({
      connectionId: input.connectionId,
      subject: input.subject,
      value: values[inputKey(input)]?.trim() ?? ""
    }))
    .filter(({ value }) => value);

const detailValue = (field: TPamFieldDescriptor, value: unknown) => {
  if (typeof value === "boolean") return value ? "Enabled" : "Disabled";
  if (field.widget === PamFieldWidget.Textarea) return <Badge tone="ok">已配置</Badge>;
  return <MiddleTruncate text={String(value)} mono />;
};

type AccountIdentity = Pick<TPamAccountListItem, "id" | "name" | "description" | "accountType">;

const useAccountDetails = (account: AccountIdentity | null, meta?: TPamAccountTypeMetadata) => {
  const { data: full } = useV4Adapter("pam").useAccount(account?.id);
  if (!account) return [];
  const rows = (fields: TPamFieldDescriptor[] = [], source: Record<string, unknown> = {}) =>
    fields
      .filter(
        (field) =>
          !field.secret &&
          source[field.key] !== undefined &&
          source[field.key] !== null &&
          source[field.key] !== ""
      )
      .map((field): DataListItem => [field.label, detailValue(field, source[field.key])]);
  return [
    ...rows(meta?.connectionFields, full?.connectionDetails),
    ...rows(meta?.credentialFields, full?.credentials)
  ];
};

const AccessTypeBadge = ({ accessType }: { accessType: PamAccessType }) =>
  accessType === PamAccessType.Credential ? (
    <Badge tone="warn" icon="key">
      凭据
    </Badge>
  ) : (
    <Badge tone="outline" icon="rocket">
      会话
    </Badge>
  );

export const AccessSheetTitle = ({
  account,
  meta,
  accessType
}: {
  account: AccountIdentity | null;
  meta?: TPamAccountTypeMetadata;
  accessType?: PamAccessType;
}) => (
  <Inline gap={8} align="center">
    <Inline gap={8} align="center" wrap={false}>
      {meta && <ProviderIcon icon={meta.icon} alt={meta.name} size="sm" />}
      <span style={{ overflowWrap: "anywhere" }}>{account?.name ?? "账户"}</span>
    </Inline>
    {meta && <Badge tone="outline">{meta.name}</Badge>}
    {accessType && <AccessTypeBadge accessType={accessType} />}
  </Inline>
);

export const AccountOverview = ({
  account,
  meta
}: {
  account: AccountIdentity | null;
  meta?: TPamAccountTypeMetadata;
}) => {
  const details = useAccountDetails(account, meta);
  if (!account?.description && !details.length) return null;
  return (
    <Stack gap={12}>
      {account?.description && <Text muted>{account.description}</Text>}
      {details.length > 0 && <DataList variant="props" items={details} />}
    </Stack>
  );
};

const ApprovalWorkflow = ({
  steps,
  waiting
}: {
  steps: TPamApprovalWorkflowStep[];
  waiting: boolean;
}) => {
  if (!steps.length) return null;
  return (
    <Stack gap={8}>
      <Text>{`审批工作流，${steps.length} ${steps.length > 1 ? "steps" : "step"}`}</Text>
      {steps.map((step, index) => (
        <Card
          key={step.approvers.map(({ type, name }) => `${type}:${name}`).join(",")}
          size="sm"
          title={`步骤 ${index + 1}`}
          badges={
            waiting ? (
              <StatusText tone="warn" icon="clock">
                等待中
              </StatusText>
            ) : undefined
          }
        >
          <Stack gap={8}>
            <Meta mono={false}>
              {step.requiredApprovals <= 1
                ? "任意一人批准"
                : `需要 ${step.requiredApprovals} 个审批`}
            </Meta>
            <Inline gap={8}>
              {step.approvers.map((approver) => (
                <Badge
                  key={`${approver.type}-${approver.name}`}
                  tone="outline"
                  icon={approver.type === PamApproverType.Group ? "users" : "user"}
                >
                  {approver.type === PamApproverType.Group && approver.memberCount !== undefined
                    ? `${approver.name}, ${approver.memberCount}`
                    : approver.name}
                </Badge>
              ))}
            </Inline>
          </Stack>
        </Card>
      ))}
    </Stack>
  );
};

type RequestTarget = {
  account: TPamAccountListItem;
  accessType: PamAccessType;
};

const announceSubmission = (
  request: TPamAccessRequest | undefined,
  isCredential: boolean,
  isBreakGlass: boolean
) => {
  if (isBreakGlass) {
    saved(GRANTED_BY_BREAK_GLASS);
    return;
  }
  const outcome = request?.autoApproval;
  if (request?.autoApprovedAt) {
    const rule = outcome?.rules.find(({ id }) => id === outcome.approvedByRuleId);
    saved(`Access approved by the auto-approval rule "${rule?.name ?? "auto-approval"}"`);
    return;
  }
  const closest = outcome?.rules
    .map((rule) => ({
      rule,
      failedCount: rule.conditions.filter(({ passed }) => !passed).length,
      passedCount: rule.conditions.filter(({ passed }) => passed).length
    }))
    .sort((a, b) => a.failedCount - b.failedCount || b.passedCount - a.passedCount)[0]?.rule;
  const firstFailure = closest?.conditions.find(({ passed, reason }) => !passed && reason)?.reason;
  const submitted = isCredential
    ? "Credential access request submitted"
    : "Access request submitted";
  if (outcome && closest)
    toast({
      title: submitted,
      description: firstFailure
        ? `未自动批准：${firstFailure}`
        : "未获得自动审批"
    });
  else saved(submitted);
};

const PendingRequest = ({
  isCredential,
  steps,
  canBreakGlass,
  bypassReason,
  onBypassReasonChange,
  pending,
  onBreakGlass
}: {
  isCredential: boolean;
  steps: TPamApprovalWorkflowStep[];
  canBreakGlass: boolean;
  bypassReason: string;
  onBypassReasonChange: (value: string) => void;
  pending: boolean;
  onBreakGlass: () => void;
}) => (
  <Stack gap={24}>
    <Alert
      tone="warn"
      title={
        isCredential
          ? "您的凭据请求正在等待审批"
          : "您的访问请求正在等待审批"
      }
    />
    <ApprovalWorkflow steps={steps} waiting />
    {canBreakGlass && (
      <Card
        title="紧急访问"
        description="立即为自己授予访问权限，无需等待审批人。系统将通知上述审批人，并将您的原因记录在审计日志中。"
        footer={
          <Inline justify="end">
            <Button
              variant="destructive"
              loading={pending}
              disabledReason={
                bypassReason.trim().length < BREAK_GLASS_MIN
                  ? `Give a reason of at least ${BREAK_GLASS_MIN} characters`
                  : undefined
              }
              onClick={onBreakGlass}
            >
              紧急访问
            </Button>
          </Inline>
        }
      >
        <Field label="原因" description={`至少 ${BREAK_GLASS_MIN} 个字符。`} wide>
          <Textarea
            rows={3}
            value={bypassReason}
            placeholder="为什么无法等待审批人审批？"
            onChange={(event) => onBypassReasonChange(event.target.value)}
          />
        </Field>
      </Card>
    )}
  </Stack>
);

const AccessTypeNotice = ({ isCredential }: { isCredential: boolean }) =>
  isCredential ? (
    <Alert tone="warn" title="您正在请求已存储的凭据">
      批准后，您可以直接读取此账户的密码或密钥。该操作在会话之外进行，因此不会被录制，且您复制的凭据在账户轮换前将一直有效。
    </Alert>
  ) : (
    <Alert tone="info" title="您正在请求会话访问权限">
      批准后，您可以在此账户上发起会话。凭据将自动为您注入且永不显示，整个会话也会被录制。
    </Alert>
  );

const AutoApprovalInputFields = ({
  inputs,
  values,
  onChange
}: {
  inputs: TAutoApprovalInputDetails[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) =>
  inputs.map((input) => {
    const key = inputKey(input);
    const ambiguous = inputs.filter(({ label }) => label === input.label).length > 1;
    return (
      <Field
        key={key}
        label={ambiguous ? `来自 ${input.connectionName} 的 ${input.label}` : input.label}
        optional
        wide
        description="当关联记录通过此文件夹的自动审批规则时，请求将立即获得批准。"
      >
        <Input
          maxLength={2048}
          placeholder={input.placeholder}
          value={values[key] ?? ""}
          onChange={(event) => onChange(key, event.target.value)}
        />
      </Field>
    );
  });

type RequestDraft = {
  reason: string;
  duration: string;
  breakGlass: boolean;
  inputs: Record<string, string>;
};

const EMPTY_DRAFT: RequestDraft = {
  reason: "",
  duration: "1h",
  breakGlass: false,
  inputs: {}
};

type AccountApprovers = ReturnType<PamAccessAdapter["useAccountApprovers"]>["data"];

type RequestContext = {
  target: RequestTarget | null;
  account: TPamAccountListItem | null;
  accessType: PamAccessType;
  isCredential: boolean;
  approvers: AccountApprovers;
  loaded: boolean;
  pendingRequestId?: string | null;
  meta?: TPamAccountTypeMetadata;
  title: ReactNode;
  overview: ReactNode;
};

const isDraftDirty = (draft: RequestDraft) =>
  Boolean(
    draft.reason.trim() ||
    draft.duration !== EMPTY_DRAFT.duration ||
    draft.breakGlass ||
    Object.values(draft.inputs).some((value) => value.trim())
  );

const breakGlassIsOnlyWayIn = (account: TPamAccountListItem | null, approvers: AccountApprovers) =>
  Boolean(
    account?.canBreakGlass &&
    approvers &&
    !approvers.autoApprovalOnly &&
    !approvers.steps.some((step) => step.approvers.length > 0)
  );

const validateDraft = (draft: RequestDraft, breakGlass: boolean, requireReason: boolean) => {
  const trimmed = draft.reason.trim();
  if (breakGlass && trimmed.length < BREAK_GLASS_MIN)
    return {
      fields: { reason: `At least ${BREAK_GLASS_MIN} characters for a break-glass request` }
    };
  if (requireReason && !trimmed) return { fields: { reason: "Required" } };
  return true;
};

const requestPayload = (
  accountId: string,
  accessType: PamAccessType,
  draft: RequestDraft,
  breakGlass: boolean,
  inputs: TAutoApprovalInputDetails[] = []
) => {
  const autoApprovalInputs = breakGlass ? [] : toInputValues(inputs, draft.inputs);
  return {
    accountId,
    duration: draft.duration,
    reason: draft.reason.trim() || undefined,
    accessType,
    breakGlass: breakGlass || undefined,
    autoApprovalInputs: autoApprovalInputs.length ? autoApprovalInputs : undefined
  };
};

const submitLabelFor = (isCredential: boolean, breakGlass: boolean) => {
  if (breakGlass) return "Break glass";
  return isCredential ? "Request credentials" : "Request session access";
};

const LoadingRequest = () => (
  <Stack gap={12}>
    <Skeleton height={64} />
    <Skeleton height={120} />
  </Stack>
);

const PendingRequestSheet = ({
  open,
  context,
  onClose,
  onGranted
}: {
  open: boolean;
  context: RequestContext;
  onClose: () => void;
  onGranted: (target: RequestTarget) => void;
}) => {
  const pamAccess = useV4Adapter("pamAccess");
  const breakGlass = pamAccess.useBreakGlass();
  const cancelRequest = pamAccess.useCancelAccessRequest();
  const [bypassReason, setBypassReason] = useState("");
  const [pending, setPending] = useState(false);
  const { target, account, meta, accessType, isCredential, pendingRequestId } = context;

  const close = () => {
    setBypassReason("");
    onClose();
  };

  const runBreakGlass = async () => {
    if (!pendingRequestId || !target) return;
    setPending(true);
    try {
      await breakGlass.mutateAsync({
        requestId: pendingRequestId,
        bypassReason: bypassReason.trim()
      });
      saved(GRANTED_BY_BREAK_GLASS);
      close();
      onGranted(target);
    } catch (error) {
      failed("Failed to break glass", error);
    } finally {
      setPending(false);
    }
  };

  const runCancel = async () => {
    if (!pendingRequestId) return;
    setPending(true);
    try {
      await cancelRequest.mutateAsync({ requestId: pendingRequestId });
      saved(isCredential ? "Credential request canceled" : "Access request canceled");
      close();
    } catch (error) {
      failed("Failed to cancel request", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent size="xl" pending={pending}>
        <SheetAside
          mainLabel="Request"
          media={meta && <ProviderLogo icon={meta.icon} alt={meta.name} />}
          title={account?.name ?? "账户"}
          description={account?.folderName || undefined}
          badges={
            <>
              {meta && <Badge tone="outline">{meta.name}</Badge>}
              <AccessTypeBadge accessType={accessType} />
            </>
          }
        >
          {context.overview}
        </SheetAside>
        <SheetBody>
          <Stack gap={24}>
            {context.loaded ? (
              <PendingRequest
                isCredential={isCredential}
                steps={context.approvers?.steps ?? []}
                canBreakGlass={Boolean(account?.canBreakGlass && pendingRequestId)}
                bypassReason={bypassReason}
                onBypassReasonChange={setBypassReason}
                pending={pending}
                onBreakGlass={runBreakGlass}
              />
            ) : (
              <LoadingRequest />
            )}
          </Stack>
        </SheetBody>
        {pendingRequestId && (
          <SheetFooter>
            <Inline gap={8} justify="end">
              <Button variant="destructive" loading={pending} onClick={runCancel}>
                取消请求
              </Button>
            </Inline>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
};

const RequestFields = ({
  draft,
  onChange,
  isCredential,
  requireReason,
  breakGlassOnSubmit,
  isBreakGlassOnly,
  canBreakGlass,
  approvers
}: {
  draft: RequestDraft;
  onChange: (patch: Partial<RequestDraft>) => void;
  isCredential: boolean;
  requireReason: boolean;
  breakGlassOnSubmit: boolean;
  isBreakGlassOnly: boolean;
  canBreakGlass: boolean;
  approvers: AccountApprovers;
}) => (
  <>
    <AccessTypeNotice isCredential={isCredential} />
    <Field
      label="原因"
      name="reason"
      wide
      optional={!requireReason && !breakGlassOnSubmit}
      description={
        breakGlassOnSubmit
          ? "将发送给您跳过的审批人，并记录在审计日志中。"
          : "对审批人可见，并记录在审计日志中。"
      }
    >
      <Textarea
        rows={4}
        maxLength={500}
        value={draft.reason}
        placeholder={
          isCredential ? "您为什么需要此账户的凭据？" : "您正在开展什么工作？"
        }
        onChange={(event) => onChange({ reason: event.target.value })}
      />
    </Field>
    <Field
      label={isCredential ? "您需要使用的时长" : "请求的持续时间"}
      wide
      description={
        isCredential
          ? "您可以显示凭据的时长。"
          : "获批后可启动会话的有效时长。"
      }
    >
      <Select
        label="时长"
        value={draft.duration}
        options={DURATION_OPTIONS}
        onValueChange={(duration) => onChange({ duration })}
      />
    </Field>
    {!breakGlassOnSubmit && approvers?.autoApprovalOnly && (
      <Alert tone="warn" title="将无人审核此请求">
        此文件夹没有审批人。仅当您的请求在提交时通过自动审批规则才会被批准，否则将被立即拒绝。
      </Alert>
    )}
    {!breakGlassOnSubmit && (
      <AutoApprovalInputFields
        inputs={approvers?.autoApprovalInputs ?? []}
        values={draft.inputs}
        onChange={(key, value) => onChange({ inputs: { ...draft.inputs, [key]: value } })}
      />
    )}
    <ApprovalWorkflow steps={approvers?.steps ?? []} waiting={false} />
    {canBreakGlass && (
      <Switch
        layout="row"
        label="紧急访问"
        description={
          isBreakGlassOnly
            ? "此处为必填项。该文件夹没有审批人，且此账户已关闭自动审批。每次使用均会记录审计。"
            : "立即授予，跳过审批人。每次使用均会被审计。"
        }
        checked={breakGlassOnSubmit}
        disabledReason={isBreakGlassOnly ? "Break glass is the only way in here" : undefined}
        onCheckedChange={(checked) => onChange({ breakGlass: checked })}
      />
    )}
  </>
);

const NewRequestSheet = ({
  open,
  context,
  onClose,
  onGranted
}: {
  open: boolean;
  context: RequestContext;
  onClose: () => void;
  onGranted: (target: RequestTarget) => void;
}) => {
  const createRequest = useV4Adapter("pamAccess").useCreateAccessRequest();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const completed = useRef(false);
  const { target, account, accessType, isCredential, approvers } = context;
  const requireReason = Boolean(account?.requireReason);
  const isBreakGlassOnly = breakGlassIsOnlyWayIn(account, approvers);
  const breakGlassOnSubmit = draft.breakGlass || isBreakGlassOnly;

  const close = () => {
    setDraft(EMPTY_DRAFT);
    onClose();
  };
  const guard = useDiscardChangesGuard({ isDirty: isDraftDirty(draft), onDiscard: close });
  const update = (patch: Partial<RequestDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const submit = async () => {
    if (!account || !target) return;
    const { request } = await createRequest
      .mutateAsync(
        requestPayload(
          account.id,
          accessType,
          draft,
          breakGlassOnSubmit,
          approvers?.autoApprovalInputs
        )
      )
      .catch(readableFailure("Couldn't submit the request"));
    completed.current = true;
    announceSubmission(request, isCredential, breakGlassOnSubmit);
    if (breakGlassOnSubmit || request?.autoApprovedAt) onGranted(target);
  };

  return (
    <>
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        size="md"
        open={open}
        onOpenChange={(next) => {
          if (next) return;
          if (!completed.current) {
            guard.requestDiscard();
            return;
          }
          completed.current = false;
          close();
        }}
        title={context.title}
        description={account?.folderName || undefined}
        completeLabel={submitLabelFor(isCredential, breakGlassOnSubmit)}
        onComplete={submit}
        steps={[
          {
            title: "请求",
            completeVariant: breakGlassOnSubmit ? "destructive" : "accent",
            completeIcon: breakGlassOnSubmit ? undefined : "send",
            disabledReason: context.loaded ? undefined : "Loading approvers",
            validate: () => validateDraft(draft, breakGlassOnSubmit, requireReason),
            content: (
              <Stack gap={24}>
                {context.overview}
                {context.loaded ? (
                  <RequestFields
                    draft={draft}
                    onChange={update}
                    isCredential={isCredential}
                    requireReason={requireReason}
                    breakGlassOnSubmit={breakGlassOnSubmit}
                    isBreakGlassOnly={isBreakGlassOnly}
                    canBreakGlass={Boolean(account?.canBreakGlass)}
                    approvers={approvers}
                  />
                ) : (
                  <LoadingRequest />
                )}
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...guard.discardDialogProps}
        description="您正在创建的请求将会丢失。"
      />
    </>
  );
};

export const RequestAccessSheet = ({
  target,
  onOpenChange,
  onGranted
}: {
  target: RequestTarget | null;
  onOpenChange: (open: boolean) => void;
  onGranted: (target: RequestTarget) => void;
}) => {
  const pam = useV4Adapter("pam");
  const account = target?.account ?? null;
  const accessType = target?.accessType ?? PamAccessType.Session;
  const isCredential = accessType === PamAccessType.Credential;
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const meta = accountTypes.find(({ type }) => type === account?.accountType);
  const { data: approvers, isPending: approversPending } = useV4Adapter(
    "pamAccess"
  ).useAccountApprovers(account?.id, accessType);
  const isPending =
    (isCredential ? account?.credentialAccessStatus : account?.accessStatus) ===
    PamAccessStatus.Pending;

  const context: RequestContext = {
    target,
    account,
    accessType,
    isCredential,
    approvers,
    loaded: Boolean(account) && !approversPending,
    pendingRequestId: isCredential
      ? account?.credentialPendingRequestId
      : account?.pendingRequestId,
    meta,
    title: <AccessSheetTitle account={account} meta={meta} accessType={accessType} />,
    overview: <AccountOverview account={account} meta={meta} />
  };
  const close = () => onOpenChange(false);

  return (
    <>
      <PendingRequestSheet
        open={Boolean(target) && isPending}
        context={context}
        onClose={close}
        onGranted={onGranted}
      />
      <NewRequestSheet
        open={Boolean(target) && !isPending}
        context={context}
        onClose={close}
        onGranted={onGranted}
      />
    </>
  );
};

const MFA_FAILURE = {
  blocked:
    "Your browser blocked the MFA verification window. Allow popups for this site, then try again.",
  failed: "MFA verification timed out or failed. Please try again."
} as const;

const mfaSessionIdOf = (error: unknown) => {
  const data = (
    error as {
      response?: {
        data?: { error?: string; details?: { mfaSessionId?: string } };
      };
    }
  )?.response?.data;
  return data?.error === "SESSION_MFA_REQUIRED" ? data.details?.mfaSessionId : undefined;
};

const CredentialValue = ({
  label,
  value,
  secret
}: {
  label: string;
  value: string;
  secret: boolean;
}) => {
  const [revealed, toggle] = useReducer((current: boolean) => !current, false);
  return (
    <Field label={label}>
      <Input
        mono
        readOnly
        aria-label={label}
        type={secret && !revealed ? "password" : "text"}
        value={value}
        trailing={
          <Inline gap={4} wrap={false}>
            {secret && (
              <Button
                variant="ghost"
                size="icon-xs"
                iconOnly
                icon={revealed ? "eye-off" : "eye"}
                aria-label={`${revealed ? "Hide" : "Reveal"} ${label}`}
                onClick={toggle}
              />
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              iconOnly
              icon="copy"
              aria-label={`复制 ${label}`}
              onClick={async () => {
                if (await copyText(value)) saved(`${label} copied to clipboard`);
              }}
            />
          </Inline>
        }
      />
    </Field>
  );
};

export const CredentialsDialog = ({
  account,
  onOpenChange
}: {
  account: TPamAccountListItem | null;
  onOpenChange: (open: boolean) => void;
}) => {
  const pam = useV4Adapter("pam");
  const pamAccess = useV4Adapter("pamAccess");
  const { data: accountTypes = [] } = pam.useAccountTypes();
  const reveal = pamAccess.useRevealCredentials();
  const runMfa = pamAccess.useMfaChallenge();
  const [reason, setReason] = useState("");
  const [credentials, setCredentials] = useState<Record<string, unknown>>();
  const [mfaError, setMfaError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [pending, setPending] = useState(false);
  const openId = useRef(account?.id);
  useEffect(() => {
    openId.current = account?.id;
  }, [account?.id]);
  const requireReason = Boolean(account?.requireReason);
  const descriptors = new Map(
    (accountTypes.find(({ type }) => type === account?.accountType)?.credentialFields ?? []).map(
      (field) => [field.key, field]
    )
  );
  const fields = Object.entries(credentials ?? {}).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0
  );

  const close = () => {
    setReason("");
    setCredentials(undefined);
    setMfaError("");
    setVerifying(false);
    onOpenChange(false);
  };

  const run = async (accountId: string, mfaSessionId?: string): Promise<void> => {
    const stale = () => openId.current !== accountId;
    setMfaError("");
    try {
      const result = await reveal.mutateAsync({
        accountId,
        reason: reason.trim() || undefined,
        mfaSessionId
      });
      if (!stale()) setCredentials(result.credentials);
    } catch (error) {
      if (stale()) return;
      const challenge = mfaSessionId ? undefined : mfaSessionIdOf(error);
      if (!challenge) {
        failed("Failed to reveal credentials", error);
        return;
      }
      setVerifying(true);
      const outcome = await runMfa(challenge);
      if (stale()) return;
      setVerifying(false);
      if (outcome === "verified") await run(accountId, challenge);
      else setMfaError(MFA_FAILURE[outcome]);
    }
  };

  const submit = async () => {
    if (!account) return;
    setPending(true);
    try {
      await run(account.id);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={Boolean(account)} onOpenChange={(next) => !next && close()}>
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle>账户凭据</DialogTitle>
          <DialogDescription>
            {credentials
              ? `已存储 ${account?.name ?? "this account"} 的凭据。复制凭据会将其带出 Infisical，后续操作将不受会话录制保护。`
              : `每次查看 ${account?.name ?? "this account"} 的凭据都会记录在审计日志中。`}
          </DialogDescription>
        </DialogHeader>
        <Stack gap={16}>
          {mfaError && (
            <Alert tone="bad" title="MFA 验证未完成">
              {mfaError}
            </Alert>
          )}
          {verifying && (
            <Alert tone="info" title="等待 MFA 验证">
              在弹出窗口中完成验证，并保持此对话框处于打开状态。
            </Alert>
          )}
          {credentials ? (
            <>
              {fields.length === 0 && (
                <Text muted>此账户尚未配置凭证。</Text>
              )}
              {fields.map(([key, value]) => (
                <CredentialValue
                  key={key}
                  label={descriptors.get(key)?.label ?? key}
                  value={value}
                  secret={descriptors.get(key)?.secret ?? true}
                />
              ))}
            </>
          ) : (
            <form
              id="pam-reveal-credentials"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Field label="原因" optional={!requireReason}>
                <Textarea
                  rows={3}
                  maxLength={500}
                  value={reason}
                  placeholder="您为什么需要此凭据？"
                  onChange={(event) => setReason(event.target.value)}
                />
              </Field>
            </form>
          )}
        </Stack>
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            {credentials ? "关闭" : "取消"}
          </Button>
          {!credentials && (
            <Button
              variant="accent"
              icon="eye"
              type="submit"
              form="pam-reveal-credentials"
              loading={pending || verifying}
              disabledReason={requireReason && !reason.trim() ? "Give a reason first" : undefined}
            >
              显示
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

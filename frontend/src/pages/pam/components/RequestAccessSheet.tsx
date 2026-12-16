import { useEffect, useId, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Clock,
  GitBranch,
  KeyRound,
  Laptop,
  ListChecks,
  Rocket,
  Send,
  ShieldAlert,
  User as UserIcon,
  Users as UsersIcon
} from "lucide-react";
import { twMerge } from "tailwind-merge";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle
} from "@app/components/v3";
import {
  PamAccessStatus,
  PamAccessType,
  PamAccountType,
  PamApproverType,
  TAccessiblePamAccount,
  TPamApprovalWorkflowStep,
  useBreakGlassPamAccessRequest,
  useCancelPamAccessRequest,
  useCreatePamAccessRequest,
  useGetPamAccountApprovers
} from "@app/hooks/api/pam";

import { formatAccessDurationLimit, getAccessDurationOptions } from "./accessDuration";
import { AccessTypeBadge } from "./AccessTypeBadge";
import { useAccountSheetDetails } from "./accountSheetDetails";
import {
  AutoApprovalRequestInputs,
  toAutoApprovalInputValues
} from "./auto-approval/AutoApprovalRequestInputs";
import { DeviceVerification } from "./DeviceVerification";
import { PamDetailSheet } from "./PamDetailSheet";

// Reason requiredness follows the template's Require Reason policy, same as the API and CLI
const makeSchema = (requireReason: boolean, breakGlass: boolean) => {
  const { minLength, message } = (() => {
    if (breakGlass)
      return { minLength: 10, message: "At least 10 characters for a break-glass request" };
    if (requireReason) return { minLength: 1, message: "Required" };
    return { minLength: 0, message: "Required" };
  })();

  return z.object({
    duration: z.string().min(1, "必填"),
    reason: z.string().trim().min(minLength, message).max(500)
  });
};

type FormData = z.infer<ReturnType<typeof makeSchema>>;

type Props = {
  account: TAccessiblePamAccount | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  accessType?: PamAccessType;
  onGranted?: (account: TAccessiblePamAccount, accessType: PamAccessType) => void;
};

const ApproverChip = ({
  approver
}: {
  approver: TPamApprovalWorkflowStep["approvers"][number];
}) => {
  const Icon = approver.type === PamApproverType.Group ? UsersIcon : UserIcon;
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-border bg-popover px-2.5 py-1 text-xs text-foreground">
      <Icon className="size-3.5 text-muted" />
      {approver.name}
      {approver.type === PamApproverType.Group && approver.memberCount !== undefined && (
        <span className="text-muted">· {approver.memberCount}</span>
      )}
    </span>
  );
};

const ApprovalWorkflow = ({
  accountId,
  isPending,
  accessType
}: {
  accountId?: string;
  isPending: boolean;
  accessType: PamAccessType;
}) => {
  const { data } = useGetPamAccountApprovers(accountId, accessType);
  const steps = data?.steps;
  if (!steps?.length) return null;

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
        <GitBranch className="size-4 text-muted" />
        审批工作流 · {steps.length} 步骤{steps.length > 1 ? "s" : ""}
      </div>
      <div className="flex flex-col gap-3">
        {steps.map((step, idx) => (
          // Steps are ordered and have no natural id; index is the step number
          // eslint-disable-next-line react/no-array-index-key
          <div key={idx} className="flex gap-3.5 rounded-md border border-border bg-container p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-danger/40 bg-danger/10">
              <Clock className="size-4 text-danger" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold tracking-wide text-muted">
                  步骤 {idx + 1}
                </span>
                {isPending && (
                  <Badge variant="warning">
                    <Clock className="mr-1 size-3" />
                    等待中
                  </Badge>
                )}
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                <ListChecks className="size-3.5" />
                {step.requiredApprovals <= 1
                  ? "任意一人批准"
                  : `需要 ${step.requiredApprovals} 个审批`}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {step.approvers.map((approver) => (
                  <ApproverChip key={`${approver.type}-${approver.name}`} approver={approver} />
                ))}
              </div>
              {isPending && (
                <p className="mt-2.5 text-xs text-muted">正在等待上述审批人审批。</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const RequestAccessSheet = ({
  account,
  isOpen,
  onOpenChange,
  accessType = PamAccessType.Session,
  onGranted
}: Props) => {
  const { typeName, subtitle, metadata } = useAccountSheetDetails(account, isOpen);
  const createRequest = useCreatePamAccessRequest();
  const formId = useId();
  const breakGlass = useBreakGlassPamAccessRequest();
  const cancelRequest = useCancelPamAccessRequest();
  const [bypassReason, setBypassReason] = useState("");
  const [autoApprovalValues, setAutoApprovalValues] = useState<Record<string, string>>({});
  const isCredentialRequest = accessType === PamAccessType.Credential;
  const isPending =
    (isCredentialRequest ? account?.credentialAccessStatus : account?.accessStatus) ===
    PamAccessStatus.Pending;
  // Session and credential requests are separate rows, so break glass on the one this sheet is for.
  const pendingRequestId = isCredentialRequest
    ? account?.credentialPendingRequestId
    : account?.pendingRequestId;
  const canBreakGlass = Boolean(account?.canBreakGlass && pendingRequestId);
  const requireReason = Boolean(account?.requireReason);
  const { data: approverData } = useGetPamAccountApprovers(account?.id, accessType);
  // With no approvers and no auto-approval rules that apply, break glass is the only way in
  const isBreakGlassOnly = Boolean(
    account?.canBreakGlass &&
    approverData &&
    !approverData.autoApprovalOnly &&
    !approverData.steps.some((step) => step.approvers.length > 0)
  );
  const [breakGlassChosen, setBreakGlassChosen] = useState(false);
  const requireDevicePosture = Boolean(account?.requireDevicePosture);
  const [deviceVerificationId, setDeviceVerificationId] = useState<string>();
  const isDeviceBlocking = requireDevicePosture && !deviceVerificationId;
  const breakGlassOnSubmit = breakGlassChosen || isBreakGlassOnly;

  const requestLabel = isCredentialRequest ? "Request credentials" : "Request session access";
  const submitLabel = breakGlassOnSubmit ? "Break glass" : requestLabel;
  const schema = useMemo(
    () => makeSchema(requireReason, breakGlassOnSubmit),
    [requireReason, breakGlassOnSubmit]
  );

  const maxAccessDurationSeconds = account?.maxAccessDurationSeconds ?? null;
  const durationOptions = useMemo(
    () => getAccessDurationOptions(maxAccessDurationSeconds),
    [maxAccessDurationSeconds]
  );
  const defaultDuration = durationOptions.some((opt) => opt.value === "1h")
    ? "1h"
    : durationOptions[durationOptions.length - 1].value;

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { isDirty }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { duration: defaultDuration, reason: "" }
  });

  useEffect(() => {
    reset({ duration: defaultDuration, reason: "" });
  }, [account?.id]);

  useEffect(() => {
    if (!durationOptions.some((opt) => opt.value === getValues("duration"))) {
      reset({ duration: defaultDuration, reason: getValues("reason") });
    }
  }, [durationOptions, defaultDuration]);

  const autoApprovalInputDetails = approverData?.autoApprovalInputs ?? [];
  const hasAutoApprovalValues = Object.values(autoApprovalValues).some((value) => value.trim());

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      reset({ duration: defaultDuration, reason: "" });
      setBypassReason("");
      setBreakGlassChosen(false);
      setAutoApprovalValues({});
      setDeviceVerificationId(undefined);
    }
    onOpenChange(open);
  };

  const onCancelRequest = () => {
    if (!pendingRequestId) return;
    cancelRequest.mutate(
      { requestId: pendingRequestId },
      {
        onSuccess: () => {
          createNotification({
            text: isCredentialRequest ? "凭据请求已取消" : "访问请求已取消",
            type: "success"
          });
          handleOpenChange(false);
        }
      }
    );
  };

  const onBreakGlass = () => {
    if (!pendingRequestId) return;
    breakGlass.mutate(
      { requestId: pendingRequestId, bypassReason: bypassReason.trim() },
      {
        onSuccess: () => {
          createNotification({
            text: "已授予访问权限。您跳过的审批人已收到通知。",
            type: "success"
          });
          setBypassReason("");
          onOpenChange(false);
          if (account) onGranted?.(account, accessType);
        }
      }
    );
  };

  const onSubmit = (data: FormData) => {
    if (!account) return;
    const autoApprovalInputs = breakGlassOnSubmit
      ? []
      : toAutoApprovalInputValues(autoApprovalInputDetails, autoApprovalValues);

    createRequest.mutate(
      {
        accountId: account.id,
        duration: data.duration,
        reason: data.reason || undefined,
        accessType,
        breakGlass: breakGlassOnSubmit || undefined,
        autoApprovalInputs: autoApprovalInputs.length ? autoApprovalInputs : undefined,
        deviceVerificationId
      },
      {
        onSuccess: ({ request }) => {
          const outcome = request?.autoApproval;
          const approvingRule = outcome?.rules.find((rule) => rule.id === outcome.approvedByRuleId);
          // The rule that came closest to passing best reflects what the requester was going for
          const closestRule = outcome?.rules
            .map((rule) => ({
              rule,
              failed: rule.conditions.filter((condition) => !condition.passed).length,
              passed: rule.conditions.filter((condition) => condition.passed).length
            }))
            .sort((a, b) => a.failed - b.failed || b.passed - a.passed)[0]?.rule;
          const firstFailure = closestRule?.conditions.find(
            (condition) => !condition.passed && condition.reason
          )?.reason;

          let text = isCredentialRequest
            ? "Credential access request submitted"
            : "Access request submitted";
          let type: "success" | "info" = "success";
          if (breakGlassOnSubmit) {
            text = "Access granted. The approvers you skipped have been notified.";
          } else if (request?.autoApprovedAt) {
            text = `Access approved by the auto-approval rule "${approvingRule?.name ?? "auto-approval"}"`;
          } else if (outcome && closestRule) {
            text = firstFailure
              ? `${text}. It wasn't auto-approved: ${firstFailure}`
              : `${text}. It wasn't auto-approved`;
            type = "info";
          }

          createNotification({ text, type });
          reset({ duration: defaultDuration, reason: "" });
          setAutoApprovalValues({});
          setDeviceVerificationId(undefined);
          onOpenChange(false);
          if ((breakGlassOnSubmit || request?.autoApprovedAt) && account) {
            onGranted?.(account, accessType);
          }
        }
      }
    );
  };

  return (
    <PamDetailSheet
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      isLoading={!account}
      accountType={account?.accountType as PamAccountType}
      title={account?.name}
      subtitle={subtitle}
      typeBadge={typeName}
      badges={<AccessTypeBadge accessType={accessType} />}
      metadata={metadata}
      isDirty={(isDirty || hasAutoApprovalValues) && !isPending}
      contentFooter={
        isPending ? (
          pendingRequestId && (
            <Button
              type="button"
              variant="danger"
              isPending={cancelRequest.isPending}
              onClick={onCancelRequest}
            >
              取消请求
            </Button>
          )
        ) : (
          <>
            <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
              取消
            </Button>
            <Button
              type="submit"
              form={formId}
              variant={breakGlassOnSubmit ? "danger" : "pam"}
              isPending={createRequest.isPending}
              isDisabled={isDeviceBlocking}
            >
              {!breakGlassOnSubmit && <Send className="mr-1.5 size-4" />}
              {submitLabel}
            </Button>
          </>
        )
      }
    >
      <div className="flex h-full flex-1 flex-col p-6">
        {isPending ? (
          <div className="flex flex-1 flex-col gap-6">
            <div className="flex items-center gap-2.5 rounded-md border border-border bg-container px-4 py-3">
              <Clock className="size-4 shrink-0 text-warning" />
              <p className="text-sm text-foreground">
                {isCredentialRequest
                  ? "您的凭据请求正在等待审批。"
                  : "您的访问请求正在等待审批。"}
              </p>
            </div>
            <ApprovalWorkflow accountId={account?.id} isPending accessType={accessType} />
            {canBreakGlass && (
              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="text-base">
                    <ShieldAlert className="size-4 shrink-0 text-danger" />
                    紧急访问
                  </CardTitle>
                  <CardDescription>
                    立即为自己授予访问权限，无需等待审批人。仅限紧急情况使用：系统将立即通知上述审批人，并将您填写的原因记录在审计日志中。
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <Field>
                    <FieldLabel>
                      原因 <span className="text-danger">*</span>
                    </FieldLabel>
                    <FieldContent>
                      <TextArea
                        rows={3}
                        value={bypassReason}
                        onChange={(e) => setBypassReason(e.target.value)}
                        placeholder="为什么无法等待审批人审批？"
                      />
                      <FieldDescription>至少 10 个字符。</FieldDescription>
                    </FieldContent>
                  </Field>
                  <Button
                    variant="danger"
                    className="self-end"
                    isDisabled={bypassReason.trim().length < 10}
                    isPending={breakGlass.isPending}
                    onClick={onBreakGlass}
                  >
                    紧急访问
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <form id={formId} onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-6">
              {isCredentialRequest ? (
                <Alert variant="warning">
                  <KeyRound />
                  <AlertTitle>您正在请求已存储的凭据</AlertTitle>
                  <AlertDescription>
                    批准后，您可以直接读取此账户的密码或密钥。该操作在会话之外进行，因此不会被录制，且您复制的凭据在账户轮换前将一直有效。
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert variant="info">
                  <Rocket />
                  <AlertTitle>您正在请求会话访问权限</AlertTitle>
                  <AlertDescription>
                    批准后，您可以在此账户上发起会话。凭据将自动为您注入且永不显示，整个会话也会被录制。
                  </AlertDescription>
                </Alert>
              )}
              <Controller
                control={control}
                name="reason"
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel>
                      原因{" "}
                      {(requireReason || breakGlassOnSubmit) && (
                        <span className="text-danger">*</span>
                      )}
                    </FieldLabel>
                    <FieldContent>
                      <TextArea
                        {...field}
                        rows={4}
                        placeholder={
                          isCredentialRequest
                            ? "您为什么需要此账户的凭据？"
                            : "您正在开展什么工作？"
                        }
                        isError={!!fieldState.error}
                      />
                      <FieldDescription>
                        {breakGlassOnSubmit
                          ? "将发送给您跳过的审批人，并记录在审计日志中。"
                          : "将对审批人可见，并记录在审计日志中。"}
                      </FieldDescription>
                      <FieldError>{fieldState.error?.message}</FieldError>
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="duration"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>
                      {isCredentialRequest ? "您需要使用的时长" : "请求的持续时间"}
                    </FieldLabel>
                    <FieldContent>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {durationOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldDescription>
                        {isCredentialRequest
                          ? "您可以显示凭据的时长。"
                          : "获批后可启动会话的有效时长。"}
                        {maxAccessDurationSeconds !== null &&
                          `此账户最多允许 ${formatAccessDurationLimit(maxAccessDurationSeconds)}。`}
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                )}
              />
              {!breakGlassOnSubmit && approverData?.autoApprovalOnly && (
                <Alert variant="warning">
                  <ShieldAlert />
                  <AlertTitle>将无人审核此请求</AlertTitle>
                  <AlertDescription>
                    此文件夹没有审批人。仅当您的请求在提交时通过自动审批规则才会被批准，否则将被立即拒绝。
                  </AlertDescription>
                </Alert>
              )}
              {!breakGlassOnSubmit && autoApprovalInputDetails.length > 0 && (
                <AutoApprovalRequestInputs
                  inputs={autoApprovalInputDetails}
                  values={autoApprovalValues}
                  onChange={setAutoApprovalValues}
                />
              )}
              {requireDevicePosture && account && (
                <Card className="p-4">
                  <Field>
                    <FieldContent>
                      <FieldTitle className="flex items-center gap-2">
                        <Laptop className="size-4 shrink-0 text-product-pam" />
                        设备检查
                      </FieldTitle>
                      <FieldDescription>
                        对此账户的请求必须来自通过安全态势检查的设备。
                      </FieldDescription>
                    </FieldContent>
                    <DeviceVerification
                      accountId={account.id}
                      accessType={accessType}
                      forRequest
                      onVerified={setDeviceVerificationId}
                      onExpired={() => setDeviceVerificationId(undefined)}
                    />
                  </Field>
                </Card>
              )}
              <ApprovalWorkflow accountId={account?.id} isPending={false} accessType={accessType} />
              {account?.canBreakGlass && (
                <Card
                  className={twMerge("p-4", breakGlassOnSubmit && "border-danger/40 bg-danger/5")}
                >
                  <Field orientation="horizontal" className="items-center!">
                    <FieldContent>
                      <FieldTitle className="flex items-center gap-2">
                        <ShieldAlert className="size-4 shrink-0 text-danger" />
                        紧急访问
                      </FieldTitle>
                      <FieldDescription>
                        {isBreakGlassOnly
                          ? "此处为必填项。该文件夹没有审批人。此账户已关闭自动审批。每次使用均会记录审计。"
                          : "立即授予，跳过审批人。每次使用均会被审计。"}
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      checked={breakGlassOnSubmit}
                      variant="danger"
                      disabled={isBreakGlassOnly}
                      onCheckedChange={setBreakGlassChosen}
                    />
                  </Field>
                </Card>
              )}
            </div>
          </form>
        )}
      </div>
    </PamDetailSheet>
  );
};

import { useEffect, useMemo, useState } from "react";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  DiscardChangesAlertDialog,
  DocumentationLinkBadge,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Stepper,
  StepperList,
  StepperStep
} from "@app/components/v3";
import {
  SignerMemberRole,
  TSignerPolicy,
  useListSignerMembers,
  useUpdateSignerPolicy
} from "@app/hooks/api/signers";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

import { PkiDocsUrls } from "../../../pki-docs-urls";
import { ApproversStep } from "./ApproversStep";
import { LimitsStep } from "./LimitsStep";
import {
  approverKey,
  ApproverKind,
  ApproverOption,
  APPROVERS_STEP,
  LIMITS_STEP,
  newStepDraft,
  StepDraft
} from "./types";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  signerId: string;
  existingPolicy: TSignerPolicy | undefined;
};

export const EditSignerPolicyModal = ({
  isOpen,
  onOpenChange,
  signerId,
  existingPolicy
}: Props) => {
  const users = useListSignerMembers({ signerId, kind: "user" });
  const groups = useListSignerMembers({ signerId, kind: "group" });
  const updatePolicy = useUpdateSignerPolicy();

  const [step, setStep] = useState(0);
  const [steps, setSteps] = useState<StepDraft[]>([]);
  const [maxSignings, setMaxSignings] = useState<number | null>(null);
  const [maxWindow, setMaxWindow] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showLimitsError, setShowLimitsError] = useState(false);

  const approverOptions = useMemo<ApproverOption[]>(() => {
    const userOpts: ApproverOption[] = (users.data?.memberships ?? [])
      .filter((m) => m.actorUserId && (m.role as SignerMemberRole) !== SignerMemberRole.Auditor)
      .map((m) => ({
        value: m.actorUserId as string,
        label:
          m.details?.name || m.details?.username || m.details?.email || (m.actorUserId as string),
        kind: "user" as const
      }));
    const groupOpts: ApproverOption[] = (groups.data?.memberships ?? [])
      .filter((m) => m.actorGroupId && (m.role as SignerMemberRole) !== SignerMemberRole.Auditor)
      .map((m) => ({
        value: m.actorGroupId as string,
        label: m.details?.name || m.details?.slug || (m.actorGroupId as string),
        kind: "group" as const
      }));
    return [...userOpts, ...groupOpts];
  }, [users.data, groups.data]);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    if (existingPolicy && existingPolicy.steps.length > 0) {
      const labelLookup = new Map(
        approverOptions.map((o) => [approverKey(o.kind, o.value), o.label])
      );
      setSteps(
        existingPolicy.steps.map((s) => ({
          key: crypto.randomUUID(),
          name: s.name ?? "",
          approvers: s.approvers
            .filter((a) => a.type === "user" || a.type === "group")
            .map<ApproverOption>((a) => {
              const kind = a.type as ApproverKind;
              return {
                value: a.id,
                label: labelLookup.get(approverKey(kind, a.id)) ?? a.id,
                kind
              };
            }),
          requiredApprovals: s.requiredApprovals
        }))
      );
      setMaxSignings(existingPolicy.constraints.maxSignings ?? null);
      setMaxWindow(existingPolicy.constraints.maxWindowDuration ?? null);
    } else {
      setSteps([]);
      setMaxSignings(null);
      setMaxWindow(null);
    }
    setShowLimitsError(false);
  }, [isOpen, existingPolicy]);

  useEffect(() => {
    if (maxSignings != null || maxWindow != null) setShowLimitsError(false);
  }, [maxSignings, maxWindow]);

  useEffect(() => {
    if (!isOpen || approverOptions.length === 0) return;
    const lookup = new Map(approverOptions.map((o) => [approverKey(o.kind, o.value), o.label]));
    setSteps((prev) =>
      prev.map((stp) => {
        let changed = false;
        const patched = stp.approvers.map((a) => {
          if (a.label !== a.value) return a;
          const resolved = lookup.get(approverKey(a.kind, a.value));
          if (!resolved || resolved === a.label) return a;
          changed = true;
          return { ...a, label: resolved };
        });
        return changed ? { ...stp, approvers: patched } : stp;
      })
    );
  }, [isOpen, approverOptions]);

  const addStep = () => setSteps((prev) => [...prev, newStepDraft()]);
  const removeStep = (key: string) => setSteps((prev) => prev.filter((s) => s.key !== key));
  const updateStep = (key: string, patch: Partial<StepDraft>) =>
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const close = () => {
    setStep(0);
    onOpenChange(false);
  };
  const policyDraft = {
    steps: steps.map((s) => ({
      name: s.name,
      requiredApprovals: s.requiredApprovals,
      approvers: s.approvers.map((a) => approverKey(a.kind, a.value))
    })),
    maxSignings,
    maxWindow
  };
  const initialPolicyDraft = {
    steps: (existingPolicy?.steps ?? []).map((s) => ({
      name: s.name ?? "",
      requiredApprovals: s.requiredApprovals,
      approvers: s.approvers
        .filter((a) => a.type === "user" || a.type === "group")
        .map((a) => approverKey(a.type as ApproverKind, a.id))
    })),
    maxSignings: existingPolicy?.steps.length
      ? (existingPolicy.constraints.maxSignings ?? null)
      : null,
    maxWindow: existingPolicy?.steps.length
      ? (existingPolicy.constraints.maxWindowDuration ?? null)
      : null
  };
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({
      isDirty: JSON.stringify(policyDraft) !== JSON.stringify(initialPolicyDraft),
      onDiscard: close
    });
  const handleClose = (open: boolean) => {
    if (submitting) return;
    if (open) onOpenChange(true);
    else requestDiscard();
  };

  const totalApprovers = steps.reduce((sum, s) => sum + s.approvers.length, 0);
  const firstEmptyStepIndex = steps.findIndex((s) => s.approvers.length === 0);
  const hasEmptyStep = firstEmptyStepIndex >= 0;
  const firstOverCommittedStepIndex = steps.findIndex((s) => {
    if (s.approvers.length === 0) return false;
    const userCount = s.approvers.filter((a) => a.kind === "user").length;
    const groupCount = s.approvers.length - userCount;
    return groupCount === 0 && s.requiredApprovals > userCount;
  });
  const hasOverCommittedStep = firstOverCommittedStepIndex >= 0;
  const stepOneInvalid = hasEmptyStep || hasOverCommittedStep;

  const WIZARD_STEPS = steps.length > 0 ? [APPROVERS_STEP, LIMITS_STEP] : [APPROVERS_STEP];
  const safeStep = Math.min(step, WIZARD_STEPS.length - 1);

  const limitsInvalid = steps.length > 0 && maxSignings == null && maxWindow == null;

  const onSave = async () => {
    if (submitting) return;
    if (limitsInvalid) {
      setShowLimitsError(true);
      if (safeStep !== 1) setStep(1);
      return;
    }
    const invalidStepIndex = steps.findIndex((s) => {
      if (s.approvers.length === 0) return true;
      if (s.requiredApprovals < 1) return true;
      const userCount = s.approvers.filter((a) => a.kind === "user").length;
      const groupCount = s.approvers.length - userCount;
      return groupCount === 0 && s.requiredApprovals > userCount;
    });
    if (invalidStepIndex !== -1) {
      const s = steps[invalidStepIndex];
      const userCount = s.approvers.filter((a) => a.kind === "user").length;
      if (s.approvers.length === 0) {
        createNotification({
          type: "error",
          text: `第 ${invalidStepIndex + 1} 步：请至少选择一位审批人。`
        });
      } else if (s.requiredApprovals < 1) {
        createNotification({
          type: "error",
          text: `第 ${invalidStepIndex + 1} 步：所需审批人数至少须为 1。`
        });
      } else {
        createNotification({
          type: "error",
          text: `第 ${invalidStepIndex + 1} 步：所需审批人数（${s.requiredApprovals}）不能超过 ${userCount} 位审批人${userCount === 1 ? "" : "s"}。请添加用户组以允许更多审批人。`
        });
      }
      return;
    }

    setSubmitting(true);
    try {
      await updatePolicy.mutateAsync({
        signerId,
        steps:
          steps.length === 0
            ? []
            : steps.map((s, i) => ({
                stepNumber: i + 1,
                name: s.name.trim() || null,
                requiredApprovals: s.requiredApprovals,
                approverUserIds: s.approvers.filter((a) => a.kind === "user").map((a) => a.value),
                approverGroupIds: s.approvers.filter((a) => a.kind === "group").map((a) => a.value)
              })),
        constraints: steps.length === 0 ? undefined : { maxSignings, maxWindowDuration: maxWindow }
      });
      close();
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "保存策略失败"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isLast = safeStep === WIZARD_STEPS.length - 1;
  const showLimitsTab = safeStep === 1;
  const isCreating = !existingPolicy?.hasSteps;

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleClose}>
        <SheetContent size="workspace" isPending={submitting}>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              {isCreating ? "添加审批策略" : "编辑审批策略"}
              <DocumentationLinkBadge href={PkiDocsUrls.codeSigning.approvals.policy} />
            </SheetTitle>
            <SheetDescription>
              选择审批人，以及每次审批计入的权重。
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
                <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
                  设置步骤
                </p>
                <Stepper
                  activeStep={safeStep}
                  orientation="vertical"
                  onStepChange={(i) => {
                    if (i < safeStep && !submitting) setStep(i);
                  }}
                >
                  <StepperList>
                    {WIZARD_STEPS.map((s, i) => (
                      <StepperStep
                        key={s.title}
                        index={i}
                        title={s.title}
                        description={s.subtitle}
                      />
                    ))}
                  </StepperList>
                </Stepper>
              </aside>

              <fieldset
                disabled={submitting}
                className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6"
              >
                {!showLimitsTab ? (
                  <ApproversStep
                    steps={steps}
                    approverOptions={approverOptions}
                    onAddStep={addStep}
                    onRemoveStep={removeStep}
                    onUpdateStep={updateStep}
                  />
                ) : (
                  <LimitsStep
                    maxSignings={maxSignings}
                    setMaxSignings={setMaxSignings}
                    maxWindow={maxWindow}
                    setMaxWindow={setMaxWindow}
                    showError={showLimitsError && limitsInvalid}
                  />
                )}
              </fieldset>

              <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
                <div className="mb-auto">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                      步骤 {safeStep + 1} · {WIZARD_STEPS[safeStep].title.toUpperCase()}
                    </p>
                    <DocumentationLinkBadge href={WIZARD_STEPS[safeStep].docsUrl} />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {!showLimitsTab
                      ? "审批按顺序执行。每个步骤都有各自的审批人和“所需”数量，即进入下一步前必须批准的审批人数量。"
                      : "限制条件决定单次审批可执行多少次签名以及过期前的有效时长。"}
                  </p>
                </div>
              </aside>
            </div>

            <SheetFooter className="shrink-0 items-center justify-between border-t">
              {safeStep > 0 && (
                <Button
                  variant="outline"
                  onClick={() => setStep((s) => s - 1)}
                  isDisabled={submitting}
                  className="mr-auto"
                >
                  返回
                </Button>
              )}
              <span className="text-xs text-muted">
                {/* eslint-disable-next-line no-nested-ternary */}
                {hasEmptyStep
                  ? `步骤 ${firstEmptyStepIndex + 1} 至少需要一位审批人，否则请将其移除。`
                  : // eslint-disable-next-line no-nested-ternary
                    hasOverCommittedStep
                    ? `第 ${firstOverCommittedStepIndex + 1} 步：所需审批人数不能超过审批人总数。请添加用户组以允许更多审批人。`
                    : steps.length === 0
                      ? "未配置审批"
                      : `${steps.length} 个步骤${steps.length === 1 ? "" : "s"} · ${totalApprovers} 位审批人${totalApprovers === 1 ? "" : "s"}`}
              </span>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted">
                  步骤 {safeStep + 1} 共 {WIZARD_STEPS.length}
                </span>
                <Button variant="ghost" onClick={() => handleClose(false)} isDisabled={submitting}>
                  取消
                </Button>
                {!isLast ? (
                  <Button
                    variant="project"
                    onClick={() => setStep((s) => s + 1)}
                    isDisabled={stepOneInvalid}
                  >
                    继续
                  </Button>
                ) : (
                  <Button
                    variant="project"
                    onClick={onSave}
                    isPending={submitting}
                    isDisabled={stepOneInvalid}
                  >
                    保存策略
                  </Button>
                )}
              </div>
            </SheetFooter>
          </div>
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您对审批策略的更改将丢失。"
      />
    </>
  );
};

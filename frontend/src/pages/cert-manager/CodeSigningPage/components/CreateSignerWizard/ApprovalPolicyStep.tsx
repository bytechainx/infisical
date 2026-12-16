import { ClockIcon, PlusIcon, ShieldIcon, XIcon } from "lucide-react";

import {
  Button,
  Combobox,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";

import {
  ApproverOption,
  approverOptionKey,
  makeStepKey,
  NO_WINDOW_LIMIT,
  PolicyStep,
  WINDOW_DURATION_OPTIONS,
  WizardState
} from "./types";

type ApprovalPolicyStepProps = {
  state: WizardState;
  setState: React.Dispatch<React.SetStateAction<WizardState>>;
  approverOptions: ApproverOption[];
};

export const ApprovalPolicyStep = ({
  state,
  setState,
  approverOptions
}: ApprovalPolicyStepProps) => {
  const addStep = () => {
    setState((prev) => ({
      ...prev,
      policySteps: [
        ...prev.policySteps,
        {
          key: makeStepKey(),
          name: `Step ${prev.policySteps.length + 1}`,
          approverUserIds: [],
          approverGroupIds: [],
          requiredApprovals: 1
        }
      ]
    }));
  };

  const removeStep = (key: string) => {
    setState((prev) => ({
      ...prev,
      policySteps: prev.policySteps.filter((s) => s.key !== key)
    }));
  };

  const patchStep = (key: string, patch: Partial<PolicyStep>) => {
    setState((prev) => ({
      ...prev,
      policySteps: prev.policySteps.map((s) => (s.key === key ? { ...s, ...patch } : s))
    }));
  };

  const hasSteps = state.policySteps.length > 0;

  if (!hasSteps) {
    return (
      <div>
        <Empty className="border border-solid">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShieldIcon />
            </EmptyMedia>
            <EmptyTitle>无需审批</EmptyTitle>
            <EmptyDescription>
              成员无需其他人的审批即可进行签名。添加审批步骤以更改此设置。
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="sm" onClick={addStep}>
              <PlusIcon className="h-3.5 w-3.5" />
              <span>添加审批步骤</span>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground">批准</div>
          <p className="text-xs text-muted">
            审批按顺序执行。每个步骤都需要达到所列数量的审批人批准。
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={addStep} className="shrink-0">
          <PlusIcon className="h-3.5 w-3.5" />
          <span>添加步骤</span>
        </Button>
      </div>

      <div className="space-y-3">
        {state.policySteps.map((s, idx) => {
          const takenUsers = new Set(s.approverUserIds);
          const takenGroups = new Set(s.approverGroupIds);
          const isTaken = (o: ApproverOption) =>
            o.kind === "user" ? takenUsers.has(o.value) : takenGroups.has(o.value);
          const valueForStep = approverOptions.filter(isTaken);

          return (
            <div
              key={s.key}
              className="rounded-md border border-border-subtle bg-surface-base/40 p-4"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-surface-raised text-[11px] font-medium text-muted">
                  {idx + 1}
                </div>
                <Input
                  value={s.name}
                  onChange={(e) => patchStep(s.key, { name: e.target.value })}
                  placeholder={`步骤 ${idx + 1}`}
                  className="h-9 flex-1"
                />
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => removeStep(s.key)}
                  aria-label="移除步骤"
                >
                  <XIcon className="h-3.5 w-3.5 text-label" />
                </Button>
              </div>

              <div className="grid grid-cols-[1fr_140px] gap-3">
                <Field>
                  <FieldLabel htmlFor={`create-signer-approvers-${s.key}`}>审批人</FieldLabel>
                  <FieldContent>
                    <Combobox
                      id={`create-signer-approvers-${s.key}`}
                      multiple
                      options={approverOptions}
                      getOptionGroup={(option) => (option.kind === "group" ? "Groups" : "Users")}
                      getOptionValue={approverOptionKey}
                      getOptionLabel={(option) => option.label}
                      value={valueForStep}
                      onValueChange={(picks) => {
                        patchStep(s.key, {
                          approverUserIds: picks
                            .filter((p) => p.kind === "user")
                            .map((p) => p.value),
                          approverGroupIds: picks
                            .filter((p) => p.kind === "group")
                            .map((p) => p.value)
                        });
                      }}
                      placeholder="从成员中选择审批人..."
                      emptyMessage="请先在上一步中添加成员用户。"
                    />
                    <FieldDescription>审批人必须已是成员。</FieldDescription>
                  </FieldContent>
                </Field>
                <Field>
                  <FieldLabel>必填</FieldLabel>
                  <FieldContent>
                    <Input
                      type="number"
                      min={1}
                      value={s.requiredApprovals}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const n = raw === "" ? 1 : Math.max(1, Number(raw));
                        patchStep(s.key, { requiredApprovals: n });
                      }}
                    />
                  </FieldContent>
                </Field>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 text-sm font-semibold text-foreground">审批允许的操作</div>
      <p className="mb-3 text-xs text-label">
        批准后，定义其使用方式。至少需要设置一项限制。
      </p>

      <div className="overflow-hidden rounded-md border border-border-subtle bg-surface-base/40">
        <div className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-border-faint px-4 py-3">
          <div className="flex min-w-0 items-start gap-3">
            <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-label" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">每次审批的签名数</div>
              <p className="text-xs text-muted">
                单次审批可授权的签名次数。留空表示不限制。
              </p>
            </div>
          </div>
          <Input
            type="number"
            min={1}
            value={state.maxSignings ?? ""}
            onChange={(e) =>
              setState((prev) => ({
                ...prev,
                maxSignings: e.target.value ? Number(e.target.value) : null
              }))
            }
            placeholder="无限"
            className="w-36"
          />
        </div>
        <div className="grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-3">
          <div className="flex min-w-0 items-start gap-3">
            <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-label" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">签名窗口期</div>
              <p className="text-xs text-muted">
                请求可申请的最长签名时间窗口。该时间窗口从请求获批之时起计算。
              </p>
            </div>
          </div>
          <Select
            value={state.maxWindowDuration ?? NO_WINDOW_LIMIT}
            onValueChange={(v) =>
              setState((prev) => ({
                ...prev,
                maxWindowDuration: v === NO_WINDOW_LIMIT ? null : v
              }))
            }
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WINDOW_DURATION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

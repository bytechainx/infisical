import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";

import styles from "./policy-editor.module.css";

export type ApproverKind = "user" | "group";
export type ApproverOption = { value: string; label: string; kind: ApproverKind };

export type PolicyStepDraft = {
  key: string;
  name: string;
  approvers: string[];
  requiredApprovals: number;
};

export type PolicyLimits = { maxSignings: number | null; maxWindowDuration: string | null };

export const approverKey = (kind: ApproverKind, id: string) => `${kind}:${id}`;

const splitKey = (key: string) => {
  const [kind, ...rest] = key.split(":");
  return { kind: kind as ApproverKind, id: rest.join(":") };
};

const NO_WINDOW_LIMIT = "none";

const WINDOW_OPTIONS = [
  { value: NO_WINDOW_LIMIT, label: "无限制" },
  { value: "1h", label: "1 小时" },
  { value: "8h", label: "8 小时" },
  { value: "24h", label: "24 小时" },
  { value: "7d", label: "7 天" },
  { value: "30d", label: "30 天" }
];

export const newPolicyStep = (index: number): PolicyStepDraft => ({
  key: crypto.randomUUID(),
  name: `Step ${index + 1}`,
  approvers: [],
  requiredApprovals: 1
});

export const policyStepsPayload = (steps: PolicyStepDraft[]) =>
  steps.map((step, index) => ({
    stepNumber: index + 1,
    name: step.name.trim() || null,
    requiredApprovals: Math.max(1, step.requiredApprovals),
    approverUserIds: step.approvers
      .map(splitKey)
      .filter((entry) => entry.kind === "user")
      .map((entry) => entry.id),
    approverGroupIds: step.approvers
      .map(splitKey)
      .filter((entry) => entry.kind === "group")
      .map((entry) => entry.id)
  }));

export const policyProblem = (steps: PolicyStepDraft[], limits: PolicyLimits) => {
  const emptyIndex = steps.findIndex((step) => step.approvers.length === 0);
  if (emptyIndex >= 0) return `Step ${emptyIndex + 1} needs at least one approver, or remove it.`;
  const overIndex = steps.findIndex((step) => {
    const users = step.approvers.filter((key) => key.startsWith("user:")).length;
    return users === step.approvers.length && step.requiredApprovals > users;
  });
  if (overIndex >= 0)
    return `Step ${overIndex + 1}: required approvals can't exceed the number of approvers. Add a group to allow more.`;
  if (steps.length && limits.maxSignings == null && !limits.maxWindowDuration)
    return "Set signatures per approval or a signing window.";
  return undefined;
};

export const PolicyStepsEditor = ({
  steps,
  onChange,
  approverOptions,
  emptyApproversText
}: {
  steps: PolicyStepDraft[];
  onChange: (steps: PolicyStepDraft[]) => void;
  approverOptions: ApproverOption[];
  emptyApproversText: string;
}) => {
  const patchStep = (key: string, patch: Partial<PolicyStepDraft>) =>
    onChange(steps.map((step) => (step.key === key ? { ...step, ...patch } : step)));
  const addStep = () => onChange([...steps, newPolicyStep(steps.length)]);
  const options = approverOptions.map((option) => ({
    value: approverKey(option.kind, option.value),
    label: option.label,
    group: option.kind === "group" ? "Groups" : "Users"
  }));

  if (!steps.length)
    return (
      <EmptyState
        size="sm"
        icon="shield"
        title="无需审批"
        description="成员无需他人审批即可进行签名。添加审批步骤以更改此设置。"
        actions={
          <Button variant="outline" icon="plus" onClick={addStep}>
            添加审批步骤
          </Button>
        }
      />
    );

  return (
    <Stack gap={12}>
      {steps.map((step, index) => (
        <Card
          key={step.key}
          variant="framed"
          size="sm"
          title={`步骤 ${index + 1}`}
          action={
            <Button
              variant="ghost"
              size="sm"
              icon="x"
              aria-label={`移除步骤 ${index + 1}`}
              onClick={() => onChange(steps.filter((entry) => entry.key !== step.key))}
            />
          }
        >
          <Stack gap={12} className={styles.step}>
            <Field label="步骤名称">
              <Input
                value={step.name}
                placeholder="工程负责人"
                onChange={(event) => patchStep(step.key, { name: event.target.value })}
              />
            </Field>
            <div className={styles.approvers}>
              <Field
                label="审批人"
                description="审批人必须已是成员，且不能是审计员。"
                wide
              >
                <Combobox
                  multiple
                  label="审批人"
                  placeholder="选择审批人"
                  emptyText={emptyApproversText}
                  options={options}
                  value={step.approvers}
                  onValueChange={(approvers) => patchStep(step.key, { approvers })}
                />
              </Field>
              <Field label="必填">
                <Input
                  type="number"
                  min={1}
                  value={String(step.requiredApprovals)}
                  onChange={(event) =>
                    patchStep(step.key, {
                      requiredApprovals: Math.max(1, Number(event.target.value) || 1)
                    })
                  }
                />
              </Field>
            </div>
          </Stack>
        </Card>
      ))}
      <div>
        <Button variant="outline" icon="plus" onClick={addStep}>
          添加步骤
        </Button>
      </div>
    </Stack>
  );
};

export const PolicyLimitsFields = ({
  limits,
  onChange,
  showError
}: {
  limits: PolicyLimits;
  onChange: (limits: PolicyLimits) => void;
  showError?: boolean;
}) => (
  <Grid columns={2} gap={16}>
    <Field
      label="每次审批的签名数"
      description="单次审批可用于签名的次数。留空表示不限制。"
      error={showError ? "Set a limit here or pick a signing window." : undefined}
    >
      <Input
        type="number"
        min={1}
        value={limits.maxSignings == null ? "" : String(limits.maxSignings)}
        placeholder="无限"
        invalid={showError}
        onChange={(event) =>
          onChange({
            ...limits,
            maxSignings: event.target.value ? Math.max(1, Number(event.target.value)) : null
          })
        }
      />
    </Field>
    <Field
      label="签名窗口期"
      description="请求可申请的最长时段，从请求获批时开始计算。"
      error={showError ? "Pick a window here or set signatures per approval." : undefined}
    >
      <Select
        aria-label="签名窗口期"
        invalid={showError}
        value={limits.maxWindowDuration ?? NO_WINDOW_LIMIT}
        options={WINDOW_OPTIONS}
        onValueChange={(next) =>
          onChange({ ...limits, maxWindowDuration: next === NO_WINDOW_LIMIT ? null : next })
        }
      />
    </Field>
  </Grid>
);

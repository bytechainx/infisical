import { ArrowDownIcon, InfoIcon, PlusIcon, ShieldIcon, XIcon } from "lucide-react";

import {
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  IconButton,
  Input
} from "@app/components/v3";

import { approverKey, ApproverOption, StepDraft } from "./types";

type Props = {
  steps: StepDraft[];
  approverOptions: ApproverOption[];
  onAddStep: () => void;
  onRemoveStep: (key: string) => void;
  onUpdateStep: (key: string, patch: Partial<StepDraft>) => void;
};

export const ApproversStep = ({
  steps,
  approverOptions,
  onAddStep,
  onRemoveStep,
  onUpdateStep
}: Props) => (
  <>
    <h2 className="text-xl font-normal text-foreground">审批策略</h2>
    <p className="mt-1 mb-4 text-sm text-label">
      如果签名需要审批，请添加审批人；否则成员可直接签名。
    </p>

    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-foreground">批准</p>
        <p className="mt-0.5 text-xs text-label">
          审批按顺序执行。每个步骤都需要达到所列数量的审批人批准。
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onAddStep}>
        <PlusIcon className="h-3.5 w-3.5" />
        <span>添加步骤</span>
      </Button>
    </div>

    {steps.length === 0 ? (
      <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border-subtle p-8 text-center">
        <ShieldIcon className="h-5 w-5 text-surface-selected" />
        <p className="text-sm text-label">无审批步骤。成员可直接签名。</p>
        <Button variant="outline" size="sm" onClick={onAddStep}>
          <PlusIcon className="h-3.5 w-3.5" />
          <span>添加步骤</span>
        </Button>
      </div>
    ) : (
      <div className="space-y-3">
        {steps.map((s, idx) => (
          <div key={s.key}>
            {idx > 0 && (
              <div className="flex justify-center py-1">
                <ArrowDownIcon className="h-4 w-4 text-surface-selected" />
              </div>
            )}
            <div className="rounded-md border border-border-subtle bg-surface-base/40 p-4">
              <div className="flex items-start gap-3">
                <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-raised text-[11px] font-medium text-muted">
                  {idx + 1}
                </div>
                <Input
                  placeholder="步骤名称（例如：工程主管）"
                  value={s.name}
                  onChange={(e) => onUpdateStep(s.key, { name: e.target.value })}
                  className="flex-1"
                />
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label="移除步骤"
                  onClick={() => onRemoveStep(s.key)}
                >
                  <XIcon className="h-4 w-4" />
                </IconButton>
              </div>
              <FieldGroup className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="md:col-span-2">
                  <Field>
                    <FieldLabel htmlFor={`edit-signer-approvers-${s.key}`}>审批人</FieldLabel>
                    <FieldContent>
                      <Combobox
                        id={`edit-signer-approvers-${s.key}`}
                        multiple
                        options={approverOptions}
                        getOptionGroup={(option) => (option.kind === "group" ? "Groups" : "Users")}
                        getOptionValue={(option) => approverKey(option.kind, option.value)}
                        getOptionLabel={(option) => option.label}
                        includeMissingSelectedOptions={false}
                        value={s.approvers}
                        onValueChange={(approvers) => {
                          onUpdateStep(s.key, { approvers });
                        }}
                        placeholder="从成员中选择审批人..."
                        emptyMessage="无符合条件的成员"
                      />
                      <FieldDescription>审批人必须已是成员。</FieldDescription>
                    </FieldContent>
                  </Field>
                </div>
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
                        onUpdateStep(s.key, { requiredApprovals: n });
                      }}
                    />
                  </FieldContent>
                </Field>
              </FieldGroup>
            </div>
          </div>
        ))}

        <p className="flex items-center gap-1.5 text-xs text-muted">
          <InfoIcon className="h-3.5 w-3.5" />
          您可以随时添加或更改审批人。
        </p>
      </div>
    )}
  </>
);

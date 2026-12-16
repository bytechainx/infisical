import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  INFRA_UNMARK_SENSITIVE_ERROR,
  infraVariableKeyError,
  InfraVariableCategory,
  type TInfraVariable
} from "@app/hooks/api/infraManager";

import { useV4Adapter } from "../../data/adapters";
import { attempt } from "./shared";

type Draft = {
  key: string;
  category: InfraVariableCategory;
  value: string;
  sensitive: boolean;
  hcl: boolean;
  description: string;
};

const draftOf = (variable?: TInfraVariable): Draft => ({
  key: variable?.key ?? "",
  category: variable?.category ?? InfraVariableCategory.Terraform,
  value: variable?.value ?? "",
  sensitive: variable?.sensitive ?? false,
  hcl: variable?.hcl ?? false,
  description: variable?.description ?? ""
});

export const VariableSheet = ({
  projectId,
  variable,
  canManageEnvironment,
  takenKeys,
  onOpenChange
}: {
  projectId: string;
  variable?: TInfraVariable;
  canManageEnvironment: boolean;
  takenKeys: readonly string[];
  onOpenChange: (open: boolean) => void;
}) => {
  const { actions } = useV4Adapter("infraManager");
  const [initial] = useState(() => draftOf(variable));
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty:
      !saved && (Object.keys(initial) as (keyof Draft)[]).some((k) => draft[k] !== initial[k]),
    onDiscard: () => onOpenChange(false)
  });
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const isTerraform = draft.category === InfraVariableCategory.Terraform;

  const validate = () => {
    const fields: Record<string, string> = {};
    const key = draft.key.trim();
    if (!key) fields.key = "Required";
    else if (infraVariableKeyError(draft.category, key))
      fields.key = infraVariableKeyError(draft.category, key) ?? "";
    else if (takenKeys.includes(`${draft.category}:${key}`))
      fields.key = `A variable named '${key}' already exists.`;
    if (variable?.sensitive && !draft.sensitive && draft.value === "")
      fields.value = INFRA_UNMARK_SENSITIVE_ERROR;
    return Object.keys(fields).length ? { fields } : true;
  };

  return (
    <>
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        open
        onOpenChange={(open) => !open && requestDiscard()}
        title={variable ? `编辑 ${variable.key}` : "添加变量"}
        completeLabel={variable ? "Save" : "Add variable"}
        onComplete={async () => {
          const key = draft.key.trim();
          const isSaved = await attempt(
            actions.upsertVariable(projectId, {
              id: variable?.id,
              key,
              category: draft.category,
              value: draft.value,
              sensitive: draft.sensitive,
              hcl: isTerraform && draft.hcl,
              description: draft.description.trim()
            }),
            `Variable ${key} ${variable ? "updated" : "added"}`,
            "Couldn't save the variable"
          );
          if (!isSaved) return;
          setSaved(true);
          onOpenChange(false);
        }}
        steps={[
          {
            title: "变量",
            validate,
            content: (
              <Stack gap={16}>
                <Field label="分类">
                  <Select
                    aria-label="分类"
                    value={draft.category}
                    onChange={(value) => set({ category: value as InfraVariableCategory })}
                    options={[
                      {
                        value: InfraVariableCategory.Terraform,
                        label: "Terraform 变量",
                        description: "作为输入变量传递给配置。"
                      },
                      {
                        value: InfraVariableCategory.Environment,
                        label: "环境变量",
                        description: canManageEnvironment
                          ? "在执行器网关的运行 Shell 中设置。"
                          : "您的角色无法设置环境变量。",
                        disabled: !canManageEnvironment
                      }
                    ]}
                  />
                </Field>
                <Field label="密钥" name="key">
                  <Input
                    mono
                    value={draft.key}
                    maxLength={128}
                    autoComplete="off"
                    placeholder={isTerraform ? "instance_type" : "AWS_REGION"}
                    onChange={(event) => set({ key: event.target.value })}
                  />
                </Field>
                <Field label="值" name="value">
                  {draft.sensitive ? (
                    <SecretInput
                      aria-label="值"
                      value={draft.value}
                      onChange={(value) => set({ value })}
                    />
                  ) : (
                    <Textarea
                      mono
                      rows={3}
                      value={draft.value}
                      onChange={(event) => set({ value: event.target.value })}
                    />
                  )}
                </Field>
                <Switch
                  layout="row"
                  label="敏感"
                  description="在控制台和运行日志中隐藏该值。"
                  checked={draft.sensitive}
                  onCheckedChange={(sensitive) => set({ sensitive })}
                />
                {isTerraform && (
                  <Switch
                    layout="row"
                    label="HCL"
                    description="将值解析为 HCL，适用于列表、映射和表达式。"
                    checked={draft.hcl}
                    onCheckedChange={(hcl) => set({ hcl })}
                  />
                )}
                <Field label="描述" optional>
                  <Input
                    value={draft.description}
                    maxLength={200}
                    onChange={(event) => set({ description: event.target.value })}
                  />
                </Field>
              </Stack>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog {...discardDialogProps} title="放弃此变量？" />
    </>
  );
};

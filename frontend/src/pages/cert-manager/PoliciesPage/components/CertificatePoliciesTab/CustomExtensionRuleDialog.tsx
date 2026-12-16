import { useEffect, useState } from "react";

import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import {
  CertExtensionCriticality,
  CertExtensionInclude,
  customExtensionLabelFor,
  getPresetExtensionCriticality,
  isPresetExtensionOid
} from "@app/helpers/certificateConstants";
import { CustomExtensionOidSelect } from "@app/pages/cert-manager/components/CustomExtensionOidSelect";

export const ANY_CRITICALITY = "any";

export type TCustomExtensionRuleDraft = {
  oid: string;
  label: string;
  include: CertExtensionInclude;
  critical: CertExtensionCriticality | "";
  value: string;
};

const INCLUDE_OPTIONS = [
  { value: CertExtensionInclude.ALLOWED, label: "允许" },
  { value: CertExtensionInclude.REQUIRED, label: "必填" },
  { value: CertExtensionInclude.DENIED, label: "已拒绝" }
] as const;

export const CUSTOM_EXTENSION_CRITICALITY_LABELS: Record<string, string> = {
  "": "Critical and non-critical allowed",
  [CertExtensionCriticality.CRITICAL]: "Always critical",
  [CertExtensionCriticality.NOT_CRITICAL]: "Never critical"
};

const CRITICALITY_OPTIONS = [
  { value: ANY_CRITICALITY, label: CUSTOM_EXTENSION_CRITICALITY_LABELS[""] },
  {
    value: CertExtensionCriticality.CRITICAL,
    label: CUSTOM_EXTENSION_CRITICALITY_LABELS[CertExtensionCriticality.CRITICAL]
  },
  {
    value: CertExtensionCriticality.NOT_CRITICAL,
    label: CUSTOM_EXTENSION_CRITICALITY_LABELS[CertExtensionCriticality.NOT_CRITICAL]
  }
] as const;

const OID_PATTERN = /^[0-2](\.(0|[1-9][0-9]{0,14})){1,20}$/;

const EMPTY_DRAFT: TCustomExtensionRuleDraft = {
  oid: "",
  label: "",
  include: CertExtensionInclude.ALLOWED,
  critical: "",
  value: "*"
};

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: (rule: TCustomExtensionRuleDraft) => void;
  initialRule?: TCustomExtensionRuleDraft | null;
};

export const CustomExtensionRuleDialog = ({
  isOpen,
  onOpenChange,
  onConfirm,
  initialRule
}: Props) => {
  const isEdit = Boolean(initialRule);
  const [draft, setDraft] = useState<TCustomExtensionRuleDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(initialRule ?? EMPTY_DRAFT);
      setError(null);
    }
  }, [isOpen, initialRule]);

  const isPreset = isPresetExtensionOid(draft.oid);

  const handleConfirm = () => {
    const oid = draft.oid.trim();
    if (!OID_PATTERN.test(oid)) {
      setError("Enter a valid object identifier, for example 1.3.6.1.4.1.311.25.2");
      return;
    }
    onConfirm({
      ...draft,
      oid,
      label: isPreset ? "" : draft.label.trim(),
      critical: isPreset ? "" : draft.critical,
      value: draft.value.trim() || "*"
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "编辑自定义扩展规则" : "添加自定义扩展规则"}
          </DialogTitle>
          <DialogDescription>
            为对象标识符添加一个值模式。为同一 OID 添加多条规则即可接受多个值。
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <Field>
            <FieldLabel>对象标识符</FieldLabel>
            <FieldContent>
              <CustomExtensionOidSelect
                placeholder="选择或输入 OID"
                value={draft.oid}
                onChange={(oid) => {
                  setDraft((current) => ({ ...current, oid }));
                  setError(null);
                }}
                isError={Boolean(error)}
              />
              {error && <FieldError>{error}</FieldError>}
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel>名称</FieldLabel>
            <FieldContent>
              <Input
                placeholder="例如 设备合规标记"
                value={isPreset ? customExtensionLabelFor(draft.oid) : draft.label}
                disabled={isPreset}
                onChange={(e) => setDraft((current) => ({ ...current, label: e.target.value }))}
              />
              <FieldDescription>
                {isPreset
                  ? "Infisical 将为此扩展命名。"
                  : "可选标签，将在显示此扩展的所有位置展示。"}
              </FieldDescription>
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel>规则</FieldLabel>
            <FieldContent>
              <Select
                value={draft.include}
                onValueChange={(value) =>
                  setDraft((current) => ({ ...current, include: value as CertExtensionInclude }))
                }
              >
                <SelectTrigger className="w-full" aria-label="规则">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {INCLUDE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel>严重程度</FieldLabel>
            <FieldContent>
              <Select
                value={
                  (isPreset ? getPresetExtensionCriticality(draft.oid) : draft.critical) ||
                  ANY_CRITICALITY
                }
                disabled={isPreset}
                onValueChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    critical: value === ANY_CRITICALITY ? "" : (value as CertExtensionCriticality)
                  }))
                }
              >
                <SelectTrigger className="w-full" aria-label="严重程度">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {CRITICALITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isPreset && (
                <FieldDescription>由该扩展规范固定。</FieldDescription>
              )}
            </FieldContent>
          </Field>

          <Field>
            <FieldLabel>值模式</FieldLabel>
            <FieldContent>
              <Input
                placeholder="*"
                value={draft.value}
                onChange={(e) => setDraft((current) => ({ ...current, value: e.target.value }))}
              />
              <FieldDescription>
                此规则匹配的单个值，可使用 * 作为通配符。单独使用 * 表示匹配任意值。
              </FieldDescription>
            </FieldContent>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="button" onClick={handleConfirm}>
            {isEdit ? "保存规则" : "添加扩展"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

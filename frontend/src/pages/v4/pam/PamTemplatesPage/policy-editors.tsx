import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field, FieldSet } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { TagsInput } from "@infisical/cipher/ui/tags-input";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  cleanOutputMasking,
  COLUMN_RULE_SHAPES,
  columnModeSwitchWarning,
  columnRuleError,
  parseOutputMasking,
  type TOutputMasking
} from "@app/helpers/pamColumnMasking";
import { policyNumberError } from "@app/helpers/pamPolicies";
import {
  PamAccountType,
  PamColumnMaskingMode,
  PamOutputMaskingPreset,
  type TPamPolicyDescriptor
} from "@app/hooks/api/pam";

export type PolicyEditorProps = {
  policy: TPamPolicyDescriptor;
  accountType: PamAccountType;
  value: unknown;
  onChange: (value: unknown) => void;
};

const DEFAULT_PATTERN_PLACEHOLDER =
  "rm\\s+-rf.*\npassword\\s*=\\s*\\S+\n\\b\\d{3}-\\d{2}-\\d{4}\\b";
const SQL_PATTERN_PLACEHOLDER = "^\\s*drop\\b\n\\btruncate\\b\n^\\s*grant\\b";
const COMMAND_BLOCKING_PLACEHOLDERS: Partial<Record<PamAccountType, string>> = {
  [PamAccountType.Snowflake]: SQL_PATTERN_PLACEHOLDER,
  [PamAccountType.ClickHouse]: SQL_PATTERN_PLACEHOLDER
};
const MASKING_PLACEHOLDER = "acme_[a-z0-9]{24}\ninternal-vault://\\S+";

export const BooleanPolicyEditor = ({ policy, value, onChange }: PolicyEditorProps) => (
  <Switch
    layout="row"
    label={policy.label}
    description={policy.description}
    checked={value === true}
    onCheckedChange={onChange}
  />
);

const NumberPolicyEditor = ({
  policy,
  value,
  onChange,
  placeholder
}: PolicyEditorProps & { placeholder: string }) => (
  <Field label={policy.label} description={policy.description} error={policyNumberError(value)}>
    <Input
      type="number"
      width="sm"
      placeholder={placeholder}
      value={typeof value === "number" ? String(value) : ""}
      onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))}
      onWheel={(event) => event.currentTarget.blur()}
    />
  </Field>
);

export const DurationPolicyEditor = (props: PolicyEditorProps) => (
  <NumberPolicyEditor {...props} placeholder="3600" />
);

export const MaxRowsReturnedEditor = (props: PolicyEditorProps) => (
  <NumberPolicyEditor {...props} placeholder="1000" />
);

export const CommandBlockingEditor = ({
  policy,
  accountType,
  value,
  onChange
}: PolicyEditorProps) => (
  <Field label={policy.label} description={policy.description}>
    <Textarea
      mono
      rows={5}
      placeholder={COMMAND_BLOCKING_PLACEHOLDERS[accountType] ?? DEFAULT_PATTERN_PLACEHOLDER}
      value={typeof value === "string" ? value : ""}
      onChange={(event) => onChange(event.target.value)}
    />
  </Field>
);

const PRESETS: { value: PamOutputMaskingPreset; label: string; meta: string }[] = [
  {
    value: PamOutputMaskingPreset.AccountCredentials,
    label: "账户凭据",
    meta: "password, keys, tokens"
  },
  { value: PamOutputMaskingPreset.Email, label: "邮箱地址", meta: "jane@acme.com" },
  { value: PamOutputMaskingPreset.PhoneNumber, label: "电话号码", meta: "(555) 123-4567" },
  { value: PamOutputMaskingPreset.Ssn, label: "社会安全号码", meta: "123-45-6789" },
  {
    value: PamOutputMaskingPreset.CreditCard,
    label: "信用卡号",
    meta: "4111 1111 1111 1111"
  },
  { value: PamOutputMaskingPreset.IpAddress, label: "IPv4 地址", meta: "192.168.1.10" },
  { value: PamOutputMaskingPreset.Jwt, label: "JSON Web Tokens", meta: "header.payload.signature" },
  {
    value: PamOutputMaskingPreset.ConnectionString,
    label: "连接字符串密码",
    meta: "passwords in URLs"
  }
];

const COLUMNS_OFF = "off";

export const OutputMaskingPolicyEditor = ({
  policy,
  accountType,
  value,
  onChange
}: PolicyEditorProps) => {
  const { presets, patterns, columns } = parseOutputMasking(value);
  const shape = COLUMN_RULE_SHAPES[accountType];
  const [ruleError, setRuleError] = useState<string | undefined>();
  const [modeSwitch, setModeSwitch] = useState<{ mode: string; warning: string } | null>(null);
  const [isModeSwitchOpen, setIsModeSwitchOpen] = useState(false);
  const update = (next: TOutputMasking) => onChange(cleanOutputMasking(next));
  const toColumnMode = (mode: string) =>
    mode === COLUMNS_OFF ? null : (mode as PamColumnMaskingMode);
  const applyMode = (mode: string) => {
    const columnMode = toColumnMode(mode);
    setRuleError(undefined);
    update({
      presets,
      patterns,
      columns: columnMode
        ? { mode: columnMode, rules: columns?.mode === columnMode ? columns.rules : [] }
        : undefined
    });
  };
  const nounPlural = shape?.noun === "field" ? "fields" : "columns";
  const nounTitle = shape?.noun === "field" ? "Fields" : "Columns";

  return (
    <FieldSet legend={policy.label} description={policy.description}>
      <Stack gap={16}>
        {shape && (
          <Field
            label={nounTitle}
            description={
              columns &&
              (columns.mode === PamColumnMaskingMode.MaskListed
                ? shape.maskListedHelp
                : shape.showOnlyHelp)
            }
          >
            <Stack gap={8}>
              <Select
                label={nounTitle}
                options={[
                  { value: COLUMNS_OFF, label: "关闭" },
                  {
                    value: PamColumnMaskingMode.ShowOnlyListed,
                    label: `仅显示列出的 ${nounPlural}（推荐）`
                  },
                  {
                    value: PamColumnMaskingMode.MaskListed,
                    label: `对列出的 ${nounPlural} 进行脱敏（尽力而为）`
                  }
                ]}
                value={columns?.mode ?? COLUMNS_OFF}
                onChange={(mode: string) => {
                  const warning = columnModeSwitchWarning(shape, columns, toColumnMode(mode));
                  if (!warning) {
                    applyMode(mode);
                    return;
                  }
                  setModeSwitch({ mode, warning });
                  setIsModeSwitchOpen(true);
                }}
              />
              {columns && (
                <Field
                  label={`${nounTitle} 至 ${columns.mode === PamColumnMaskingMode.MaskListed ? "mask" : "show"}`}
                  description={`每项一个 ${shape.format}。名称中可使用 * 作为通配符，例如 ${shape.wildcardExample}。匹配不区分大小写。`}
                  error={ruleError}
                >
                  <TagsInput
                    mono
                    label={`${nounTitle} 至 ${columns.mode === PamColumnMaskingMode.MaskListed ? "mask" : "show"}`}
                    placeholder={shape.placeholder}
                    value={columns.rules}
                    invalid={Boolean(ruleError)}
                    validate={(rule, existing) =>
                      columnRuleError(shape, rule, existing) ?? undefined
                    }
                    onValidationChange={setRuleError}
                    onValueChange={(rules) =>
                      update({ presets, patterns, columns: { ...columns, rules } })
                    }
                  />
                </Field>
              )}
            </Stack>
          </Field>
        )}
        <Field label="预设">
          <Combobox
            multiple
            label="预设"
            placeholder="选择预设..."
            clearable
            clearLabel="Clear all presets"
            options={PRESETS}
            value={presets}
            onValueChange={(selection) =>
              update({ patterns, columns, presets: selection as PamOutputMaskingPreset[] })
            }
          />
        </Field>
        <Field
          label="自定义模式"
          description="每行一个正则表达式，除预设外还将对匹配内容进行脱敏。"
        >
          <Textarea
            mono
            rows={3}
            placeholder={MASKING_PLACEHOLDER}
            value={patterns}
            onChange={(event) => update({ presets, columns, patterns: event.target.value })}
          />
        </Field>
        <AlertDialog open={isModeSwitchOpen} onOpenChange={setIsModeSwitchOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>清除已列出项 {nounTitle}?</AlertDialogTitle>
              <AlertDialogDescription>{modeSwitch?.warning}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => modeSwitch && applyMode(modeSwitch.mode)}
              >
                {modeSwitch?.mode === COLUMNS_OFF ? "关闭" : "切换模式"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Alert tone="warn" title="输出脱敏将尽力执行">
          {shape
            ? `掩码可防止值意外暴露（例如 AI Agent 读取查询结果时）。但有意查看这些值的用户仍可绕过 ${nounPlural} 列出的模式与掩码（例如先对数据进行编码），也可通过按其 ${shape.noun} 筛选来推断被掩码的值。对于账户绝不可见的数据，请使用数据库授权进行限制。`
            : "掩码可防止值意外暴露，例如在 AI Agent 读取命令输出时。想要查看值的用户仍可绕过此限制，例如先对数据进行编码。"}
        </Alert>
      </Stack>
    </FieldSet>
  );
};

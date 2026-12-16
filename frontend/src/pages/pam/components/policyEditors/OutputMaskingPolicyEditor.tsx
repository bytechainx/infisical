import { useState } from "react";

import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Combobox,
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
  TagsInput,
  TextArea
} from "@app/components/v3";
import {
  cleanOutputMasking,
  COLUMN_RULE_SHAPES,
  columnModeSwitchWarning,
  columnRuleError,
  parseOutputMasking,
  TOutputMasking
} from "@app/helpers/pamColumnMasking";
import { PamColumnMaskingMode, PamOutputMaskingPreset } from "@app/hooks/api/pam";

import { PolicyEditorProps } from "./types";

const PRESETS: { key: PamOutputMaskingPreset; label: string; example: string }[] = [
  {
    key: PamOutputMaskingPreset.AccountCredentials,
    label: "账户凭据",
    example: "password, keys, tokens"
  },
  { key: PamOutputMaskingPreset.Email, label: "邮箱地址", example: "jane@acme.com" },
  { key: PamOutputMaskingPreset.PhoneNumber, label: "电话号码", example: "(555) 123-4567" },
  { key: PamOutputMaskingPreset.Ssn, label: "社会安全号码", example: "123-45-6789" },
  {
    key: PamOutputMaskingPreset.CreditCard,
    label: "信用卡号",
    example: "4111 1111 1111 1111"
  },
  { key: PamOutputMaskingPreset.IpAddress, label: "IPv4 地址", example: "192.168.1.10" },
  { key: PamOutputMaskingPreset.Jwt, label: "JSON Web Tokens", example: "eyJhbGciOiJIUzI1NiJ9…" },
  {
    key: PamOutputMaskingPreset.ConnectionString,
    label: "连接字符串密码",
    example: "passwords in URLs"
  }
];

// Names can contain spaces and commas, so only Enter or a pasted newline ends an entry.
const RULE_SEPARATORS: string[] = [];
const RULE_PASTE_DELIMITER = /\r?\n/;

const COLUMNS_OFF = "off";

export const OutputMaskingPolicyEditor = ({
  accountType,
  label,
  description,
  value,
  onChange
}: PolicyEditorProps) => {
  const { presets, patterns, columns } = parseOutputMasking(value);
  const shape = COLUMN_RULE_SHAPES[accountType];
  const [ruleValidationError, setRuleValidationError] = useState<string | null>(null);
  const [modeSwitch, setModeSwitch] = useState<{ mode: string; warning: string } | null>(null);
  const [isModeSwitchOpen, setIsModeSwitchOpen] = useState(false);

  const update = (next: TOutputMasking) => onChange(cleanOutputMasking(next));
  const toColumnMode = (mode: string) =>
    mode === COLUMNS_OFF ? null : (mode as PamColumnMaskingMode);
  const applyMode = (mode: string) => {
    const columnMode = toColumnMode(mode);
    setRuleValidationError(null);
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
    <Field>
      <FieldContent>
        <FieldTitle>{label}</FieldTitle>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
      {shape && (
        <Field>
          <FieldLabel htmlFor="output-masking-columns-mode">{nounTitle}</FieldLabel>
          <Select
            value={columns?.mode ?? COLUMNS_OFF}
            onValueChange={(mode) => {
              const warning = columnModeSwitchWarning(shape, columns, toColumnMode(mode));
              if (!warning) {
                applyMode(mode);
                return;
              }
              setModeSwitch({ mode, warning });
              setIsModeSwitchOpen(true);
            }}
          >
            <SelectTrigger id="output-masking-columns-mode" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={COLUMNS_OFF}>关闭</SelectItem>
              <SelectItem value={PamColumnMaskingMode.ShowOnlyListed}>
                仅显示已列出项 {nounPlural} （推荐）
              </SelectItem>
              <SelectItem value={PamColumnMaskingMode.MaskListed}>
                掩码已列出的项 {nounPlural} （尽力而为）
              </SelectItem>
            </SelectContent>
          </Select>
          {columns && (
            <>
              <TagsInput
                id="output-masking-columns-rules"
                aria-label={`${nounTitle} 至 ${columns.mode === PamColumnMaskingMode.MaskListed ? "mask" : "show"}`}
                value={columns.rules}
                onValueChange={(rules) =>
                  update({ presets, patterns, columns: { ...columns, rules } })
                }
                validateTag={(rule, existing) => columnRuleError(shape, rule, existing)}
                onValidationError={setRuleValidationError}
                onInputValueChange={() => setRuleValidationError(null)}
                isError={Boolean(ruleValidationError)}
                placeholder={shape.placeholder}
                separators={RULE_SEPARATORS}
                pasteDelimiter={RULE_PASTE_DELIMITER}
              />
              {ruleValidationError ? (
                <FieldError>{ruleValidationError}</FieldError>
              ) : (
                <FieldDescription>
                  单个 {shape.format} 每条记录。在名称中使用 * 作为通配符，例如{" "}
                  {shape.wildcardExample}。匹配时忽略大小写。
                </FieldDescription>
              )}
              <FieldDescription>
                {columns.mode === PamColumnMaskingMode.MaskListed
                  ? shape.maskListedHelp
                  : shape.showOnlyHelp}
              </FieldDescription>
            </>
          )}
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="output-masking-presets">预设</FieldLabel>
        <Combobox
          id="output-masking-presets"
          multiple
          options={PRESETS}
          value={PRESETS.filter((preset) => presets.includes(preset.key))}
          onValueChange={(options) =>
            update({ patterns, columns, presets: options.map((option) => option.key) })
          }
          getOptionValue={(option) => option.key}
          getOptionLabel={(option) => option.label}
          renderOption={(option) => (
            <div className="flex min-w-0 items-center justify-between gap-4">
              <span className="truncate">{option.label}</span>
              <span className="shrink-0 font-mono text-xs text-muted">{option.example}</span>
            </div>
          )}
          placeholder="选择预设..."
          searchAriaLabel="Search presets"
          clearAriaLabel="Clear all presets"
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="output-masking-patterns">自定义模式</FieldLabel>
        <TextArea
          id="output-masking-patterns"
          rows={3}
          placeholder={"acme_[a-z0-9]{24}\ninternal-vault://\\S+"}
          value={patterns}
          onChange={(e) => update({ presets, columns, patterns: e.target.value })}
        />
        <FieldDescription>
          每行一个正则表达式，除上述预设外还将对匹配内容进行脱敏。
        </FieldDescription>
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
              variant="danger"
              onClick={() => modeSwitch && applyMode(modeSwitch.mode)}
            >
              {modeSwitch?.mode === COLUMNS_OFF ? "关闭" : "切换模式"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Alert variant="warning">
        <AlertTitle>输出脱敏将尽力执行</AlertTitle>
        <AlertDescription>
          {shape
            ? `掩码可防止值意外暴露（例如 AI Agent 读取查询结果时）。但有意查看这些值的用户仍可绕过 ${nounPlural} 列出的模式与掩码（例如先对数据进行编码），也可通过按其 ${shape.noun} 筛选来推断被掩码的值。对于账户绝不可见的数据，请使用数据库授权进行限制。`
            : "掩码可防止值意外暴露，例如在 AI Agent 读取命令输出时。想要查看值的用户仍可绕过此限制，例如先对数据进行编码。"}
        </AlertDescription>
      </Alert>
    </Field>
  );
};

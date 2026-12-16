import { useId, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { Select } from "@infisical/cipher/ui/select";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import picomatch from "picomatch";

import { availableFirst } from "../../components/available-first";
import { RESTRICTED } from "../ui";
import {
  actionLabel,
  allowedConditions,
  type Condition,
  disallowingActions,
  type Operator,
  type RuleErrors
} from "./permissions-model";

import styles from "./roles.module.css";

type ConditionOption = { value: string; label: string; description?: string };

const ENVIRONMENT: ConditionOption = {
  value: "environment",
  label: "环境标识",
  description: "例如 dev、staging 或 prod"
};
const SECRET_PATH: ConditionOption = {
  value: "secretPath",
  label: "密钥路径",
  description: "例如 /app/config"
};
const CONNECTION_ID: ConditionOption = {
  value: "connectionId",
  label: "应用连接 ID"
};
const assignable = (target: string): ConditionOption[] => [
  {
    value: "assignableRole",
    label: "可分配角色",
    description: `此角色可分配给 ${target} 的角色，例如 admin 或 viewer`
  },
  {
    value: "assignableSubject",
    label: "可分配的主体",
    description: `此角色可作为额外权限授予 ${target} 的策略，例如密钥`
  },
  {
    value: "assignableAction",
    label: "可分配的操作",
    description: `此角色可作为额外权限授予 ${target} 的操作，例如 secrets:describeSecret`
  }
];

const NAME: ConditionOption = { value: "name", label: "名称" };

const GENERAL = [ENVIRONMENT, SECRET_PATH];

export const CONDITION_OPTIONS: Record<string, ConditionOption[]> = {
  secrets: [
    ENVIRONMENT,
    SECRET_PATH,
    { value: "secretName", label: "密钥名称" },
    { value: "secretTags", label: "密钥标签" }
  ],
  "dynamic-secrets": [
    ENVIRONMENT,
    SECRET_PATH,
    {
      value: "metadataKey",
      label: "元数据键",
      description: "与 $elemMatch 配合用于嵌套匹配"
    },
    {
      value: "metadataValue",
      label: "元数据值",
      description: "与 $elemMatch 配合用于嵌套匹配"
    }
  ],
  "secret-folders": GENERAL,
  "secret-imports": GENERAL,
  commits: GENERAL,
  "honey-tokens": GENERAL,
  "proxied-services": GENERAL,
  "project-folder-grant": GENERAL,
  identity: [
    {
      value: "identityId",
      label: "身份 ID"
    },
    ...assignable("machine identities")
  ],
  member: [
    {
      value: "userEmail",
      label: "用户邮箱"
    },
    ...assignable("users")
  ],
  groups: [
    { value: "groupName", label: "用户组名称" },
    {
      value: "assignableRole",
      label: "可分配角色",
      description: "此角色可分配给用户组的角色，例如 admin 或 viewer"
    }
  ],
  "secret-rotation": [ENVIRONMENT, SECRET_PATH, CONNECTION_ID],
  "secret-syncs": [ENVIRONMENT, SECRET_PATH, CONNECTION_ID],
  "secret-event-subscriptions": GENERAL,
  "app-connections": [
    {
      value: "connectionId",
      label: "连接 ID"
    }
  ],
  "certificate-authorities": [NAME],
  certificates: [
    {
      value: "commonName",
      label: "通用名称",
      description: "证书的通用名称 (CN)"
    },
    {
      value: "altNames",
      label: "使用者备用名称",
      description: "证书的主题备用名称（SANs）"
    },
    { value: "serialNumber", label: "序列号" },
    { value: "metadataKey", label: "元数据键" },
    { value: "metadataValue", label: "元数据值" }
  ],
  "certificate-profiles": [{ value: "slug", label: "名称" }],
  "certificate-policies": [NAME],
  "pki-subscribers": [NAME],
  "pki-syncs": [{ value: "name", label: "同步名称" }]
};

const EQ = { value: "$eq", label: "等于" };
const NEQ = { value: "$ne", label: "不等于" };
const IN = { value: "$in", label: "在" };
const GLOB = { value: "$glob", label: "Glob 匹配" };

const operatorsFor = (lhs: string, subject: string) => {
  if (subject === "certificates" && (lhs === "metadataKey" || lhs === "metadataValue"))
    return [EQ, IN];
  if (lhs === "secretTags")
    return [
      { value: "$in", label: "包含" },
      { value: "$all", label: "包含全部" }
    ];
  if (
    ["metadataKey", "metadataValue", "identityId", "connectionId", "role", "eventType"].includes(
      lhs
    )
  )
    return [EQ, NEQ, IN];
  return [EQ, NEQ, GLOB, IN];
};

const OPERATOR_HELP: Record<string, string> = {
  $in: "Comma-separated values. Matches any of them.",
  $all: "Comma-separated values. All must be present."
};

const defaultOperator = (lhs: string): Operator => (lhs === "secretTags" ? "$in" : "$eq");

const GlobInfo = () => {
  const id = useId();
  const [pattern, setPattern] = useState("");
  const [text, setText] = useState("");
  const hasInput = Boolean(pattern && text);
  const isMatch = hasInput && picomatch.isMatch(text, pattern, { strictSlashes: false });
  return (
    <div className={styles.globInfo}>
      <p>Glob 模式使用特殊通配符来匹配资源或路径：</p>
      <ul className={styles.globList}>
        <li>
          <code>*</code> 匹配除以下字符外的任意字符 <code>/</code> (e.g., <code>dev-*</code>{" "}
          匹配 <code>dev-api</code>)
        </li>
        <li>
          <code>**</code> 跨多个层级匹配，包括 <code>/</code> (e.g.,{" "}
          <code>/services/**</code>)
        </li>
        <li>
          <code>?</code> 精确匹配一个字符（例如， <code>db-?</code>)
        </li>
        <li>
          <code>{"{a,b}"}</code> 匹配任一备选项
        </li>
      </ul>
      <p className={styles.muted}>
        末尾的 <code>{"/*"}</code> 仅匹配文件夹的直接子项，而不匹配文件夹本身： <code>/app/*</code> 不直接匹配以下路径中的密钥： <code>/app</code>。请使用{" "}
        <code>/app/**</code> 以匹配文件夹及其下的所有内容。
      </p>
      <Field label="Glob 模式">
        <Input
          id={`${id}-pattern`}
          mono
          value={pattern}
          placeholder="/app/**"
          onChange={(event) => setPattern(event.target.value)}
        />
      </Field>
      <Field label="测试字符串">
        <Input
          id={`${id}-test`}
          mono
          value={text}
          placeholder="/app/config"
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      {hasInput && (
        <p className={styles.globResult} data-match={isMatch || undefined} role="status">
          {isMatch ? "匹配模式" : "不匹配该模式"}
        </p>
      )}
    </div>
  );
};

const HintIcon = ({ content, label }: { content: string; label: string }) => (
  <Tooltip content={content}>
    <button type="button" className={styles.hint} aria-label={label}>
      <Icon name="info" size="var(--cipher-size-icon-small)" />
    </button>
  </Tooltip>
);

export const ConditionsFields = ({
  subject,
  actions,
  conditions,
  onChange,
  disabled,
  reason,
  errors,
  scopeLabel,
  references
}: {
  subject: string;
  actions: readonly string[];
  conditions: readonly Condition[];
  onChange: (conditions: Condition[]) => void;
  disabled: boolean;
  reason: string;
  errors?: RuleErrors["conditions"];
  scopeLabel: string;
  references: { environments?: readonly string[]; tags?: readonly string[] };
}) => {
  const options = CONDITION_OPTIONS[subject] ?? GENERAL;
  const allowed = allowedConditions(
    subject,
    actions,
    options.map((option) => option.value)
  );
  const used = conditions.map((condition) => condition.lhs);
  const available = options.filter(
    (option) => allowed.includes(option.value) && !used.includes(option.value)
  );
  const label = (action: string) => actionLabel("project", subject, action);
  const incompatible = conditions.flatMap((condition) => {
    const blocked = disallowingActions(subject, condition.lhs, actions);
    if (!blocked.length) return [];
    return [
      {
        key: condition.lhs,
        label: options.find((option) => option.value === condition.lhs)?.label ?? condition.lhs,
        actions: blocked.map(label).join(", ")
      }
    ];
  });

  if (disabled && !conditions.length) return null;

  const patch = (index: number, next: Partial<Condition>) =>
    onChange(conditions.map((item, i) => (i === index ? { ...item, ...next } : item)));

  let addReason: string | undefined;
  if (disabled) addReason = reason;
  else if (!available.length)
    addReason = allowed.length
      ? "All available conditions have been added"
      : "No conditions available for the selected actions";

  return (
    <div className={styles.conditions}>
      <div className={styles.conditionsHead}>
        <span className={styles.conditionsTitle}>
          条件
          <HintIcon
            label="关于条件"
            content="条件用于决定何时应用策略（若无条件则始终应用）。所有条件都必须满足，策略才会生效。"
          />
        </span>
        <span className={styles.policyActions}>
          <Button
            type="button"
            variant="outline"
            size="xs"
            icon="plus"
            disabledReason={addReason}
            onClick={() => {
              const lhs = available[0]?.value ?? options[0].value;
              onChange([...conditions, { lhs, operator: defaultOperator(lhs), rhs: "" }]);
            }}
          >
            添加条件
          </Button>
        </span>
      </div>
      {incompatible.length > 0 && (
        <Alert
          tone="bad"
          title={`${incompatible.length} 个条件${incompatible.length > 1 ? "s" : ""}与所选操作不兼容`}
        >
          <ul className={styles.plainList}>
            {incompatible.map((item) => (
              <li key={item.key}>
                <strong>{item.label} 不适用于以下操作：</strong> {item.actions}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {conditions.length > 0 && (
        <div className={styles.conditionRows}>
          {conditions.map((condition, index) => {
            const option = options.find((item) => item.value === condition.lhs);
            const error = errors?.[index];
            const isReference = condition.lhs === "environment" || condition.lhs === "secretTags";
            const isLiteral = ["$eq", "$ne", "$in", "$all"].includes(condition.operator);
            const known =
              condition.lhs === "environment" ? references.environments : references.tags;
            const values =
              condition.operator === "$in" || condition.operator === "$all"
                ? condition.rhs.split(",")
                : [condition.rhs];
            const unknown =
              isReference && isLiteral && known
                ? [...new Set(values)].filter((slug) => slug !== "" && !known.includes(slug))
                : [];
            return (
              <div key={condition.lhs} className={styles.condition}>
                <div className={styles.conditionRow}>
                  <div className={styles.conditionCell}>
                    {index > 0 && (
                      <Tooltip content="必须满足所有条件，此策略才会生效">
                        <Badge tone="outline">和</Badge>
                      </Tooltip>
                    )}
                    <div className={styles.grow}>
                      <Select
                        size="sm"
                        label={`${scopeLabel} 的条件 ${index + 1} 属性`}
                        value={condition.lhs}
                        disabled={disabled}
                        invalid={Boolean(error?.lhs)}
                        options={availableFirst(
                          options
                            .filter(
                              (item) => !used.includes(item.value) || item.value === condition.lhs
                            )
                            .map((item) => {
                              const blocked = disallowingActions(subject, item.value, actions);
                              return {
                                value: item.value,
                                label: item.label,
                                disabled: !allowed.includes(item.value),
                                description: blocked.length
                                  ? `不适用于：${blocked.map(label).join(", ")}`
                                  : undefined
                              };
                            })
                        )}
                        onChange={(lhs) => patch(index, { lhs, operator: defaultOperator(lhs) })}
                      />
                    </div>
                    {option?.description && (
                      <HintIcon label={`关于 ${option.label}`} content={option.description} />
                    )}
                  </div>
                  <div className={styles.operatorCell}>
                    <div className={styles.grow}>
                      <Select
                        size="sm"
                        label={`${scopeLabel} 的条件 ${index + 1} 运算符`}
                        value={condition.operator}
                        disabled={disabled}
                        options={operatorsFor(condition.lhs, subject)}
                        onChange={(operator) => patch(index, { operator: operator as Operator })}
                      />
                    </div>
                    {condition.operator === "$glob" ? (
                      <Popover>
                        <Tooltip content="Glob 模式参考">
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              icon="info"
                              iconOnly
                            >
                              Glob 模式参考
                            </Button>
                          </PopoverTrigger>
                        </Tooltip>
                        <PopoverContent align="end" className={styles.globPopover}>
                          <GlobInfo />
                        </PopoverContent>
                      </Popover>
                    ) : (
                      OPERATOR_HELP[condition.operator] && (
                        <HintIcon
                          label="关于此运算符"
                          content={OPERATOR_HELP[condition.operator]}
                        />
                      )
                    )}
                  </div>
                  <div className={styles.grow}>
                    <Input
                      aria-label={`${scopeLabel} 的条件 ${index + 1} 值`}
                      value={condition.rhs}
                      disabled={disabled}
                      invalid={Boolean(error?.rhs)}
                      onChange={(event) => patch(index, { rhs: event.target.value })}
                    />
                  </div>
                  {disabled ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      icon="trash"
                      iconOnly
                      disabledReason={reason ?? RESTRICTED}
                    >
                      移除条件
                    </Button>
                  ) : (
                    <Tooltip content="移除条件">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        icon="trash"
                        iconOnly
                        onClick={() => onChange(conditions.filter((_, i) => i !== index))}
                      >
                        移除条件
                      </Button>
                    </Tooltip>
                  )}
                </div>
                {(error?.lhs || error?.rhs) && (
                  <p className={styles.error} role="alert">
                    {error.lhs ?? error.rhs}
                  </p>
                )}
                {unknown.length > 0 && (
                  <p className={styles.warning} role="status">
                    <Icon name="alert" size="var(--cipher-size-icon-small)" />
                    {`${condition.lhs === "environment" ? "Environment" : "Tag"}${unknown.length > 1 ? "s" : ""} ${unknown
                      .map((slug) => JSON.stringify(slug))
                      .join(
                        ", "
                      )} ${unknown.length === 1 ? "doesn't" : "don't"} 存在于您的项目中。您仍可保存。`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

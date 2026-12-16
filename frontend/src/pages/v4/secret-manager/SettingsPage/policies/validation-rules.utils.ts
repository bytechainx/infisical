import { z } from "zod";

import {
  DynamicSecretRuleProvider,
  MAX_PREVENT_DUPLICATE_SECRET_VALUE_VERSIONS,
  SecretRotationRuleProvider,
  SecretValidationRuleType as RuleType,
  type TConstraints,
  type TValueConstraints
} from "@app/hooks/api/secretValidationRules/types";

export { DynamicSecretRuleProvider, RuleType, SecretRotationRuleProvider };

export enum ConstraintType {
  MinLength = "min-length",
  MaxLength = "max-length",
  RegexPattern = "regex-pattern",
  RequiredPrefix = "required-prefix",
  RequiredSuffix = "required-suffix",
  PreventValueReuse = "prevent-value-reuse"
}

export enum ConstraintTarget {
  SecretKey = "key",
  SecretValue = "value",
  GeneratedPassword = "password"
}

export const TARGET_LABELS: Record<ConstraintTarget, string> = {
  [ConstraintTarget.SecretKey]: "Secret key",
  [ConstraintTarget.SecretValue]: "Secret value",
  [ConstraintTarget.GeneratedPassword]: "Generated password"
};

export const CONSTRAINT_OPTIONS: {
  type: ConstraintType;
  label: string;
  description: string;
  cardDescription?: string;
  placeholder: string;
  valueLabel: string;
  allowedTargets?: ConstraintTarget[];
}[] = [
  {
    type: ConstraintType.MinLength,
    label: "最小长度",
    description: "最少字符数",
    placeholder: "8",
    valueLabel: "Characters"
  },
  {
    type: ConstraintType.MaxLength,
    label: "最大长度",
    description: "最大字符数",
    placeholder: "256",
    valueLabel: "Characters"
  },
  {
    type: ConstraintType.RegexPattern,
    label: "正则表达式模式",
    description: "必须匹配正则表达式",
    placeholder: "^[A-Z_]+$",
    valueLabel: "Pattern"
  },
  {
    type: ConstraintType.RequiredPrefix,
    label: "必需前缀",
    description: "必须以指定文本开头",
    placeholder: "PREFIX-",
    valueLabel: "Text"
  },
  {
    type: ConstraintType.RequiredSuffix,
    label: "必需后缀",
    description: "必须以指定文本结尾",
    placeholder: "-SUFFIX",
    valueLabel: "Text"
  },
  {
    type: ConstraintType.PreventValueReuse,
    label: "禁止复用值",
    description: "拒绝已使用的值",
    cardDescription: "Rejects an update when the new value matches a value already in use.",
    placeholder: "10",
    valueLabel: "Versions to check",
    allowedTargets: [ConstraintTarget.SecretValue]
  }
];

export const RULE_TYPE_LABELS: Record<RuleType, string> = {
  [RuleType.StaticSecrets]: "Static secrets",
  [RuleType.DynamicSecrets]: "Dynamic secrets",
  [RuleType.SecretRotations]: "Secret rotations"
};

export const DYNAMIC_SECRET_PROVIDER_OPTIONS = [
  { value: DynamicSecretRuleProvider.SqlDatabase, label: "SQL 数据库" },
  { value: DynamicSecretRuleProvider.Milvus, label: "Milvus" }
];

export const SECRET_ROTATION_PROVIDER_OPTIONS = [
  { value: SecretRotationRuleProvider.PostgresCredentials, label: "PostgreSQL 凭据" },
  { value: SecretRotationRuleProvider.MySqlCredentials, label: "MySQL 凭据" },
  { value: SecretRotationRuleProvider.MsSqlCredentials, label: "MsSQL 凭据" },
  { value: SecretRotationRuleProvider.OracleDBCredentials, label: "OracleDB 凭据" },
  { value: SecretRotationRuleProvider.UnixLinuxLocalAccount, label: "Unix/Linux 本地账户" },
  { value: SecretRotationRuleProvider.LdapPassword, label: "LDAP 密码" }
];

// Reuse prevention is static-secret-only: each dynamic lease is independent, and rotations get
// uniqueness from password generation rather than failing at issue time on a collision.
export const GENERATED_RULE_DISALLOWED_CONSTRAINTS: ConstraintType[] = [
  ConstraintType.PreventValueReuse
];

export const MAX_PREVENT_VALUE_REUSE_VERSIONS = MAX_PREVENT_DUPLICATE_SECRET_VALUE_VERSIONS;
export const DEFAULT_PREVENT_VALUE_REUSE_VERSIONS = 10;
export const ORACLE_12C_MAX_PASSWORD_LENGTH = 30;

export const constraintSchema = z
  .object({
    type: z.nativeEnum(ConstraintType),
    appliesTo: z.nativeEnum(ConstraintTarget),
    value: z.string(),
    checkPreviousVersions: z.boolean().optional(),
    checkOtherSecretsInScope: z.boolean().optional()
  })
  .refine((c) => c.type === ConstraintType.PreventValueReuse || c.value.length > 0, {
    message: "值为必填项",
    path: ["value"]
  })
  .superRefine((c, ctx) => {
    if (c.type === ConstraintType.PreventValueReuse) {
      if (!c.checkPreviousVersions && !c.checkOtherSecretsInScope) {
        ctx.addIssue({
          path: ["checkPreviousVersions"],
          code: z.ZodIssueCode.custom,
          message: "Turn on at least one check"
        });
        return;
      }
      if (!c.checkPreviousVersions) return;
      const num = Number(c.value);
      if (!c.value.length || !Number.isInteger(num)) {
        ctx.addIssue({
          path: ["value"],
          code: z.ZodIssueCode.custom,
          message: "Number of previous versions is required"
        });
      } else if (num < 1 || num > MAX_PREVENT_VALUE_REUSE_VERSIONS) {
        ctx.addIssue({
          path: ["value"],
          code: z.ZodIssueCode.custom,
          message: `Must be a number between 1 and ${MAX_PREVENT_VALUE_REUSE_VERSIONS}`
        });
      }
    } else if (c.type === ConstraintType.MinLength && Number(c.value) <= 0) {
      ctx.addIssue({
        path: ["value"],
        code: z.ZodIssueCode.custom,
        message: "Minimum length must be at least 1"
      });
    } else if (c.type === ConstraintType.MaxLength && Number(c.value) <= 0) {
      ctx.addIssue({
        path: ["value"],
        code: z.ZodIssueCode.custom,
        message: "Maximum length must be at least 1"
      });
    }
  });

const constraintsSchema = z
  .array(constraintSchema)
  .min(1, "至少需要一个约束条件")
  .refine(
    (constraints) => {
      const pairs = constraints.map((c) => `${c.type}:${c.appliesTo}`);
      return new Set(pairs).size === pairs.length;
    },
    { message: "同一目标存在重复约束" }
  );

export const ruleFormSchema = z.object({
  name: z.string().min(1, "名称为必填项").max(100),
  description: z.string().max(500).optional(),
  environment: z.string().nullable().default(null),
  folderPath: z.string().min(1, "文件夹路径为必填项").default("/**"),
  enforcement: z.discriminatedUnion("type", [
    z.object({ type: z.literal(RuleType.StaticSecrets), constraints: constraintsSchema }),
    z.object({
      type: z.literal(RuleType.DynamicSecrets),
      providers: z
        .array(z.nativeEnum(DynamicSecretRuleProvider))
        .min(1, "请至少选择一个提供商"),
      constraints: constraintsSchema
    }),
    z.object({
      type: z.literal(RuleType.SecretRotations),
      providers: z
        .array(z.nativeEnum(SecretRotationRuleProvider))
        .min(1, "请至少选择一个提供商"),
      constraints: constraintsSchema
    })
  ])
});

export type TRuleForm = z.infer<typeof ruleFormSchema>;
export type TConstraint = z.infer<typeof constraintSchema>;

const CONSTRAINT_FIELDS: Record<string, keyof TConstraints> = {
  [ConstraintType.MinLength]: "minLength",
  [ConstraintType.MaxLength]: "maxLength",
  [ConstraintType.RegexPattern]: "regexPattern",
  [ConstraintType.RequiredPrefix]: "requiredPrefix",
  [ConstraintType.RequiredSuffix]: "requiredSuffix"
};

const CONSTRAINT_TYPES = Object.fromEntries(
  Object.entries(CONSTRAINT_FIELDS).map(([type, field]) => [field, type as ConstraintType])
) as Record<string, ConstraintType>;

const NUMERIC_CONSTRAINTS: ConstraintType[] = [ConstraintType.MinLength, ConstraintType.MaxLength];

export const groupConstraintsByTarget = (constraints: TConstraint[]) => {
  const grouped: Partial<Record<ConstraintTarget, TValueConstraints>> = {};
  constraints.forEach(
    ({ type, appliesTo, value, checkPreviousVersions, checkOtherSecretsInScope }) => {
      const current = grouped[appliesTo] ?? {};
      if (type === ConstraintType.PreventValueReuse) {
        grouped[appliesTo] = {
          ...current,
          ...(checkPreviousVersions && { uniqueAcrossLastVersions: Number(value) }),
          ...(checkOtherSecretsInScope && { uniqueWithinScope: true })
        };
      } else {
        grouped[appliesTo] = {
          ...current,
          [CONSTRAINT_FIELDS[type]]: NUMERIC_CONSTRAINTS.includes(type) ? Number(value) : value
        };
      }
    }
  );
  return grouped;
};

export const flattenConstraints = (
  constraints: TValueConstraints | null | undefined,
  appliesTo: ConstraintTarget
): TConstraint[] => {
  const { uniqueAcrossLastVersions, uniqueWithinScope, ...fields } = constraints ?? {};
  const flattened: TConstraint[] = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([field, value]) => ({ type: CONSTRAINT_TYPES[field], appliesTo, value: String(value) }));
  // uniqueWithinScope is absent on rules saved before the two reuse checks were merged.
  if (uniqueAcrossLastVersions !== undefined || uniqueWithinScope) {
    flattened.push({
      type: ConstraintType.PreventValueReuse,
      appliesTo,
      value: String(uniqueAcrossLastVersions ?? DEFAULT_PREVENT_VALUE_REUSE_VERSIONS),
      checkPreviousVersions: uniqueAcrossLastVersions !== undefined,
      checkOtherSecretsInScope: Boolean(uniqueWithinScope)
    });
  }
  return flattened;
};

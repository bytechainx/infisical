import { z } from "zod";

import { isValidEmail } from "@app/helpers/email";
import { isIPv4, isIPv6 } from "@app/helpers/ip";
import {
  SMB_DOMAIN_REGEX,
  SMB_HOSTNAME_REGEX,
  SMB_USERNAME_REGEX,
  SMB_VALIDATION_LIMITS,
  validateSmbPassword
} from "@app/helpers/smb";
import { DistinguishedNameRegex, UserPrincipalNameRegex } from "@app/helpers/string";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ChefConnectionMethod } from "@app/hooks/api/appConnections/types/chef-connection";
import { ClickHouseConnectionMethod } from "@app/hooks/api/appConnections/types/clickhouse-connection";
import {
  DatabricksConnectionMethod,
  DatabricksConnectionScope
} from "@app/hooks/api/appConnections/types/databricks-connection";
import { HCVaultConnectionMethod } from "@app/hooks/api/appConnections/types/hc-vault-connection";
import { JiraConnectionMethod } from "@app/hooks/api/appConnections/types/jira-connection";
import { KeeperConnectionMethod } from "@app/hooks/api/appConnections/types/keeper-connection";
import {
  LdapConnectionMethod,
  LdapConnectionProvider
} from "@app/hooks/api/appConnections/types/ldap-connection";
import { MongoDBConnectionMethod } from "@app/hooks/api/appConnections/types/mongodb-connection";
import { MsSqlConnectionMethod } from "@app/hooks/api/appConnections/types/mssql-connection";
import { MySqlConnectionMethod } from "@app/hooks/api/appConnections/types/mysql-connection";
import { OracleDBConnectionMethod } from "@app/hooks/api/appConnections/types/oracledb-connection";
import { PowerDnsConnectionMethod } from "@app/hooks/api/appConnections/types/powerdns-connection";
import { RedisConnectionMethod } from "@app/hooks/api/appConnections/types/redis-connection";
import {
  Rfc2136ConnectionMethod,
  TsigAlgorithm
} from "@app/hooks/api/appConnections/types/rfc2136-connection";
import { ServiceNowConnectionMethod } from "@app/hooks/api/appConnections/types/servicenow-connection";
import { SmbConnectionMethod } from "@app/hooks/api/appConnections/types/smb-connection";
import { SnowflakeConnectionMethod } from "@app/hooks/api/appConnections/types/snowflake-connection";
import { SshConnectionMethod } from "@app/hooks/api/appConnections/types/ssh-connection";
import { WinRMConnectionMethod } from "@app/hooks/api/appConnections/types/winrm-connection";

import {
  BaseSqlUsernameAndPasswordConnectionSchema,
  genericAppConnectionFieldsSchema
} from "./base";

const msSqlRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.MsSql),
  isPlatformManagedCredentials: z.boolean().optional()
});

export const msSqlConnectionFormSchema = z.discriminatedUnion("method", [
  msSqlRootSchema.extend({
    method: z.literal(MsSqlConnectionMethod.UsernameAndPassword),
    credentials: BaseSqlUsernameAndPasswordConnectionSchema
  })
]);

const mySqlRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.MySql),
  isPlatformManagedCredentials: z.boolean().optional()
});

export const mySqlConnectionFormSchema = z.discriminatedUnion("method", [
  mySqlRootSchema.extend({
    method: z.literal(MySqlConnectionMethod.UsernameAndPassword),
    credentials: BaseSqlUsernameAndPasswordConnectionSchema
  })
]);

const oracleDBRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.OracleDB),
  isPlatformManagedCredentials: z.boolean().optional()
});

export const oracleDBConnectionFormSchema = z.discriminatedUnion("method", [
  oracleDBRootSchema.extend({
    method: z.literal(OracleDBConnectionMethod.UsernameAndPassword),
    credentials: BaseSqlUsernameAndPasswordConnectionSchema
  })
]);

const clickHouseRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.ClickHouse)
});

export const clickHouseConnectionFormSchema = z.discriminatedUnion("method", [
  clickHouseRootSchema.extend({
    method: z.literal(ClickHouseConnectionMethod.UsernameAndPassword),
    credentials: BaseSqlUsernameAndPasswordConnectionSchema
  })
]);

const redisRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Redis)
});

export const redisConnectionFormSchema = z.discriminatedUnion("method", [
  redisRootSchema.extend({
    method: z.literal(RedisConnectionMethod.UsernameAndPassword),
    credentials: z.object({
      host: z.string().trim().min(1, "主机为必填项"),
      port: z.coerce.number().default(6379),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().optional(),
      sslEnabled: z.boolean().default(false),
      sslRejectUnauthorized: z.boolean().default(true),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const mongoDBRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.MongoDB)
});

export const mongoDBConnectionFormSchema = z.discriminatedUnion("method", [
  mongoDBRootSchema.extend({
    method: z.literal(MongoDBConnectionMethod.UsernameAndPassword),
    credentials: z.object({
      host: z.string().trim().min(1, "主机为必填项"),
      port: z.coerce.number().default(27017),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项"),
      database: z.string().trim().min(1, "数据库为必填项"),
      tlsEnabled: z.boolean().default(false),
      tlsRejectUnauthorized: z.boolean().default(true),
      tlsCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const snowflakeRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Snowflake)
});

export const snowflakeConnectionFormSchema = z.discriminatedUnion("method", [
  snowflakeRootSchema.extend({
    method: z.literal(SnowflakeConnectionMethod.UsernameAndToken),
    credentials: z.object({
      account: z.string().trim().min(1, "账户为必填项"),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "需要编程访问令牌")
    })
  })
]);

const ldapRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.LDAP)
});

export const ldapConnectionFormSchema = z.discriminatedUnion("method", [
  ldapRootSchema.extend({
    method: z.literal(LdapConnectionMethod.SimpleBind),
    credentials: z.object({
      provider: z.nativeEnum(LdapConnectionProvider),
      url: z
        .string()
        .regex(/^ldaps?:\/\//, "必须以 \"ldaps://\" 或 \"ldap://\" 开头")
        .url()
        .trim()
        .min(1, "LDAP URL 为必填项"),
      dn: z
        .string()
        .trim()
        .min(1, "DN/UPN 为必填项")
        .refine(
          (value) => DistinguishedNameRegex.test(value) || UserPrincipalNameRegex.test(value),
          {
            message: "DN/UPN 格式无效"
          }
        ),
      password: z.string().trim().min(1, "密码为必填项"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const sshConfigurationSchema = z.object({
  blockedUsers: z.string().trim().optional()
});

const sshRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.SSH),
  configuration: sshConfigurationSchema.optional()
});

export const sshConnectionFormSchema = z.discriminatedUnion("method", [
  sshRootSchema.extend({
    method: z.literal(SshConnectionMethod.Password),
    credentials: z.object({
      host: z.string().trim().min(1, "主机为必填项"),
      port: z.coerce.number().int().min(1).max(65535, "端口必须在 1 到 65535 之间"),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项")
    })
  }),
  sshRootSchema.extend({
    method: z.literal(SshConnectionMethod.SshKey),
    credentials: z.object({
      host: z.string().trim().min(1, "主机为必填项"),
      port: z.coerce.number().int().min(1).max(65535, "端口必须在 1 到 65535 之间"),
      username: z.string().trim().min(1, "用户名为必填项"),
      privateKey: z.string().trim().min(1, "需要私钥"),
      passphrase: z.string().trim().optional()
    })
  })
]);

export const smbConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.SMB),
  method: z.literal(SmbConnectionMethod.Credentials),
  credentials: z.object({
    host: z
      .string()
      .trim()
      .min(1, "主机为必填项")
      .max(SMB_VALIDATION_LIMITS.MAX_HOST_LENGTH, "主机名过长")
      .refine((val) => SMB_HOSTNAME_REGEX.test(val), {
        message: "主机只能包含字母、数字、点号和连字符"
      })
      .refine((val) => !val.startsWith("-") && !val.startsWith("."), {
        message: "主机不能以连字符或点号开头"
      }),
    port: z.coerce.number().int().min(1).max(65535, "端口必须在 1 到 65535 之间"),
    domain: z
      .string()
      .trim()
      .max(SMB_VALIDATION_LIMITS.MAX_DOMAIN_LENGTH, "域名过长")
      .refine((val) => val === "" || SMB_DOMAIN_REGEX.test(val), {
        message: "域名只能包含字母、数字、点、连字符和下划线"
      })
      .refine((val) => val === "" || (!val.startsWith("-") && !val.startsWith(".")), {
        message: "域名不能以连字符或点开头"
      })
      .optional(),
    username: z
      .string()
      .trim()
      .min(1, "用户名为必填项")
      .max(SMB_VALIDATION_LIMITS.MAX_ADMIN_USERNAME_LENGTH, "用户名过长")
      .refine((val) => SMB_USERNAME_REGEX.test(val), {
        message:
          "用户名只能包含字母、数字、下划线、连字符和英文句点"
      })
      .refine((val) => !val.startsWith("-") && !val.startsWith(".") && !val.endsWith("."), {
        message: "用户名不能以连字符或英文句点开头，也不能以英文句点结尾"
      }),
    password: z
      .string()
      .min(1, "密码为必填项")
      .refine((val) => validateSmbPassword(val), {
        message: "密码不能包含：分号、空格、引号或竖线"
      })
  })
});

const winRMRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.WinRM)
});

/** Without the gateway rule, which v4 enforces through its gateway field outside the form. */
export const winRMConnectionBaseFormSchema = z.discriminatedUnion("method", [
  winRMRootSchema.extend({
    method: z.literal(WinRMConnectionMethod.UsernamePassword),
    credentials: z.object({
      host: z.string().trim().min(1, "主机为必填项"),
      port: z.coerce.number().int().min(1).max(65535),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().min(1, "密码为必填项"),
      sslEnabled: z.boolean(),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z.string().optional()
    })
  })
]);

export const winRMConnectionFormSchema = winRMConnectionBaseFormSchema.superRefine((data, ctx) => {
  if (!data.gatewayId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Gateway required",
      path: ["gatewayId"]
    });
  }
});

const hcVaultRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.HCVault)
});

const hcVaultInstanceUrlSchema = z
  .string()
  .trim()
  .min(1, "实例地址为必填项")
  .url("无效的实例 URL");

const hcVaultNamespaceSchema = z.string().trim().optional();

export const hcVaultConnectionFormSchema = z.discriminatedUnion("method", [
  hcVaultRootSchema.extend({
    method: z.literal(HCVaultConnectionMethod.AccessToken),
    credentials: z.object({
      instanceUrl: hcVaultInstanceUrlSchema,
      namespace: hcVaultNamespaceSchema,
      accessToken: z.string().trim().min(1, "必须填写访问令牌")
    })
  }),
  hcVaultRootSchema.extend({
    method: z.literal(HCVaultConnectionMethod.AppRole),
    credentials: z.object({
      instanceUrl: hcVaultInstanceUrlSchema,
      namespace: hcVaultNamespaceSchema,
      roleId: z.string().trim().min(1, "角色 ID 为必填项"),
      secretId: z.string().trim().min(1, "密钥 ID 为必填项")
    })
  })
]);

const chefRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Chef)
});

export const chefConnectionFormSchema = z.discriminatedUnion("method", [
  chefRootSchema.extend({
    method: z.literal(ChefConnectionMethod.UserKey),
    credentials: z.object({
      serverUrl: z.string().trim().url("需要有效的 Chef Server URL").optional(),
      orgName: z.string().trim().min(1, "组织名称为必填项"),
      userName: z.string().trim().min(1, "用户名为必填项"),
      privateKey: z.string().trim().min(1, "需要私钥"),
      dataBagSecret: z
        .string()
        .trim()
        .optional()
        .transform((value) => value || undefined)
    })
  })
]);

const powerDnsRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.PowerDns)
});

const RFC2136_BASE64_REGEX =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
const RFC2136_HOSTNAME_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const RFC2136_KEY_NAME_REGEX = /^(?:[A-Za-z0-9_-]{1,63}\.)*[A-Za-z0-9_-]{1,63}\.?$/;

export const rfc2136ConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.Rfc2136),
    method: z.literal(Rfc2136ConnectionMethod.TsigKey),
    credentials: z.object({
      host: z
        .string()
        .trim()
        .min(1, "主机为必填项")
        .max(253, "主机不能超过 253 个字符")
        .refine(
          (value) =>
            RFC2136_HOSTNAME_REGEX.test(value) ||
            isIPv4(value) ||
            (isIPv6(value) && !value.includes("%")),
          { message: "输入主机名或 IP 地址，不含协议头和端口" }
        ),
      port: z.coerce
        .number()
        .int()
        .min(1, "端口必须在 1 到 65535 之间")
        .max(65535, "端口必须在 1 到 65535 之间"),
      tsigKeyName: z
        .string()
        .trim()
        .min(1, "必须填写密钥名称")
        .max(253, "密钥名称不能超过 253 个字符")
        .refine((value) => RFC2136_KEY_NAME_REGEX.test(value), {
          message: "密钥名称必须是有效的 DNS 名称（例如 infisical-acme）"
        }),
      tsigAlgorithm: z.nativeEnum(TsigAlgorithm),
      tsigSecret: z
        .string()
        .trim()
        .min(1, "需要密钥")
        .max(1024, "密钥长度不能超过 1024 个字符")
        .refine((value) => RFC2136_BASE64_REGEX.test(value), {
          message: "密钥必须为 base64 编码。仅复制密钥文件中引号之间的值。"
        })
    })
  })
]);

export const powerDnsConnectionFormSchema = z.discriminatedUnion("method", [
  powerDnsRootSchema.extend({
    method: z.literal(PowerDnsConnectionMethod.ApiKey),
    credentials: z.object({
      apiUrl: z
        .string()
        .trim()
        .url("API URL 必须是有效的 URL")
        .max(512, "API URL 长度不能超过 512 个字符")
        .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
          message: "API URL 必须使用 http 或 https"
        })
        .refine((value) => !new URL(value).search && !new URL(value).hash, {
          message: "API URL 不能包含查询字符串或片段标识符"
        })
        .refine((value) => !/\/api(\/v\d+)?\/*$/.test(new URL(value).pathname), {
          message: "仅输入 Web 服务器地址，不包含 /api/v1 路径"
        }),
      apiKey: z
        .string()
        .trim()
        .min(1, "API 密钥为必填项")
        .max(512, "API 密钥不能超过 512 个字符"),
      serverId: z
        .string()
        .trim()
        .max(64, "服务器 ID 不能超过 64 个字符")
        .refine((value) => !value || /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(value), {
          message: "服务器 ID 只能包含字母、数字、点、连字符和下划线"
        })
        .refine((value) => !value.includes(".."), { message: "服务器 ID 不能包含 '..'" })
        .transform((value) => value || undefined)
        .optional(),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .max(8192, "SSL 证书不能超过 8192 个字符")
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const databricksRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Databricks)
});

export const databricksConnectionFormSchema = z.discriminatedUnion("method", [
  databricksRootSchema.extend({
    method: z.literal(DatabricksConnectionMethod.ServicePrincipal),
    credentials: z.object({
      workspaceUrl: z.string().url().trim().min(1, "必须填写工作空间 URL"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      scopes: z.nativeEnum(DatabricksConnectionScope).array().optional()
    })
  })
]);

const isValidJiraInstanceUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
};

const jiraInstanceUrlSchema = z
  .string()
  .trim()
  .min(1, "实例地址为必填项")
  .max(512, "实例 URL 不能超过 512 个字符")
  .refine(
    isValidJiraInstanceUrl,
    "实例 URL 必须是 http 或 https URL，且不能包含凭据、查询参数或片段"
  );

const jiraRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Jira)
});

export const jiraConnectionFormSchema = z.discriminatedUnion("method", [
  jiraRootSchema.extend({
    method: z.literal(JiraConnectionMethod.ApiToken),
    credentials: z.object({
      instanceUrl: jiraInstanceUrlSchema,
      email: z
        .string()
        .trim()
        .min(1, "邮箱为必填项")
        .max(320, "邮箱地址不能超过 320 个字符")
        .refine(isValidEmail, "邮箱必须是有效的电子邮箱地址"),
      apiToken: z
        .string()
        .trim()
        .min(1, "API 令牌为必填项")
        .max(1024, "API 令牌长度不能超过 1024 个字符")
    })
  }),
  jiraRootSchema.extend({
    method: z.literal(JiraConnectionMethod.PersonalAccessToken),
    credentials: z.object({
      instanceUrl: jiraInstanceUrlSchema,
      personalAccessToken: z
        .string()
        .trim()
        .min(1, "个人访问令牌为必填项")
        .max(1024, "个人访问令牌不能超过 1024 个字符"),
      sslRejectUnauthorized: z.boolean().default(true),
      sslCertificate: z
        .string()
        .trim()
        .max(16384, "SSL 证书不能超过 16384 个字符")
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const serviceNowRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.ServiceNow)
});

export const serviceNowConnectionFormSchema = z.discriminatedUnion("method", [
  serviceNowRootSchema.extend({
    method: z.literal(ServiceNowConnectionMethod.BasicAuth),
    credentials: z.object({
      instanceUrl: z
        .string()
        .trim()
        .url("无效的实例 URL")
        .max(512, "实例 URL 不能超过 512 个字符")
        .refine((value) => value.startsWith("https://"), "实例 URL 必须使用 HTTPS")
        .refine((value) => {
          let url: URL;
          try {
            url = new URL(value);
          } catch {
            // zod runs refinements even after `.url()` fails, and `.url()` has already reported this value
            return true;
          }
          return (url.pathname === "" || url.pathname === "/") && !url.search && !url.hash;
        }, "输入您实例的基础 URL，不包含路径"),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .trim()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符")
    })
  })
]);

const keeperRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Keeper)
});

export const keeperConnectionFormSchema = z.discriminatedUnion("method", [
  keeperRootSchema.extend({
    method: z.literal(KeeperConnectionMethod.ApiKey),
    credentials: z.object({
      instanceUrl: z
        .string()
        .trim()
        .url("无效的实例 URL")
        .min(1, "实例地址为必填项")
        .max(255),
      apiKey: z.string().trim().min(1, "API 密钥为必填项").max(500)
    })
  })
]);

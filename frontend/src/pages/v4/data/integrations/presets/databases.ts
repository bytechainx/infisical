import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ChefConnectionMethod } from "@app/hooks/api/appConnections/types/chef-connection";
import { ClickHouseConnectionMethod } from "@app/hooks/api/appConnections/types/clickhouse-connection";
import { DatabricksConnectionMethod } from "@app/hooks/api/appConnections/types/databricks-connection";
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
  chefConnectionFormSchema,
  clickHouseConnectionFormSchema,
  databricksConnectionFormSchema,
  hcVaultConnectionFormSchema,
  jiraConnectionFormSchema,
  keeperConnectionFormSchema,
  ldapConnectionFormSchema,
  mongoDBConnectionFormSchema,
  msSqlConnectionFormSchema,
  mySqlConnectionFormSchema,
  oracleDBConnectionFormSchema,
  powerDnsConnectionFormSchema,
  rfc2136ConnectionFormSchema,
  redisConnectionFormSchema,
  serviceNowConnectionFormSchema,
  smbConnectionFormSchema,
  snowflakeConnectionFormSchema,
  sshConnectionFormSchema,
  winRMConnectionBaseFormSchema
} from "@app/lib/schemas/app-connections";
import type {
  AppConnectionFieldPreset,
  AppConnectionPreset
} from "@app/pages/v4/components/app-connection-form";

import { methodLabel, ROTATION_VALUES, rotationFields, withRotation } from "./shared";

const gatewayValues = { gatewayId: null, gatewayPoolId: null };

const sqlCredentials = (port: number, database: string) => ({
  host: "",
  port,
  database,
  username: "",
  password: "",
  sslEnabled: true,
  sslRejectUnauthorized: true,
  sslCertificate: ""
});

type Visible = NonNullable<AppConnectionFieldPreset["visible"]>;

const sslEnabled: Visible = (values) => Boolean(values.credentials?.sslEnabled);

const sslFields = (visible?: Visible): readonly AppConnectionFieldPreset[] => [
  {
    name: "credentials.sslRejectUnauthorized",
    label: "拒绝未授权证书",
    kind: "switch",
    visible
  },
  {
    name: "credentials.sslCertificate",
    label: "CA 证书",
    kind: "textarea",
    optional: true,
    placeholder: "-----BEGIN CERTIFICATE-----",
    visible
  }
];

const sqlFields = (databaseDescription?: string): readonly AppConnectionFieldPreset[] => [
  { name: "credentials.host", label: "主机", mono: true, placeholder: "db.example.com" },
  { name: "credentials.port", label: "端口", kind: "number" },
  {
    name: "credentials.database",
    label: "数据库",
    mono: true,
    description: databaseDescription
  },
  { name: "credentials.username", label: "用户名", mono: true },
  { name: "credentials.password", label: "密码", kind: "secret" },
  { name: "credentials.sslEnabled", label: "使用 SSL", kind: "switch" },
  ...sslFields(sslEnabled)
];

export const platformManagedField: AppConnectionFieldPreset = {
  name: "isPlatformManagedCredentials",
  label: "由 Infisical 管理凭据",
  kind: "switch",
  description: "Infisical 会在您保存时轮换密码，之后您将无法再查看该密码。"
};

const isLdaps: Visible = (values) =>
  typeof values.credentials?.url === "string" && values.credentials.url.startsWith("ldaps://");

const sshHostFields: readonly AppConnectionFieldPreset[] = [
  { name: "credentials.host", label: "主机", mono: true, placeholder: "server.example.com" },
  { name: "credentials.port", label: "端口", kind: "number" },
  { name: "credentials.username", label: "用户名", mono: true }
];

const sshBlockedUsersField: AppConnectionFieldPreset = {
  name: "configuration.blockedUsers",
  label: "已阻止的用户",
  mono: true,
  optional: true,
  placeholder: "root,admin,ubuntu",
  description: "密钥轮换等操作绝不会使用的用户名（以英文逗号分隔）。"
};

const hcVaultInstanceFields: readonly AppConnectionFieldPreset[] = [
  {
    name: "credentials.instanceUrl",
    label: "实例地址",
    mono: true,
    placeholder: "https://vault.example.com"
  },
  {
    name: "credentials.namespace",
    label: "命名空间",
    mono: true,
    optional: true,
    placeholder: "admin",
    description: "如果您的集群没有命名空间，请留空。"
  }
];

export const DATABASE_PRESETS: Partial<Record<AppConnection, AppConnectionPreset>> = {
  [AppConnection.MsSql]: {
    app: AppConnection.MsSql,
    name: APP_CONNECTION_MAP[AppConnection.MsSql].name,
    schema: msSqlConnectionFormSchema,
    values: { ...gatewayValues, isPlatformManagedCredentials: false },
    methods: [
      {
        value: MsSqlConnectionMethod.UsernameAndPassword,
        label: methodLabel(MsSqlConnectionMethod.UsernameAndPassword),
        credentials: sqlCredentials(1433, "default"),
        fields: [...sqlFields(), platformManagedField]
      }
    ]
  },
  [AppConnection.MySql]: {
    app: AppConnection.MySql,
    name: APP_CONNECTION_MAP[AppConnection.MySql].name,
    schema: mySqlConnectionFormSchema,
    values: { ...gatewayValues, isPlatformManagedCredentials: false },
    methods: [
      {
        value: MySqlConnectionMethod.UsernameAndPassword,
        label: methodLabel(MySqlConnectionMethod.UsernameAndPassword),
        credentials: sqlCredentials(3306, "default"),
        fields: [...sqlFields(), platformManagedField]
      }
    ]
  },
  [AppConnection.OracleDB]: {
    app: AppConnection.OracleDB,
    name: APP_CONNECTION_MAP[AppConnection.OracleDB].name,
    schema: oracleDBConnectionFormSchema,
    values: { ...gatewayValues, isPlatformManagedCredentials: false },
    methods: [
      {
        value: OracleDBConnectionMethod.UsernameAndPassword,
        label: methodLabel(OracleDBConnectionMethod.UsernameAndPassword),
        credentials: sqlCredentials(1521, "ORCL"),
        fields: [...sqlFields("The service name, usually ORCL or FREEPDB1."), platformManagedField]
      }
    ]
  },
  [AppConnection.ClickHouse]: {
    app: AppConnection.ClickHouse,
    name: APP_CONNECTION_MAP[AppConnection.ClickHouse].name,
    schema: clickHouseConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: ClickHouseConnectionMethod.UsernameAndPassword,
        label: methodLabel(ClickHouseConnectionMethod.UsernameAndPassword),
        credentials: sqlCredentials(8443, "default"),
        fields: sqlFields()
      }
    ]
  },
  [AppConnection.Redis]: {
    app: AppConnection.Redis,
    name: APP_CONNECTION_MAP[AppConnection.Redis].name,
    schema: redisConnectionFormSchema,
    methods: [
      {
        value: RedisConnectionMethod.UsernameAndPassword,
        label: methodLabel(RedisConnectionMethod.UsernameAndPassword),
        credentials: {
          host: "",
          port: 6379,
          username: "",
          password: "",
          sslEnabled: false,
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        toPayload: ({ password, ...credentials }) =>
          password ? { ...credentials, password } : credentials,
        fields: [
          { name: "credentials.host", label: "主机", mono: true, placeholder: "redis.example.com" },
          { name: "credentials.port", label: "端口", kind: "number" },
          { name: "credentials.username", label: "用户名", mono: true },
          { name: "credentials.password", label: "密码", kind: "secret", optional: true },
          { name: "credentials.sslEnabled", label: "使用 SSL", kind: "switch" },
          ...sslFields(sslEnabled)
        ]
      }
    ]
  },
  [AppConnection.MongoDB]: {
    app: AppConnection.MongoDB,
    name: APP_CONNECTION_MAP[AppConnection.MongoDB].name,
    schema: mongoDBConnectionFormSchema,
    methods: [
      {
        value: MongoDBConnectionMethod.UsernameAndPassword,
        label: methodLabel(MongoDBConnectionMethod.UsernameAndPassword),
        credentials: {
          host: "",
          port: 27017,
          username: "",
          password: "",
          database: "",
          tlsEnabled: false,
          tlsRejectUnauthorized: true,
          tlsCertificate: ""
        },
        fields: [
          { name: "credentials.host", label: "主机", mono: true, placeholder: "mongo.example.com" },
          { name: "credentials.port", label: "端口", kind: "number" },
          { name: "credentials.database", label: "数据库", mono: true },
          { name: "credentials.username", label: "用户名", mono: true },
          { name: "credentials.password", label: "密码", kind: "secret" },
          { name: "credentials.tlsEnabled", label: "使用 TLS", kind: "switch" },
          {
            name: "credentials.tlsRejectUnauthorized",
            label: "拒绝未授权证书",
            kind: "switch",
            visible: (values) => Boolean(values.credentials?.tlsEnabled)
          },
          {
            name: "credentials.tlsCertificate",
            label: "CA 证书",
            kind: "textarea",
            optional: true,
            placeholder: "-----BEGIN CERTIFICATE-----",
            visible: (values) => Boolean(values.credentials?.tlsEnabled)
          }
        ]
      }
    ]
  },
  [AppConnection.Snowflake]: {
    app: AppConnection.Snowflake,
    name: APP_CONNECTION_MAP[AppConnection.Snowflake].name,
    schema: snowflakeConnectionFormSchema,
    methods: [
      {
        value: SnowflakeConnectionMethod.UsernameAndToken,
        label: methodLabel(SnowflakeConnectionMethod.UsernameAndToken),
        credentials: { account: "", username: "", password: "" },
        fields: [
          {
            name: "credentials.account",
            label: "账户标识符",
            mono: true,
            placeholder: "myorg-myaccount"
          },
          { name: "credentials.username", label: "用户名", mono: true },
          { name: "credentials.password", label: "编程访问令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.LDAP]: {
    app: AppConnection.LDAP,
    name: APP_CONNECTION_MAP[AppConnection.LDAP].name,
    schema: withRotation(ldapConnectionFormSchema),
    values: { ...gatewayValues, ...ROTATION_VALUES },
    methods: [
      {
        value: LdapConnectionMethod.SimpleBind,
        label: methodLabel(LdapConnectionMethod.SimpleBind),
        credentials: {
          provider: LdapConnectionProvider.ActiveDirectory,
          url: "",
          dn: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.provider",
            label: "提供商",
            kind: "select",
            options: [{ value: LdapConnectionProvider.ActiveDirectory, label: "Active Directory" }],
            createOnly: true
          },
          {
            name: "credentials.url",
            label: "LDAP URL",
            mono: true,
            placeholder: "ldap://domain-or-ip:389",
            description: "使用 ldaps:// 通过 SSL 连接。"
          },
          {
            name: "credentials.dn",
            label: "绑定 DN 或 UPN",
            mono: true,
            placeholder: "CN=John,OU=Users,DC=example,DC=com"
          },
          { name: "credentials.password", label: "绑定密码", kind: "secret" },
          ...sslFields(isLdaps),
          ...rotationFields()
        ]
      }
    ]
  },
  [AppConnection.SSH]: {
    app: AppConnection.SSH,
    name: APP_CONNECTION_MAP[AppConnection.SSH].name,
    schema: sshConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: SshConnectionMethod.SshKey,
        label: methodLabel(SshConnectionMethod.SshKey),
        credentials: { host: "", port: 22, username: "", privateKey: "", passphrase: "" },
        fields: [
          ...sshHostFields,
          {
            name: "credentials.privateKey",
            label: "私钥",
            kind: "secret",
            placeholder: "OpenSSH 私钥"
          },
          {
            name: "credentials.passphrase",
            label: "密码短语",
            kind: "secret",
            optional: true
          },
          sshBlockedUsersField
        ]
      },
      {
        value: SshConnectionMethod.Password,
        label: methodLabel(SshConnectionMethod.Password),
        credentials: { host: "", port: 22, username: "", password: "" },
        fields: [
          ...sshHostFields,
          { name: "credentials.password", label: "密码", kind: "secret" },
          sshBlockedUsersField
        ]
      }
    ]
  },
  [AppConnection.SMB]: {
    app: AppConnection.SMB,
    name: APP_CONNECTION_MAP[AppConnection.SMB].name,
    schema: smbConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: SmbConnectionMethod.Credentials,
        label: methodLabel(SmbConnectionMethod.Credentials),
        credentials: { host: "", port: 445, domain: "", username: "", password: "" },
        fields: [
          {
            name: "credentials.host",
            label: "主机",
            mono: true,
            placeholder: "fileserver.example.com"
          },
          {
            name: "credentials.port",
            label: "端口",
            kind: "number",
            placeholder: "445",
            normalize: (value) => value.trim() || "445"
          },
          {
            name: "credentials.domain",
            label: "域名",
            mono: true,
            optional: true,
            placeholder: "MYDOMAIN",
            description: "适用于已加入域的服务器。"
          },
          { name: "credentials.username", label: "用户名", mono: true },
          { name: "credentials.password", label: "密码", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.WinRM]: {
    app: AppConnection.WinRM,
    name: APP_CONNECTION_MAP[AppConnection.WinRM].name,
    schema: winRMConnectionBaseFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: WinRMConnectionMethod.UsernamePassword,
        label: methodLabel(WinRMConnectionMethod.UsernamePassword),
        credentials: {
          host: "",
          port: 5985,
          username: "",
          password: "",
          sslEnabled: false,
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.host",
            label: "主机",
            mono: true,
            placeholder: "win01.corp.example.com"
          },
          { name: "credentials.port", label: "端口", kind: "number" },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "DOMAIN\\username 或 user@domain.com"
          },
          { name: "credentials.password", label: "密码", kind: "secret" },
          {
            name: "credentials.sslEnabled",
            label: "使用 SSL",
            kind: "switch",
            description:
              "通过 HTTPS 连接。若不启用，则使用带 NTLM 消息加密的 HTTP。"
          },
          {
            name: "credentials.sslRejectUnauthorized",
            label: "拒绝未授权证书",
            kind: "switch",
            visible: sslEnabled
          },
          {
            name: "credentials.sslCertificate",
            label: "CA 证书",
            kind: "textarea",
            optional: true,
            placeholder: "-----BEGIN CERTIFICATE-----",
            description: "留空以使用系统信任库。",
            visible: sslEnabled
          }
        ]
      }
    ]
  },
  [AppConnection.HCVault]: {
    app: AppConnection.HCVault,
    name: APP_CONNECTION_MAP[AppConnection.HCVault].name,
    schema: hcVaultConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: HCVaultConnectionMethod.AppRole,
        label: methodLabel(HCVaultConnectionMethod.AppRole),
        description: "推荐。",
        credentials: { instanceUrl: "", namespace: "", roleId: "", secretId: "" },
        fields: [
          ...hcVaultInstanceFields,
          { name: "credentials.roleId", label: "角色 ID", mono: true },
          { name: "credentials.secretId", label: "密钥 ID", kind: "secret" }
        ]
      },
      {
        value: HCVaultConnectionMethod.AccessToken,
        label: methodLabel(HCVaultConnectionMethod.AccessToken),
        credentials: { instanceUrl: "", namespace: "", accessToken: "" },
        fields: [
          ...hcVaultInstanceFields,
          { name: "credentials.accessToken", label: "访问令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Chef]: {
    app: AppConnection.Chef,
    name: APP_CONNECTION_MAP[AppConnection.Chef].name,
    schema: chefConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: ChefConnectionMethod.UserKey,
        label: methodLabel(ChefConnectionMethod.UserKey),
        credentials: { orgName: "", userName: "", privateKey: "", dataBagSecret: "" },
        fields: [
          {
            name: "credentials.serverUrl",
            label: "服务器 URL",
            mono: true,
            optional: true,
            placeholder: "https://api.chef.io",
            description: "使用 Chef Cloud 请留空。"
          },
          { name: "credentials.orgName", label: "组织简称", mono: true },
          { name: "credentials.userName", label: "用户名", mono: true },
          {
            name: "credentials.privateKey",
            label: "私钥",
            kind: "secret",
            description: "用户的 .pem 文件内容。"
          },
          {
            name: "credentials.dataBagSecret",
            label: "Data Bag 密钥",
            kind: "secret",
            optional: true,
            description:
              "encrypted_data_bag_secret 的内容，用于加密数据包（encrypted data bags）。每次更新这些凭据时均需重新输入。"
          }
        ]
      }
    ]
  },
  [AppConnection.PowerDns]: {
    app: AppConnection.PowerDns,
    name: APP_CONNECTION_MAP[AppConnection.PowerDns].name,
    schema: powerDnsConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: PowerDnsConnectionMethod.ApiKey,
        label: methodLabel(PowerDnsConnectionMethod.ApiKey),
        credentials: {
          apiUrl: "",
          apiKey: "",
          serverId: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.apiUrl",
            label: "API URL",
            mono: true,
            placeholder: "https://pdns.example.com:8081",
            description: "Web 服务器地址，不包含 /api/v1 路径。",
            normalize: (value) => {
              const trimmed = value.trim();
              if (!trimmed) return trimmed;
              try {
                const url = new URL(trimmed);
                url.pathname = url.pathname.replace(/\/api(\/v\d+)?\/*$/, "");
                return url.toString().replace(/\/$/, "");
              } catch {
                return trimmed;
              }
            }
          },
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            kind: "secret",
            description: "您 PowerDNS 配置中的 api-key 设置。"
          },
          {
            name: "credentials.serverId",
            label: "服务器 ID",
            mono: true,
            optional: true,
            placeholder: "localhost",
            description: "除非代理前端连接多个 PowerDNS 服务器，否则请留空。"
          },
          ...sslFields()
        ]
      }
    ]
  },
  [AppConnection.Rfc2136]: {
    app: AppConnection.Rfc2136,
    name: APP_CONNECTION_MAP[AppConnection.Rfc2136].name,
    schema: rfc2136ConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: Rfc2136ConnectionMethod.TsigKey,
        label: methodLabel(Rfc2136ConnectionMethod.TsigKey),
        credentials: {
          host: "",
          port: 53,
          tsigKeyName: "",
          tsigAlgorithm: TsigAlgorithm.HmacSha256,
          tsigSecret: ""
        },
        fields: [
          {
            name: "credentials.host",
            label: "主机",
            mono: true,
            placeholder: "ns1.example.com",
            description: "您所在区域的主 DNS 服务器。"
          },
          {
            name: "credentials.port",
            label: "端口",
            kind: "number",
            placeholder: "53",
            description: "更新通过 TCP 发送。"
          },
          {
            name: "credentials.tsigKeyName",
            label: "密钥名称",
            mono: true,
            placeholder: "infisical-acme",
            description: "DNS 服务器上 TSIG 密钥的名称。"
          },
          {
            name: "credentials.tsigAlgorithm",
            label: "算法",
            kind: "select",
            options: [
              { value: TsigAlgorithm.HmacSha256, label: "HMAC-SHA256（推荐）" },
              { value: TsigAlgorithm.HmacSha384, label: "HMAC-SHA384" },
              { value: TsigAlgorithm.HmacSha512, label: "HMAC-SHA512" },
              { value: TsigAlgorithm.HmacSha224, label: "HMAC-SHA224" },
              { value: TsigAlgorithm.HmacSha1, label: "HMAC-SHA1" }
            ]
          },
          {
            name: "credentials.tsigSecret",
            label: "密钥",
            kind: "secret",
            description: "密钥文件中的 base64 密钥。"
          }
        ]
      }
    ]
  },
  [AppConnection.Databricks]: {
    app: AppConnection.Databricks,
    name: APP_CONNECTION_MAP[AppConnection.Databricks].name,
    schema: databricksConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: DatabricksConnectionMethod.ServicePrincipal,
        label: methodLabel(DatabricksConnectionMethod.ServicePrincipal),
        credentials: { workspaceUrl: "", clientId: "", clientSecret: "" },
        fields: [
          {
            name: "credentials.workspaceUrl",
            label: "工作空间 URL",
            mono: true,
            placeholder: "https://xxx-xxxxxxxx-xxx.cloud.databricks.com"
          },
          { name: "credentials.clientId", label: "客户端 ID", mono: true },
          { name: "credentials.clientSecret", label: "客户端密钥", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Jira]: {
    app: AppConnection.Jira,
    name: APP_CONNECTION_MAP[AppConnection.Jira].name,
    schema: jiraConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: JiraConnectionMethod.ApiToken,
        label: methodLabel(JiraConnectionMethod.ApiToken),
        description: "适用于 Jira Cloud。",
        credentials: { instanceUrl: "", email: "", apiToken: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://your-domain.atlassian.net"
          },
          { name: "credentials.email", label: "邮箱", placeholder: "user@example.com" },
          {
            name: "credentials.apiToken",
            label: "API 令牌",
            kind: "secret",
            description:
              "在您的 Atlassian 账户设置的 Security > API tokens 下创建一个。"
          }
        ]
      },
      {
        value: JiraConnectionMethod.PersonalAccessToken,
        label: methodLabel(JiraConnectionMethod.PersonalAccessToken),
        description: "适用于 Jira Data Center。",
        credentials: {
          instanceUrl: "",
          personalAccessToken: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://jira.example.com",
            description: "如果 Jira 运行在上下文路径下，请包含该路径，例如 /jira。"
          },
          {
            name: "credentials.personalAccessToken",
            label: "个人访问令牌",
            kind: "secret",
            description: "在 Jira 的 Profile > Personal Access Tokens 下创建一个。"
          },
          ...sslFields()
        ]
      }
    ]
  },
  [AppConnection.ServiceNow]: {
    app: AppConnection.ServiceNow,
    name: APP_CONNECTION_MAP[AppConnection.ServiceNow].name,
    schema: serviceNowConnectionFormSchema,
    methods: [
      {
        value: ServiceNowConnectionMethod.BasicAuth,
        label: methodLabel(ServiceNowConnectionMethod.BasicAuth),
        credentials: { instanceUrl: "", username: "", password: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://dev12345.service-now.com"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "infisical.integration"
          },
          { name: "credentials.password", label: "密码", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Keeper]: {
    app: AppConnection.Keeper,
    name: APP_CONNECTION_MAP[AppConnection.Keeper].name,
    schema: keeperConnectionFormSchema,
    methods: [
      {
        value: KeeperConnectionMethod.ApiKey,
        label: methodLabel(KeeperConnectionMethod.ApiKey),
        credentials: { instanceUrl: "", apiKey: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://keeper.company.com",
            description: "您的 Keeper Commander 实例。"
          },
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            kind: "secret",
            description: "为 Keeper Commander 服务模式生成。"
          }
        ]
      }
    ]
  }
};

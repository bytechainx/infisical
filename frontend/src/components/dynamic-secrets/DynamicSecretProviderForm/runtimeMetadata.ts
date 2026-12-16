import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

export type TDynamicSecretProviderPresentation = {
  providerFamily: string;
  logoFileName?: string;
};

export type TDynamicSecretLeaseOutputField = {
  key: string;
  label: string;
  isOptional?: boolean;
  format?: "json";
};

export type TDynamicSecretLeaseOutput =
  | {
      type: "fields";
      fields: readonly TDynamicSecretLeaseOutputField[];
      notice?: "one-time" | "one-time-delayed";
    }
  | { type: "totp" }
  | { type: "ssh" };

export type TDynamicSecretLeaseCapabilities = {
  provisioner: "default" | "kubernetes" | "ssh";
  output: TDynamicSecretLeaseOutput;
  supportsRenewal: boolean;
  autoGenerate?: boolean;
  fixedTtl?: string;
  ttlDescription?: string;
};

export type TDynamicSecretProviderRuntimeMetadata = {
  presentation: TDynamicSecretProviderPresentation;
  leaseCapabilities: TDynamicSecretLeaseCapabilities;
};

const oneTimeFields = (
  fields: readonly TDynamicSecretLeaseOutputField[],
  notice: "one-time" | "one-time-delayed" = "one-time"
): TDynamicSecretLeaseOutput => ({ type: "fields", fields, notice });

const databaseCredentials = oneTimeFields([
  { key: "DB_USERNAME", label: "数据库用户" },
  { key: "DB_PASSWORD", label: "数据库密码" }
]);

const credentials = oneTimeFields([
  { key: "DB_USERNAME", label: "用户名" },
  { key: "DB_PASSWORD", label: "密码" }
]);

const createDefaultLeaseCapabilities = (
  output: TDynamicSecretLeaseOutput
): TDynamicSecretLeaseCapabilities => ({
  provisioner: "default",
  output,
  supportsRenewal: true
});

const DYNAMIC_SECRET_PROVIDER_RUNTIME_METADATA = {
  [DynamicSecretProviders.SqlDatabase]: {
    presentation: { providerFamily: "SQL", logoFileName: "Postgres.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Cassandra]: {
    presentation: { providerFamily: "Cassandra", logoFileName: "Cassandra.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Redis]: {
    presentation: { providerFamily: "Redis", logoFileName: "Redis.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "DB_USERNAME", label: "Redis 用户名" },
        { key: "DB_PASSWORD", label: "Redis 密码" }
      ])
    )
  },
  [DynamicSecretProviders.AwsElastiCache]: {
    presentation: { providerFamily: "AWS", logoFileName: "Amazon Web Services.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields(
        [
          { key: "DB_USERNAME", label: "集群用户名" },
          { key: "DB_PASSWORD", label: "集群密码" }
        ],
        "one-time-delayed"
      )
    )
  },
  [DynamicSecretProviders.AwsMemoryDb]: {
    presentation: { providerFamily: "AWS", logoFileName: "Amazon Web Services.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields(
        [
          { key: "DB_USERNAME", label: "集群用户名" },
          { key: "DB_PASSWORD", label: "集群密码" }
        ],
        "one-time-delayed"
      )
    )
  },
  [DynamicSecretProviders.AwsIam]: {
    presentation: { providerFamily: "AWS", logoFileName: "Amazon Web Services.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "USERNAME", label: "AWS IAM 用户名", isOptional: true },
        { key: "ACCESS_KEY", label: "AWS IAM 访问密钥" },
        { key: "SECRET_ACCESS_KEY", label: "AWS IAM 密钥" },
        { key: "SESSION_TOKEN", label: "AWS IAM 会话令牌", isOptional: true }
      ])
    )
  },
  [DynamicSecretProviders.MongoAtlas]: {
    presentation: { providerFamily: "MongoDB", logoFileName: "MongoDB.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.MongoDB]: {
    presentation: { providerFamily: "MongoDB", logoFileName: "MongoDB.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.ElasticSearch]: {
    presentation: { providerFamily: "Elastic", logoFileName: "Elastic.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(credentials)
  },
  [DynamicSecretProviders.RabbitMq]: {
    presentation: { providerFamily: "RabbitMQ", logoFileName: "RabbitMQ.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(credentials)
  },
  [DynamicSecretProviders.AzureEntraId]: {
    presentation: { providerFamily: "Azure", logoFileName: "Microsoft Azure.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "email", label: "邮箱" },
        { key: "password", label: "密码" }
      ])
    )
  },
  [DynamicSecretProviders.AzureSqlDatabase]: {
    presentation: { providerFamily: "Azure", logoFileName: "Microsoft Azure.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Ldap]: {
    presentation: { providerFamily: "LDAP", logoFileName: "LDAP.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "USERNAME", label: "用户名" },
        { key: "PASSWORD", label: "密码" },
        { key: "DN_ARRAY", label: "DN 列表", format: "json" }
      ])
    )
  },
  [DynamicSecretProviders.SapHana]: {
    presentation: { providerFamily: "SAP", logoFileName: "SAP.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(credentials)
  },
  [DynamicSecretProviders.SapAse]: {
    presentation: { providerFamily: "SAP", logoFileName: "SAP.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Snowflake]: {
    presentation: { providerFamily: "Snowflake", logoFileName: "Snowflake.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(credentials)
  },
  [DynamicSecretProviders.Totp]: {
    presentation: { providerFamily: "TOTP", logoFileName: "TOTP.png" },
    leaseCapabilities: {
      ...createDefaultLeaseCapabilities({ type: "totp" }),
      autoGenerate: true
    }
  },
  [DynamicSecretProviders.Vertica]: {
    presentation: { providerFamily: "Vertica", logoFileName: "Vertica.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Kubernetes]: {
    presentation: { providerFamily: "Kubernetes", logoFileName: "Kubernetes.png" },
    leaseCapabilities: {
      provisioner: "kubernetes",
      output: oneTimeFields([{ key: "TOKEN", label: "服务账户 JWT" }]),
      supportsRenewal: true
    }
  },
  [DynamicSecretProviders.GcpIam]: {
    presentation: { providerFamily: "Google Cloud", logoFileName: "Google Cloud Platform.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "SERVICE_ACCOUNT_EMAIL", label: "服务账户邮箱" },
        { key: "TOKEN", label: "令牌" }
      ])
    )
  },
  [DynamicSecretProviders.Github]: {
    presentation: { providerFamily: "GitHub", logoFileName: "GitHub.png" },
    leaseCapabilities: {
      ...createDefaultLeaseCapabilities(oneTimeFields([{ key: "TOKEN", label: "令牌" }])),
      fixedTtl: "1h",
      supportsRenewal: false
    }
  },
  [DynamicSecretProviders.Couchbase]: {
    presentation: { providerFamily: "Couchbase", logoFileName: "Couchbase.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "username", label: "用户名" },
        { key: "password", label: "密码" }
      ])
    )
  },
  [DynamicSecretProviders.Milvus]: {
    presentation: { providerFamily: "Milvus", logoFileName: "Milvus.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Clickhouse]: {
    presentation: { providerFamily: "ClickHouse", logoFileName: "ClickHouse.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(databaseCredentials)
  },
  [DynamicSecretProviders.Ssh]: {
    presentation: { providerFamily: "SSH", logoFileName: "SSH.png" },
    leaseCapabilities: {
      provisioner: "ssh",
      output: { type: "ssh" },
      supportsRenewal: false
    }
  },
  [DynamicSecretProviders.IbmApiConnect]: {
    presentation: { providerFamily: "IBM", logoFileName: "IBM.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "CLIENT_ID", label: "客户端 ID" },
        { key: "CLIENT_SECRET", label: "客户端密钥" }
      ])
    )
  },
  [DynamicSecretProviders.Tailscale]: {
    presentation: { providerFamily: "Tailscale", logoFileName: "Tailscale.png" },
    leaseCapabilities: {
      provisioner: "default",
      output: oneTimeFields([
        { key: "KEY_ID", label: "密钥 ID", isOptional: true },
        { key: "AUTH_KEY", label: "身份验证密钥", isOptional: true },
        { key: "CLIENT_ID", label: "客户端 ID", isOptional: true },
        { key: "CLIENT_SECRET", label: "客户端密钥", isOptional: true },
        { key: "FEDERATED_CREDENTIAL_ID", label: "联合凭据 ID", isOptional: true },
        { key: "AUDIENCE", label: "受众", isOptional: true }
      ]),
      supportsRenewal: false
    }
  },
  [DynamicSecretProviders.OAuth2]: {
    presentation: { providerFamily: "OAuth 2.0" },
    leaseCapabilities: {
      provisioner: "default",
      output: oneTimeFields([
        { key: "ACCESS_TOKEN", label: "访问令牌" },
        { key: "TOKEN_TYPE", label: "令牌类型", isOptional: true },
        { key: "EXPIRES_AT", label: "到期时间", isOptional: true },
        { key: "SCOPE", label: "范围", isOptional: true }
      ]),
      supportsRenewal: false,
      ttlDescription:
        "Must fit within the token lifetime the authorization server sets. Not checked if the server doesn't report a lifetime."
    }
  },
  [DynamicSecretProviders.Kafka]: {
    presentation: { providerFamily: "Kafka", logoFileName: "Kafka.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(credentials)
  },
  [DynamicSecretProviders.OpenRouter]: {
    presentation: { providerFamily: "OpenRouter", logoFileName: "OpenRouter.png" },
    leaseCapabilities: {
      provisioner: "default",
      output: oneTimeFields([
        { key: "API_KEY", label: "API 密钥" },
        { key: "KEY_HASH", label: "密钥哈希" },
        { key: "KEY_NAME", label: "密钥名称" }
      ]),
      supportsRenewal: false
    }
  },
  [DynamicSecretProviders.Neon]: {
    presentation: { providerFamily: "Neon", logoFileName: "Neon.png" },
    leaseCapabilities: createDefaultLeaseCapabilities(
      oneTimeFields([
        { key: "DATABASE_URL", label: "连接字符串" },
        { key: "DB_HOST", label: "主机" },
        { key: "DB_NAME", label: "数据库" },
        { key: "DB_USERNAME", label: "数据库用户" },
        { key: "DB_PASSWORD", label: "数据库密码" },
        { key: "BRANCH_ID", label: "分支 ID", isOptional: true },
        { key: "BRANCH_NAME", label: "分支名称", isOptional: true }
      ])
    )
  },
  [DynamicSecretProviders.PlanetScale]: {
    presentation: { providerFamily: "PlanetScale", logoFileName: "PlanetScale.png" },
    leaseCapabilities: {
      provisioner: "default",
      output: oneTimeFields([
        { key: "DB_HOST", label: "主机" },
        { key: "DB_USERNAME", label: "数据库用户" },
        { key: "DB_PASSWORD", label: "数据库密码" }
      ]),
      supportsRenewal: false
    }
  }
} as const satisfies Record<DynamicSecretProviders, TDynamicSecretProviderRuntimeMetadata>;

export const getDynamicSecretProviderRuntimeMetadata = (
  provider: DynamicSecretProviders
): TDynamicSecretProviderRuntimeMetadata => DYNAMIC_SECRET_PROVIDER_RUNTIME_METADATA[provider];

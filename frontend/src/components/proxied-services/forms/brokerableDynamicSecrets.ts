import { DynamicSecretProviders } from "@app/hooks/api/dynamicSecret/types";

type TBrokerableDynamicSecret = {
  fields: { name: string; label: string }[];
};

// Dynamic-secret providers a proxied service can broker over HTTP, with the eligible output fields.
// A provider not listed can't be brokered; a field not listed is hidden (e.g. metadata).
// keep in sync with backend/src/ee/services/proxied-service/proxied-service-brokerable-outputs.ts
export const BROKERABLE_DYNAMIC_SECRETS: Partial<
  Record<DynamicSecretProviders, TBrokerableDynamicSecret>
> = {
  [DynamicSecretProviders.Kubernetes]: {
    fields: [{ name: "TOKEN", label: "服务账户 JWT" }]
  },
  [DynamicSecretProviders.Github]: { fields: [{ name: "TOKEN", label: "令牌" }] },
  [DynamicSecretProviders.GcpIam]: { fields: [{ name: "TOKEN", label: "令牌" }] },
  [DynamicSecretProviders.IbmApiConnect]: {
    fields: [
      { name: "CLIENT_ID", label: "客户端 ID" },
      { name: "CLIENT_SECRET", label: "客户端密钥" }
    ]
  },
  [DynamicSecretProviders.ElasticSearch]: {
    fields: [
      { name: "DB_USERNAME", label: "用户名" },
      { name: "DB_PASSWORD", label: "密码" }
    ]
  },
  [DynamicSecretProviders.Clickhouse]: {
    fields: [
      { name: "DB_USERNAME", label: "数据库用户" },
      { name: "DB_PASSWORD", label: "数据库密码" }
    ]
  },
  [DynamicSecretProviders.Couchbase]: {
    fields: [
      { name: "username", label: "用户名" },
      { name: "password", label: "密码" }
    ]
  },
  [DynamicSecretProviders.RabbitMq]: {
    fields: [
      { name: "DB_USERNAME", label: "用户名" },
      { name: "DB_PASSWORD", label: "密码" }
    ]
  },
  [DynamicSecretProviders.Snowflake]: {
    fields: [
      { name: "DB_USERNAME", label: "用户名" },
      { name: "DB_PASSWORD", label: "密码" }
    ]
  },
  [DynamicSecretProviders.Milvus]: {
    fields: [
      { name: "DB_USERNAME", label: "数据库用户" },
      { name: "DB_PASSWORD", label: "数据库密码" }
    ]
  },
  [DynamicSecretProviders.AzureEntraId]: {
    fields: [
      { name: "email", label: "邮箱" },
      { name: "password", label: "密码" }
    ]
  },
  [DynamicSecretProviders.Totp]: {
    fields: [{ name: "TOTP", label: "基于时间的一次性密码" }]
  }
};

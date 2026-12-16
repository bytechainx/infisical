import { SecretRotation } from "../flows/secret-rotation/schemas";

export type CredentialField = {
  field: string;
  label: string;
  sensitive?: boolean;
  stable?: boolean;
};

const USERNAME_PASSWORD: CredentialField[] = [
  { field: "username", label: "用户名", stable: true },
  { field: "password", label: "密码", sensitive: true }
];
const CLIENT_SECRET: CredentialField[] = [
  { field: "clientId", label: "客户端 ID", stable: true },
  { field: "clientSecret", label: "客户端密钥", sensitive: true }
];
const ACCESS_KEY_PAIR: CredentialField[] = [
  { field: "accessKeyId", label: "访问密钥 ID" },
  { field: "secretAccessKey", label: "密钥访问密钥", sensitive: true }
];
const API_KEY: CredentialField[] = [{ field: "apiKey", label: "API 密钥", sensitive: true }];

export const CREDENTIAL_FIELDS: Record<SecretRotation, CredentialField[]> = {
  [SecretRotation.PostgresCredentials]: USERNAME_PASSWORD,
  [SecretRotation.MsSqlCredentials]: USERNAME_PASSWORD,
  [SecretRotation.MySqlCredentials]: USERNAME_PASSWORD,
  [SecretRotation.OracleDBCredentials]: USERNAME_PASSWORD,
  [SecretRotation.MongoDBCredentials]: USERNAME_PASSWORD,
  [SecretRotation.ClickHouseCredentials]: USERNAME_PASSWORD,
  [SecretRotation.RedisCredentials]: USERNAME_PASSWORD,
  [SecretRotation.UnixLinuxLocalAccount]: USERNAME_PASSWORD,
  [SecretRotation.WindowsLocalAccount]: USERNAME_PASSWORD,
  [SecretRotation.HpIloLocalAccount]: USERNAME_PASSWORD,
  [SecretRotation.Auth0ClientSecret]: CLIENT_SECRET,
  [SecretRotation.AzureClientSecret]: CLIENT_SECRET,
  [SecretRotation.OktaClientSecret]: CLIENT_SECRET,
  [SecretRotation.DatabricksServicePrincipalSecret]: CLIENT_SECRET,
  [SecretRotation.LdapPassword]: [
    { field: "dn", label: "DN/UPN", stable: true },
    { field: "password", label: "密码", sensitive: true }
  ],
  [SecretRotation.AwsIamUserSecret]: ACCESS_KEY_PAIR,
  [SecretRotation.CloudflareR2AccessKey]: ACCESS_KEY_PAIR,
  [SecretRotation.CloudflareApiToken]: [
    { field: "tokenId", label: "令牌 ID" },
    { field: "apiToken", label: "API 令牌", sensitive: true }
  ],
  [SecretRotation.ConvexAccessKey]: [{ field: "accessKey", label: "访问密钥", sensitive: true }],
  [SecretRotation.DatadogApiKey]: [
    { field: "apiKeyId", label: "API 密钥 ID" },
    { field: "apiKey", label: "API 密钥", sensitive: true }
  ],
  [SecretRotation.DatadogApplicationKeySecret]: [
    { field: "applicationKeyId", label: "应用密钥 ID" },
    { field: "applicationKey", label: "应用密钥", sensitive: true }
  ],
  [SecretRotation.DbtServiceToken]: [
    { field: "tokenName", label: "令牌名称", stable: true },
    { field: "tokenId", label: "令牌 ID" },
    { field: "serviceToken", label: "服务令牌" }
  ],
  [SecretRotation.FireworksApiKey]: API_KEY,
  [SecretRotation.LiteLLMApiKey]: API_KEY,
  [SecretRotation.OpenAIServiceAccount]: API_KEY,
  [SecretRotation.OpenRouterApiKey]: API_KEY,
  [SecretRotation.SupabaseApiKey]: API_KEY,
  [SecretRotation.GcpServiceAccountKey]: [
    { field: "keyId", label: "密钥 ID" },
    { field: "serviceAccountKey", label: "服务账户密钥", sensitive: true }
  ],
  [SecretRotation.SalesforceOauthCredentials]: [
    { field: "consumerKey", label: "消费者密钥", sensitive: true, stable: true },
    { field: "consumerSecret", label: "消费者密钥", sensitive: true }
  ],
  [SecretRotation.SnowflakeUserKeyPair]: [
    { field: "publicKey", label: "公钥" },
    { field: "privateKey", label: "私钥", sensitive: true }
  ],
  [SecretRotation.StripeApiKey]: [
    { field: "keyId", label: "密钥 ID" },
    { field: "apiKey", label: "API 密钥", sensitive: true }
  ]
};

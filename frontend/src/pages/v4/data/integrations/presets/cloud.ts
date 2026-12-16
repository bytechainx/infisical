import type { FieldValues } from "react-hook-form";
import { z, type ZodTypeAny } from "zod";

import { APP_CONNECTION_MAP, getS3CompatibleProviderName } from "@app/helpers/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { AdcsConnectionMethod } from "@app/hooks/api/appConnections/types/adcs-connection";
import { AzureADCSConnectionMethod } from "@app/hooks/api/appConnections/types/azure-adcs-connection";
import { AzureAppConfigurationConnectionMethod } from "@app/hooks/api/appConnections/types/azure-app-configuration-connection";
import { AzureClientSecretsConnectionMethod } from "@app/hooks/api/appConnections/types/azure-client-secrets-connection";
import { AzureDevOpsConnectionMethod } from "@app/hooks/api/appConnections/types/azure-devops-connection";
import { AzureDNSConnectionMethod } from "@app/hooks/api/appConnections/types/azure-dns-connection";
import { AzureEntraIdConnectionMethod } from "@app/hooks/api/appConnections/types/azure-entra-id-connection";
import { AzureKeyVaultConnectionMethod } from "@app/hooks/api/appConnections/types/azure-key-vault-connection";
import { CloudflareConnectionMethod } from "@app/hooks/api/appConnections/types/cloudflare-connection";
import { DigitalOceanConnectionMethod } from "@app/hooks/api/appConnections/types/digital-ocean";
import { GcpConnectionMethod } from "@app/hooks/api/appConnections/types/gcp-connection";
import { HerokuConnectionMethod } from "@app/hooks/api/appConnections/types/heroku-connection";
import { MicrosoftIntuneConnectionMethod } from "@app/hooks/api/appConnections/types/microsoft-intune-connection";
import { OCIConnectionMethod } from "@app/hooks/api/appConnections/types/oci-connection";
import { OVHConnectionMethod } from "@app/hooks/api/appConnections/types/ovh-connection";
import { S3CompatibleConnectionMethod } from "@app/hooks/api/appConnections/types/s3-compatible-connection";
import { SalesforceConnectionMethod } from "@app/hooks/api/appConnections/types/salesforce-connection";
import { StripeConnectionMethod } from "@app/hooks/api/appConnections/types/stripe-connection";
import {
  adcsConnectionBaseFormSchema,
  azureAdcsConnectionFormSchema,
  azureAppConfigurationConnectionFormSchema,
  azureClientSecretsConnectionFormSchema,
  azureDevOpsConnectionFormSchema,
  azureDnsConnectionFormSchema,
  azureEntraIdConnectionFormSchema,
  azureKeyVaultConnectionFormSchema,
  cloudflareConnectionFormSchema,
  digitalOceanConnectionFormSchema,
  gcpConnectionFormSchema,
  herokuConnectionFormSchema,
  microsoftIntuneConnectionFormSchema,
  ociConnectionFormSchema,
  ovhConnectionFormSchema,
  buildS3CompatibleConnectionFormSchema,
  salesforceConnectionFormSchema,
  stripeConnectionFormSchema
} from "@app/lib/schemas/app-connections";
import type {
  AppConnectionFieldPreset,
  AppConnectionMethodPreset,
  AppConnectionPreset
} from "@app/pages/v4/components/app-connection-form";

import { appStateSuffix } from "../connection-redirect";
import {
  parseWorkloadIdentityProvider,
  randomGcpId,
  toWorkloadIdentityProvider,
  type WorkloadIdentityProviderParts
} from "./gcp-workload-identity";
import { methodLabel, ROTATION_VALUES, rotationFields, withRotation } from "./shared";

const UUID_PLACEHOLDER = "00000000-0000-0000-0000-000000000000";

const tenantIdField: AppConnectionFieldPreset = {
  name: "credentials.tenantId",
  label: "租户 ID",
  mono: true,
  placeholder: UUID_PLACEHOLDER
};

const clientIdField: AppConnectionFieldPreset = {
  name: "credentials.clientId",
  label: "客户端 ID",
  mono: true,
  placeholder: UUID_PLACEHOLDER
};

const clientSecretField: AppConnectionFieldPreset = {
  name: "credentials.clientSecret",
  label: "客户端密钥",
  kind: "secret"
};

const azureCertificateFields: readonly AppConnectionFieldPreset[] = [
  tenantIdField,
  clientIdField,
  {
    name: "credentials.certificateBody",
    label: "证书",
    kind: "textarea",
    placeholder: "-----BEGIN CERTIFICATE-----",
    description: "上传到您的 Azure 应用注册的 PEM 编码证书。"
  },
  {
    name: "credentials.privateKey",
    label: "私钥",
    kind: "secret",
    placeholder: "PEM 编码的私钥",
    description: "仅用于对客户端断言进行签名；绝不会发送至 Azure。"
  }
];

const AZURE_SCOPES = {
  vault: "https://vault.azure.net/.default openid offline_access",
  appConfiguration: "https://azconfig.io/.default openid offline_access",
  graph: "https://graph.microsoft.com/.default openid offline_access"
};

/** Azure OAuth: tenant ID (and organization for DevOps) sit at the form root in main's schemas. */
const azureOAuthMethod = (
  app: AppConnection,
  value: string,
  scope: string,
  withOrgName = false
): AppConnectionMethodPreset => ({
  value,
  label: methodLabel(value as Parameters<typeof methodLabel>[0]),
  credentials: {},
  fields: [
    { ...tenantIdField, name: "tenantId" },
    ...(withOrgName
      ? [{ name: "orgName", label: "组织名称", mono: true } as AppConnectionFieldPreset]
      : [])
  ],
  redirect: {
    submitLabel: "Connect to Azure",
    href: ({ values, option }) => {
      if (typeof option?.oauthClientId !== "string" || !option.oauthClientId) return undefined;
      const tenantId = (values.tenantId as string | undefined)?.trim();
      const query = new URLSearchParams({
        client_id: option.oauthClientId,
        response_type: "code",
        redirect_uri: `${window.location.origin}/organization/app-connections/azure/oauth/callback`,
        response_mode: "query",
        scope,
        state: appStateSuffix(app, {
          tenantId,
          ...(withOrgName ? { orgName: (values.orgName as string | undefined)?.trim() } : {})
        })
      });
      return `https://login.microsoftonline.com/${encodeURIComponent(tenantId || "common")}/oauth2/v2.0/authorize?${query}`;
    },
    unconfigured: "This server has no Azure OAuth application configured.",
    credentials: ({ callback, stored }) => ({
      code: callback.code ?? "",
      tenantId: stored.tenantId,
      ...(withOrgName ? { orgName: stored.orgName } : {})
    })
  }
});

const okmsFields: readonly AppConnectionFieldPreset[] = [
  {
    name: "credentials.okmsDomain",
    label: "REST API 端点",
    mono: true,
    placeholder: "https://eu-west-rbx.okms.ovh.net"
  },
  {
    name: "credentials.okmsId",
    label: "KMS ID",
    mono: true,
    description: "可在 OVHcloud 控制面板中找到。"
  }
];

/** Main turns rotation off when the person picks this method, so a hidden toggle can't send it. */
const withoutRotationFor = (method: string, schema: ZodTypeAny) =>
  z.preprocess(
    (raw) =>
      typeof raw === "object" && raw !== null && (raw as { method?: unknown }).method === method
        ? { ...raw, isAutoRotationEnabled: false }
        : raw,
    schema
  );

const listFormat = new Intl.ListFormat("en");

/** Main builds the S3 Compatible schema from the server's allowed storage hostnames. */
export const s3CompatiblePreset = (allowedStorageHostnames: string[]): AppConnectionPreset => {
  const supported = listFormat.format([
    "AWS S3",
    "Cloudflare R2",
    "Google Cloud Storage",
    "OCI Object Storage",
    ...allowedStorageHostnames
  ]);
  const customHost = (values: FieldValues) => {
    const host = getS3CompatibleProviderName(
      String(values.credentials?.endpoint ?? ""),
      allowedStorageHostnames
    );
    return Boolean(host && allowedStorageHostnames.includes(host));
  };
  return {
    app: AppConnection.S3Compatible,
    name: APP_CONNECTION_MAP[AppConnection.S3Compatible].name,
    schema: buildS3CompatibleConnectionFormSchema(allowedStorageHostnames),
    methods: [
      {
        value: S3CompatibleConnectionMethod.AccessKey,
        label: methodLabel(S3CompatibleConnectionMethod.AccessKey),
        credentials: { endpoint: "", accessKeyId: "", secretAccessKey: "" },
        fields: [
          {
            name: "credentials.endpoint",
            label: "端点",
            mono: true,
            placeholder: "https://s3.us-east-1.amazonaws.com",
            description: `S3 API 端点（不含存储桶名称）。支持 ${supported}。`
          },
          {
            name: "credentials.region",
            label: "区域",
            mono: true,
            optional: true,
            placeholder: "us-east-1",
            description: "除非您的服务器要求使用 us-east-1 以外的区域，否则请留空。",
            visible: customHost
          },
          { name: "credentials.accessKeyId", label: "访问密钥 ID", mono: true },
          { name: "credentials.secretAccessKey", label: "密钥访问密钥", kind: "secret" }
        ],
        toPayload: ({ region, ...credentials }) =>
          customHost({ credentials }) ? { ...credentials, region } : credentials
      }
    ]
  };
};

/** Main's GCP form names the service account suffix from the organization ID. */
export const gcpPreset = (orgId?: string): AppConnectionPreset => {
  const suffix = orgId?.split("-").slice(0, 2).join("-");
  return {
    app: AppConnection.GCP,
    name: APP_CONNECTION_MAP[AppConnection.GCP].name,
    schema: gcpConnectionFormSchema,
    methods: [
      {
        value: GcpConnectionMethod.ServiceAccountImpersonation,
        label: methodLabel(GcpConnectionMethod.ServiceAccountImpersonation),
        credentials: { serviceAccountEmail: "" },
        fields: [
          {
            name: "credentials.serviceAccountEmail",
            label: "服务账户邮箱",
            mono: true,
            placeholder: "name@my-project.iam.gserviceaccount.com",
            description: suffix
              ? `服务账户 ID 必须以 ${suffix} 结尾，例如 service-account-${suffix}@my-project.iam.gserviceaccount.com。`
              : "服务账户 ID 必须以您的组织 ID 的前两段结尾。"
          }
        ]
      },
      {
        value: GcpConnectionMethod.WorkloadIdentityFederation,
        label: methodLabel(GcpConnectionMethod.WorkloadIdentityFederation),
        description:
          "创建后，Infisical 会显示用于设置 GCP 的值和 gcloud 命令。",
        // A getter, so each new form suggests its own pool and provider IDs
        get credentials() {
          return {
            projectNumber: "",
            poolId: randomGcpId(),
            providerId: randomGcpId(),
            serviceAccountEmail: ""
          };
        },
        fields: [
          {
            name: "credentials.projectNumber",
            label: "项目编号",
            mono: true,
            placeholder: "123456789012",
            description:
              "包含该工作负载身份池的 GCP 项目编号。可通过 gcloud projects describe <PROJECT_ID> --format=\"value(projectNumber)\" 查找。"
          },
          {
            name: "credentials.poolId",
            label: "资源池 ID",
            mono: true,
            description:
              "信任此连接的工作负载身份池。如果不存在，设置命令将会创建它。"
          },
          {
            name: "credentials.providerId",
            label: "提供程序 ID",
            mono: true,
            description:
              "该池的 OIDC 提供商。如果不存在，设置命令将会创建它。"
          },
          {
            name: "credentials.serviceAccountEmail",
            label: "服务账户邮箱",
            optional: true,
            mono: true,
            placeholder: "infisical@my-project.iam.gserviceaccount.com",
            description:
              "Infisical 所模拟的服务账户。留空则直接向该连接的主体授予 GCP 角色。"
          }
        ],
        toPayload: (credentials) => ({
          workloadIdentityProvider: toWorkloadIdentityProvider(
            credentials as WorkloadIdentityProviderParts
          ),
          serviceAccountEmail:
            (credentials.serviceAccountEmail as string | undefined)?.trim() || undefined
        }),
        fromStored: (stored) => ({
          ...(parseWorkloadIdentityProvider(
            stored.workloadIdentityProvider as string | undefined
          ) ?? {
            projectNumber: "",
            poolId: "",
            providerId: ""
          }),
          serviceAccountEmail: (stored.serviceAccountEmail as string | undefined) ?? ""
        })
      }
    ]
  };
};

export const CLOUD_PRESETS: Partial<Record<AppConnection, AppConnectionPreset>> = {
  [AppConnection.GCP]: gcpPreset(),
  [AppConnection.AzureKeyVault]: {
    app: AppConnection.AzureKeyVault,
    name: APP_CONNECTION_MAP[AppConnection.AzureKeyVault].name,
    schema: withoutRotationFor(
      AzureKeyVaultConnectionMethod.ManagedIdentity,
      withRotation(azureKeyVaultConnectionFormSchema)
    ),
    values: { gatewayId: null, gatewayPoolId: null, ...ROTATION_VALUES },
    methods: [
      azureOAuthMethod(
        AppConnection.AzureKeyVault,
        AzureKeyVaultConnectionMethod.OAuth,
        AZURE_SCOPES.vault
      ),
      {
        value: AzureKeyVaultConnectionMethod.ClientSecret,
        label: methodLabel(AzureKeyVaultConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "" },
        fields: [tenantIdField, clientIdField, clientSecretField, ...rotationFields(true)]
      },
      {
        value: AzureKeyVaultConnectionMethod.Certificate,
        label: methodLabel(AzureKeyVaultConnectionMethod.Certificate),
        credentials: { tenantId: "", clientId: "", certificateBody: "", privateKey: "" },
        fields: azureCertificateFields
      },
      {
        value: AzureKeyVaultConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureKeyVaultConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" }
        ]
      }
    ]
  },
  [AppConnection.AzureAppConfiguration]: {
    app: AppConnection.AzureAppConfiguration,
    name: APP_CONNECTION_MAP[AppConnection.AzureAppConfiguration].name,
    schema: withoutRotationFor(
      AzureAppConfigurationConnectionMethod.ManagedIdentity,
      withRotation(azureAppConfigurationConnectionFormSchema)
    ),
    values: ROTATION_VALUES,
    methods: [
      azureOAuthMethod(
        AppConnection.AzureAppConfiguration,
        AzureAppConfigurationConnectionMethod.OAuth,
        AZURE_SCOPES.appConfiguration
      ),
      {
        value: AzureAppConfigurationConnectionMethod.ClientSecret,
        label: methodLabel(AzureAppConfigurationConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "" },
        fields: [tenantIdField, clientIdField, clientSecretField, ...rotationFields(true)]
      },
      {
        value: AzureAppConfigurationConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureAppConfigurationConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" }
        ]
      }
    ]
  },
  [AppConnection.AzureClientSecrets]: {
    app: AppConnection.AzureClientSecrets,
    name: APP_CONNECTION_MAP[AppConnection.AzureClientSecrets].name,
    schema: withoutRotationFor(
      AzureClientSecretsConnectionMethod.ManagedIdentity,
      withRotation(azureClientSecretsConnectionFormSchema)
    ),
    values: ROTATION_VALUES,
    methods: [
      azureOAuthMethod(
        AppConnection.AzureClientSecrets,
        AzureClientSecretsConnectionMethod.OAuth,
        AZURE_SCOPES.graph
      ),
      {
        value: AzureClientSecretsConnectionMethod.ClientSecret,
        label: methodLabel(AzureClientSecretsConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "" },
        fields: [tenantIdField, clientIdField, clientSecretField, ...rotationFields(true)]
      },
      {
        value: AzureClientSecretsConnectionMethod.Certificate,
        label: methodLabel(AzureClientSecretsConnectionMethod.Certificate),
        credentials: { tenantId: "", clientId: "", certificateBody: "", privateKey: "" },
        fields: azureCertificateFields
      },
      {
        value: AzureClientSecretsConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureClientSecretsConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" }
        ]
      }
    ]
  },
  [AppConnection.MicrosoftIntune]: {
    app: AppConnection.MicrosoftIntune,
    name: APP_CONNECTION_MAP[AppConnection.MicrosoftIntune].name,
    schema: microsoftIntuneConnectionFormSchema,
    methods: [
      {
        value: MicrosoftIntuneConnectionMethod.ClientSecret,
        label: methodLabel(MicrosoftIntuneConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "" },
        fields: [
          tenantIdField,
          {
            ...clientIdField,
            description:
              "已授予 Intune SCEP 质询验证权限的 Entra 应用注册。"
          },
          clientSecretField
        ]
      }
    ]
  },
  [AppConnection.AzureDevOps]: {
    app: AppConnection.AzureDevOps,
    name: APP_CONNECTION_MAP[AppConnection.AzureDevOps].name,
    schema: withoutRotationFor(
      AzureDevOpsConnectionMethod.ManagedIdentity,
      withRotation(azureDevOpsConnectionFormSchema)
    ),
    values: ROTATION_VALUES,
    methods: [
      azureOAuthMethod(
        AppConnection.AzureDevOps,
        AzureDevOpsConnectionMethod.OAuth,
        AZURE_SCOPES.appConfiguration,
        true
      ),
      {
        value: AzureDevOpsConnectionMethod.AccessToken,
        label: methodLabel(AzureDevOpsConnectionMethod.AccessToken),
        credentials: { accessToken: "", orgName: "" },
        fields: [
          { name: "credentials.accessToken", label: "个人访问令牌", kind: "secret" },
          {
            name: "credentials.orgName",
            label: "组织名称",
            mono: true,
            placeholder: "myorganization"
          }
        ]
      },
      {
        value: AzureDevOpsConnectionMethod.ClientSecret,
        label: methodLabel(AzureDevOpsConnectionMethod.ClientSecret),
        credentials: { tenantId: "", orgName: "", clientId: "", clientSecret: "" },
        fields: [
          tenantIdField,
          {
            name: "credentials.orgName",
            label: "组织名称",
            mono: true,
            placeholder: "myorganization"
          },
          clientIdField,
          clientSecretField,
          ...rotationFields(true)
        ]
      },
      {
        value: AzureDevOpsConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureDevOpsConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "", orgName: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" },
          {
            name: "credentials.orgName",
            label: "组织名称",
            mono: true,
            placeholder: "myorganization"
          }
        ]
      }
    ]
  },
  [AppConnection.AzureADCS]: {
    app: AppConnection.AzureADCS,
    name: APP_CONNECTION_MAP[AppConnection.AzureADCS].name,
    schema: azureAdcsConnectionFormSchema,
    methods: [
      {
        value: AzureADCSConnectionMethod.UsernamePassword,
        label: methodLabel(AzureADCSConnectionMethod.UsernamePassword),
        credentials: {
          adcsUrl: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.adcsUrl",
            label: "ADCS URL",
            mono: true,
            placeholder: "https://adcs.example.com"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "DOMAIN\\username 或 user@domain.com"
          },
          { name: "credentials.password", label: "密码", kind: "secret" },
          {
            name: "credentials.sslCertificate",
            label: "SSL 证书",
            kind: "textarea",
            optional: true,
            placeholder: "-----BEGIN CERTIFICATE-----",
            visible: (values) => String(values.credentials?.adcsUrl ?? "").startsWith("https://")
          },
          {
            name: "credentials.sslRejectUnauthorized",
            label: "拒绝未授权证书",
            kind: "switch",
            description: "仅在使用自签名证书的测试环境中关闭。",
            visible: (values) => String(values.credentials?.adcsUrl ?? "").startsWith("https://")
          }
        ]
      }
    ]
  },
  [AppConnection.ADCS]: {
    app: AppConnection.ADCS,
    name: APP_CONNECTION_MAP[AppConnection.ADCS].name,
    schema: adcsConnectionBaseFormSchema,
    values: { gatewayId: null, gatewayPoolId: null },
    methods: [
      {
        value: AdcsConnectionMethod.UsernamePassword,
        label: methodLabel(AdcsConnectionMethod.UsernamePassword),
        credentials: { host: "", username: "", password: "" },
        fields: [
          {
            name: "credentials.host",
            label: "CA 主机",
            mono: true,
            placeholder: "ca01.corp.example.com",
            description: "网关用于访问 CA 服务器的 FQDN、主机名或 IP。"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "DOMAIN\\username 或 user@domain.com"
          },
          { name: "credentials.password", label: "密码", kind: "secret" }
        ]
      },
      {
        value: AdcsConnectionMethod.Kerberos,
        label: methodLabel(AdcsConnectionMethod.Kerberos),
        credentials: { host: "", username: "", password: "", realm: "", kdcAddress: "", spn: "" },
        fields: [
          {
            name: "credentials.host",
            label: "CA 主机",
            mono: true,
            placeholder: "ca01.corp.example.com",
            description:
              "CA 服务器的 FQDN，例如 ca01.corp.example.com。如果使用 IP 地址或别名，还需设置 SPN。"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "svc-pki",
            description: "账户的 Windows 2000 以前版本登录名，例如 svc-pki。"
          },
          { name: "credentials.password", label: "密码", kind: "secret" },
          {
            name: "credentials.realm",
            label: "域",
            mono: true,
            placeholder: "CORP.EXAMPLE.COM",
            description:
              "您的 Active Directory 域的 DNS 名称，例如 CORP.EXAMPLE.COM，而非 CORP 这样的短名称。"
          },
          {
            name: "credentials.kdcAddress",
            label: "KDC 地址",
            mono: true,
            optional: true,
            placeholder: "dc01.corp.example.com",
            description:
              "用于登录的域控制器。留空则通过 DNS 自动查找。"
          },
          {
            name: "credentials.spn",
            label: "SPN",
            mono: true,
            optional: true,
            placeholder: "host/ca01.corp.example.com",
            description: "留空以使用 host/ 后跟 CA 主机名。"
          }
        ]
      }
    ]
  },
  [AppConnection.AzureDNS]: {
    app: AppConnection.AzureDNS,
    name: APP_CONNECTION_MAP[AppConnection.AzureDNS].name,
    schema: withoutRotationFor(
      AzureDNSConnectionMethod.ManagedIdentity,
      withRotation(azureDnsConnectionFormSchema)
    ),
    values: ROTATION_VALUES,
    methods: [
      {
        value: AzureDNSConnectionMethod.ClientSecret,
        label: methodLabel(AzureDNSConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "", subscriptionId: "" },
        fields: [
          tenantIdField,
          clientIdField,
          clientSecretField,
          {
            name: "credentials.subscriptionId",
            label: "订阅 ID",
            mono: true,
            placeholder: UUID_PLACEHOLDER
          },
          ...rotationFields(true)
        ]
      },
      {
        value: AzureDNSConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureDNSConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "", subscriptionId: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" },
          {
            name: "credentials.subscriptionId",
            label: "订阅 ID",
            mono: true,
            placeholder: UUID_PLACEHOLDER
          }
        ]
      }
    ]
  },
  [AppConnection.AzureEntraId]: {
    app: AppConnection.AzureEntraId,
    name: APP_CONNECTION_MAP[AppConnection.AzureEntraId].name,
    schema: withoutRotationFor(
      AzureEntraIdConnectionMethod.ManagedIdentity,
      withRotation(azureEntraIdConnectionFormSchema)
    ),
    values: ROTATION_VALUES,
    methods: [
      {
        value: AzureEntraIdConnectionMethod.ClientSecret,
        label: methodLabel(AzureEntraIdConnectionMethod.ClientSecret),
        credentials: { tenantId: "", clientId: "", clientSecret: "" },
        fields: [tenantIdField, clientIdField, clientSecretField, ...rotationFields(true)]
      },
      {
        value: AzureEntraIdConnectionMethod.ManagedIdentity,
        label: methodLabel(AzureEntraIdConnectionMethod.ManagedIdentity),
        description: "创建后，Infisical 将显示需在 Azure 中添加的联合凭据。",
        credentials: { tenantId: "", clientId: "" },
        fields: [
          tenantIdField,
          { ...clientIdField, description: "用户分配的托管身份的客户端 ID。" }
        ]
      }
    ]
  },
  [AppConnection.Heroku]: {
    app: AppConnection.Heroku,
    name: APP_CONNECTION_MAP[AppConnection.Heroku].name,
    schema: herokuConnectionFormSchema,
    methods: [
      {
        value: HerokuConnectionMethod.AuthToken,
        label: methodLabel(HerokuConnectionMethod.AuthToken),
        credentials: { authToken: "" },
        fields: [{ name: "credentials.authToken", label: "认证令牌", kind: "secret" }]
      },
      {
        value: HerokuConnectionMethod.OAuth,
        label: methodLabel(HerokuConnectionMethod.OAuth),
        credentials: { code: "custom" },
        fields: [],
        redirect: {
          submitLabel: "Connect to Heroku",
          href: ({ option }) => {
            if (typeof option?.oauthClientId !== "string" || !option.oauthClientId)
              return undefined;
            const query = new URLSearchParams({
              client_id: option.oauthClientId,
              response_type: "code",
              scope: "write-protected"
            });
            return `https://id.heroku.com/oauth/authorize?${query}`;
          },
          unconfigured: "This server has no Heroku OAuth application configured.",
          credentials: ({ callback }) => ({ code: callback.code ?? "" })
        }
      }
    ]
  },
  [AppConnection.Stripe]: {
    app: AppConnection.Stripe,
    name: APP_CONNECTION_MAP[AppConnection.Stripe].name,
    schema: stripeConnectionFormSchema,
    methods: [
      {
        value: StripeConnectionMethod.OAuth,
        label: methodLabel(StripeConnectionMethod.OAuth),
        credentials: { code: "custom" },
        fields: [],
        redirect: {
          submitLabel: "Connect to Stripe",
          href: ({ option }) => {
            if (
              typeof option?.oauthClientId !== "string" ||
              !option.oauthClientId ||
              typeof option.oauthAuthorizeUrl !== "string" ||
              !option.oauthAuthorizeUrl
            )
              return undefined;
            const url = new URL(option.oauthAuthorizeUrl);
            url.searchParams.set("client_id", option.oauthClientId);
            url.searchParams.set(
              "redirect_uri",
              `${window.location.origin}/organization/app-connections/stripe/oauth/callback`
            );
            return url.toString();
          },
          unconfigured: "This server has no Stripe application configured.",
          credentials: ({ callback }) => ({ code: callback.code ?? "" })
        }
      }
    ]
  },
  [AppConnection.OCI]: {
    app: AppConnection.OCI,
    name: APP_CONNECTION_MAP[AppConnection.OCI].name,
    schema: ociConnectionFormSchema,
    methods: [
      {
        value: OCIConnectionMethod.AccessKey,
        label: methodLabel(OCIConnectionMethod.AccessKey),
        credentials: { userOcid: "", tenancyOcid: "", region: "", fingerprint: "", privateKey: "" },
        fields: [
          {
            name: "credentials.userOcid",
            label: "用户 OCID",
            mono: true,
            placeholder: "ocid1.user.oc1..aaaa",
            description:
              "可在 OCI 控制台的 Identity > Domains > 您的域 > Users 下找到。"
          },
          {
            name: "credentials.tenancyOcid",
            label: "租户 OCID",
            mono: true,
            placeholder: "ocid1.tenancy.oc1..aaaa",
            description: "可在 OCI 控制台的 Administration > Tenancy details 下找到。"
          },
          { name: "credentials.region", label: "区域", mono: true, placeholder: "us-ashburn-1" },
          {
            name: "credentials.fingerprint",
            label: "指纹",
            mono: true,
            placeholder: "00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00",
            description: "您的 OCI API 密钥上的公钥指纹。"
          },
          {
            name: "credentials.privateKey",
            label: "私钥",
            kind: "secret",
            placeholder: "PEM 编码的私钥"
          }
        ]
      }
    ]
  },
  [AppConnection.S3Compatible]: s3CompatiblePreset([]),
  [AppConnection.DigitalOcean]: {
    app: AppConnection.DigitalOcean,
    name: APP_CONNECTION_MAP[AppConnection.DigitalOcean].name,
    schema: digitalOceanConnectionFormSchema,
    methods: [
      {
        value: DigitalOceanConnectionMethod.ApiToken,
        label: methodLabel(DigitalOceanConnectionMethod.ApiToken),
        credentials: { apiToken: "" },
        fields: [{ name: "credentials.apiToken", label: "API 令牌", kind: "secret" }]
      }
    ]
  },
  [AppConnection.Cloudflare]: {
    app: AppConnection.Cloudflare,
    name: APP_CONNECTION_MAP[AppConnection.Cloudflare].name,
    schema: cloudflareConnectionFormSchema,
    methods: [
      {
        value: CloudflareConnectionMethod.ApiToken,
        label: methodLabel(CloudflareConnectionMethod.ApiToken),
        credentials: { accountId: "", apiToken: "" },
        fields: [
          {
            name: "credentials.accountId",
            label: "账户 ID",
            mono: true,
            placeholder: "802fcff12d4340f8e22feb5dd1d6ecac"
          },
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.OVH]: {
    app: AppConnection.OVH,
    name: APP_CONNECTION_MAP[AppConnection.OVH].name,
    schema: ovhConnectionFormSchema,
    methods: [
      {
        value: OVHConnectionMethod.Certificate,
        label: methodLabel(OVHConnectionMethod.Certificate),
        credentials: { privateKey: "", certificate: "", okmsDomain: "", okmsId: "" },
        fields: [
          {
            name: "credentials.privateKey",
            label: "私钥",
            kind: "secret",
            placeholder: "PEM 编码的私钥"
          },
          {
            name: "credentials.certificate",
            label: "证书",
            kind: "textarea",
            placeholder: "-----BEGIN CERTIFICATE-----"
          },
          ...okmsFields
        ]
      },
      {
        value: OVHConnectionMethod.Token,
        label: methodLabel(OVHConnectionMethod.Token),
        credentials: { token: "", okmsDomain: "", okmsId: "" },
        fields: [{ name: "credentials.token", label: "令牌", kind: "secret" }, ...okmsFields]
      }
    ]
  },
  [AppConnection.Salesforce]: {
    app: AppConnection.Salesforce,
    name: APP_CONNECTION_MAP[AppConnection.Salesforce].name,
    schema: salesforceConnectionFormSchema,
    methods: [
      {
        value: SalesforceConnectionMethod.ClientCredentials,
        label: methodLabel(SalesforceConnectionMethod.ClientCredentials),
        credentials: { instanceUrl: "", consumerKey: "", consumerSecret: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "my-org.my.salesforce.com",
            description: "您的 Salesforce My Domain URL。"
          },
          {
            name: "credentials.consumerKey",
            label: "消费者密钥",
            mono: true,
            placeholder: "3MVG9..."
          },
          { name: "credentials.consumerSecret", label: "消费者密钥", kind: "secret" }
        ]
      }
    ]
  }
};

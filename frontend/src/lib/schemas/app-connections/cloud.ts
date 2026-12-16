import { z } from "zod";

import { getS3CompatibleProviderName } from "@app/helpers/appConnections";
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

import { genericAppConnectionFieldsSchema } from "./base";

const GCP_PROJECT_NUMBER_PATTERN = /^[0-9]{1,20}$/;
const GCP_POOL_OR_PROVIDER_ID_PATTERN = /^[a-z0-9-]{4,32}$/;
const GCP_POOL_OR_PROVIDER_ID_RULE = "Use 4 to 32 lowercase letters, digits, and hyphens";

export const gcpConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.GCP),
    method: z.literal(GcpConnectionMethod.ServiceAccountImpersonation),
    credentials: z.object({
      serviceAccountEmail: z.string().email().trim().min(1, "服务账户邮箱为必填项")
    })
  }),
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.GCP),
    method: z.literal(GcpConnectionMethod.WorkloadIdentityFederation),
    credentials: z.object({
      projectNumber: z
        .string()
        .trim()
        .min(1, "项目编号为必填项")
        .regex(GCP_PROJECT_NUMBER_PATTERN, "请使用纯数字的项目编号"),
      poolId: z
        .string()
        .trim()
        .min(1, "池 ID 为必填项")
        .regex(GCP_POOL_OR_PROVIDER_ID_PATTERN, GCP_POOL_OR_PROVIDER_ID_RULE),
      providerId: z
        .string()
        .trim()
        .min(1, "提供商 ID 为必填项")
        .regex(GCP_POOL_OR_PROVIDER_ID_PATTERN, GCP_POOL_OR_PROVIDER_ID_RULE),
      serviceAccountEmail: z
        .union([
          z.literal(""),
          z
            .string()
            .trim()
            .email("输入有效的服务账户邮箱")
            .max(254, "服务账户邮箱不能超过 254 个字符")
        ])
        .optional()
    })
  })
]);

const azureKeyVaultBaseSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureKeyVault),
  method: z.nativeEnum(AzureKeyVaultConnectionMethod)
});

export const azureKeyVaultConnectionFormSchema = z.discriminatedUnion("method", [
  azureKeyVaultBaseSchema.extend({
    tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
    method: z.literal(AzureKeyVaultConnectionMethod.OAuth)
  }),
  azureKeyVaultBaseSchema.extend({
    method: z.literal(AzureKeyVaultConnectionMethod.ClientSecret),
    credentials: z.object({
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  azureKeyVaultBaseSchema.extend({
    method: z.literal(AzureKeyVaultConnectionMethod.Certificate),
    credentials: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      certificateBody: z.string().trim().min(1, "必须提供证书"),
      privateKey: z.string().trim().min(1, "私钥为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项")
    })
  }),
  azureKeyVaultBaseSchema.extend({
    method: z.literal(AzureKeyVaultConnectionMethod.ManagedIdentity),
    credentials: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项")
    })
  })
]);

const azureAppConfigurationBaseSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureAppConfiguration),
  method: z.nativeEnum(AzureAppConfigurationConnectionMethod)
});

export const azureAppConfigurationConnectionFormSchema = z.discriminatedUnion("method", [
  azureAppConfigurationBaseSchema.extend({
    tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
    method: z.literal(AzureAppConfigurationConnectionMethod.OAuth)
  }),
  azureAppConfigurationBaseSchema.extend({
    method: z.literal(AzureAppConfigurationConnectionMethod.ClientSecret),
    credentials: z.object({
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  azureAppConfigurationBaseSchema.extend({
    method: z.literal(AzureAppConfigurationConnectionMethod.ManagedIdentity),
    credentials: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项")
    })
  })
]);

const azureClientSecretsBaseSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureClientSecrets),
  method: z.nativeEnum(AzureClientSecretsConnectionMethod)
});

export const azureClientSecretsConnectionFormSchema = z.discriminatedUnion("method", [
  azureClientSecretsBaseSchema.extend({
    tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
    method: z.literal(AzureClientSecretsConnectionMethod.OAuth)
  }),
  azureClientSecretsBaseSchema.extend({
    method: z.literal(AzureClientSecretsConnectionMethod.ClientSecret),
    credentials: z.object({
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  azureClientSecretsBaseSchema.extend({
    method: z.literal(AzureClientSecretsConnectionMethod.Certificate),
    credentials: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      certificateBody: z.string().trim().min(1, "必须提供证书"),
      privateKey: z.string().trim().min(1, "私钥为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项")
    })
  }),
  azureClientSecretsBaseSchema.extend({
    method: z.literal(AzureClientSecretsConnectionMethod.ManagedIdentity),
    credentials: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项")
    })
  })
]);

export const microsoftIntuneConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.MicrosoftIntune),
  method: z.literal(MicrosoftIntuneConnectionMethod.ClientSecret),
  credentials: z.object({
    tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
    clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
    clientSecret: z.string().trim().min(1, "客户端密钥为必填项")
  })
});

const azureDevOpsBaseSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureDevOps),
  method: z.nativeEnum(AzureDevOpsConnectionMethod)
});

export const azureDevOpsConnectionFormSchema = z.discriminatedUnion("method", [
  azureDevOpsBaseSchema.extend({
    method: z.literal(AzureDevOpsConnectionMethod.OAuth),
    tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
    orgName: z.string().trim().min(1, "组织名称为必填项")
  }),
  azureDevOpsBaseSchema.extend({
    method: z.literal(AzureDevOpsConnectionMethod.AccessToken),
    credentials: z.object({
      accessToken: z.string().trim().min(1, "访问令牌为必填项"),
      orgName: z.string().trim().min(1, "组织名称为必填项")
    })
  }),
  azureDevOpsBaseSchema.extend({
    method: z.literal(AzureDevOpsConnectionMethod.ClientSecret),
    credentials: z.object({
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      orgName: z.string().trim().min(1, "组织名称为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  azureDevOpsBaseSchema.extend({
    method: z.literal(AzureDevOpsConnectionMethod.ManagedIdentity),
    credentials: z.object({
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      orgName: z.string().trim().min(1, "组织名称为必填项")
    })
  })
]);

export const azureAdcsConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.AzureADCS),
    method: z.literal(AzureADCSConnectionMethod.UsernamePassword),
    credentials: z.object({
      adcsUrl: z
        .string()
        .trim()
        .min(1, "需要提供 ADCS URL")
        .refine((value) => value.startsWith("https://"), "ADCS URL 必须使用 HTTPS"),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项"),
      sslRejectUnauthorized: z.boolean().optional(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

/** Same rules and messages as the backend's ADCS Kerberos schema, so a bad value shows under its field. */
const ADCS_REALM_PATTERN = /^[A-Za-z0-9._-]+$/;
const ADCS_REALM_RULE = "Realm must be a DNS domain name, such as CORP.EXAMPLE.COM";
const ADCS_KDC_ADDRESS_PATTERN = /^[A-Za-z0-9._:[\]-]*$/;
const ADCS_KDC_ADDRESS_RULE =
  "KDC Address must be a host name or IP address, optionally followed by a port from 1 to 65535";
const ADCS_SPN_PATTERN = /^([A-Za-z0-9-]+\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*)?$/;
const ADCS_SPN_RULE = "SPN must look like host/ca01.corp.example.com, without a realm";

const hasValidKdcPort = (value: string) => {
  const bracketed = value.match(/^\[[^\]]+\](?::(.*))?$/);
  let port: string | undefined;
  if (bracketed) {
    [, port] = bracketed;
  } else if ((value.match(/:/g) ?? []).length === 1) {
    port = value.slice(value.indexOf(":") + 1);
  }
  if (port === undefined) return true;
  return /^\d{1,5}$/.test(port) && Number(port) >= 1 && Number(port) <= 65535;
};

/** Without the gateway rule, which v4 enforces through its gateway field outside the form. */
export const adcsConnectionBaseFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.ADCS),
    method: z.literal(AdcsConnectionMethod.UsernamePassword),
    credentials: z.object({
      host: z.string().trim().min(1, "必须填写 CA 主机"),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项")
    })
  }),
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.ADCS),
    method: z.literal(AdcsConnectionMethod.Kerberos),
    credentials: z.object({
      host: z.string().trim().min(1, "必须填写 CA 主机").max(255),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(255)
        .refine(
          (v) => !v.includes("\\"),
          "输入不含域名的 Windows 2000 之前登录名，例如 svc-pki。"
        ),
      password: z.string().trim().min(1, "密码为必填项").max(255),
      realm: z
        .string()
        .trim()
        .min(1, "Realm 为必填项")
        .max(255)
        .regex(ADCS_REALM_PATTERN, ADCS_REALM_RULE),
      kdcAddress: z
        .string()
        .trim()
        .max(255)
        .regex(ADCS_KDC_ADDRESS_PATTERN, ADCS_KDC_ADDRESS_RULE)
        .refine(hasValidKdcPort, ADCS_KDC_ADDRESS_RULE)
        .optional(),
      spn: z.string().trim().max(500).regex(ADCS_SPN_PATTERN, ADCS_SPN_RULE).optional()
    })
  })
]);

export const adcsConnectionFormSchema = adcsConnectionBaseFormSchema.superRefine((data, ctx) => {
  if (!data.gatewayId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Gateway required",
      path: ["gatewayId"]
    });
  }
});

export const azureDnsConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.AzureDNS),
    method: z.literal(AzureDNSConnectionMethod.ClientSecret),
    credentials: z.object({
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      subscriptionId: z.string().trim().min(1, "订阅 ID 为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.AzureDNS),
    method: z.literal(AzureDNSConnectionMethod.ManagedIdentity),
    credentials: z.object({
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      subscriptionId: z.string().trim().min(1, "订阅 ID 为必填项")
    })
  })
]);

const azureEntraIdBaseSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AzureEntraId)
});

export const azureEntraIdConnectionFormSchema = z.discriminatedUnion("method", [
  azureEntraIdBaseSchema.extend({
    method: z.literal(AzureEntraIdConnectionMethod.ClientSecret),
    credentials: z.object({
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      clientSecretKeyId: z.string().trim().optional()
    })
  }),
  azureEntraIdBaseSchema.extend({
    method: z.literal(AzureEntraIdConnectionMethod.ManagedIdentity),
    credentials: z.object({
      tenantId: z.string().trim().min(1, "租户 ID 为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项")
    })
  })
]);

export const herokuConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.Heroku),
    method: z.literal(HerokuConnectionMethod.AuthToken),
    credentials: z.object({
      authToken: z.string().min(1, "身份验证令牌为必填项")
    })
  }),
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.Heroku),
    method: z.literal(HerokuConnectionMethod.OAuth),
    credentials: z.object({
      code: z.string().min(1, "验证码为必填项")
    })
  })
]);

export const stripeConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Stripe),
  method: z.literal(StripeConnectionMethod.OAuth),
  credentials: z.object({
    code: z.string().min(1, "验证码为必填项")
  })
});

export const ociConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.OCI),
    method: z.literal(OCIConnectionMethod.AccessKey),
    credentials: z.object({
      userOcid: z
        .string()
        .trim()
        .min(1, "需要用户 OCID")
        .regex(/^ocid1\.user\.oc1\.\..+$/, "无效的 User OCID 格式"),
      tenancyOcid: z
        .string()
        .trim()
        .min(1, "Tenancy OCID 为必填项")
        .regex(/^ocid1\.tenancy\.oc1\.\..+$/, "无效的 Tenancy OCID 格式"),
      region: z.string().trim().min(1, "区域为必填项"),
      fingerprint: z.string().trim().min(1, "需要提供指纹"),
      privateKey: z.string().trim().min(1, "需要私钥")
    })
  })
]);

export const buildS3CompatibleConnectionFormSchema = (allowedStorageHostnames: string[]) =>
  z.discriminatedUnion("method", [
    genericAppConnectionFieldsSchema.extend({
      app: z.literal(AppConnection.S3Compatible),
      method: z.literal(S3CompatibleConnectionMethod.AccessKey),
      credentials: z.object({
        endpoint: z
          .string()
          .trim()
          .min(1, "端点为必填项")
          .refine(
            (endpoint) => Boolean(getS3CompatibleProviderName(endpoint, allowedStorageHostnames)),
            "输入受支持提供商的 S3 API 端点，不包含存储桶名称"
          ),
        accessKeyId: z.string().trim().min(1, "Access Key ID 为必填项"),
        secretAccessKey: z.string().trim().min(1, "Secret Access Key 为必填项"),
        region: z
          .string()
          .trim()
          .max(64, "区域不能超过 64 个字符")
          .regex(
            /^[a-zA-Z0-9_-]*$/,
            "区域只能包含字母、数字、连字符和下划线"
          )
          .optional()
          .transform((region) => region || undefined)
      })
    })
  ]);

export const s3CompatibleConnectionFormSchema = buildS3CompatibleConnectionFormSchema([]);

export const digitalOceanConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.DigitalOcean),
    method: z.literal(DigitalOceanConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 令牌为必填项")
    })
  })
]);

export const cloudflareConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.Cloudflare),
    method: z.literal(CloudflareConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 令牌为必填项"),
      accountId: z.string().trim().min(1, "账户 ID 为必填项")
    })
  })
]);

const ovhPemPrivateKey = z
  .string()
  .trim()
  .min(1, "需要私钥")
  .refine((val) => val.startsWith("-----BEGIN "), {
    message: "私钥必须为 PEM 格式（以 -----BEGIN ...----- 开头）"
  });

const ovhPemCertificate = z
  .string()
  .trim()
  .min(1, "证书为必填项")
  .refine((val) => val.startsWith("-----BEGIN CERTIFICATE-----"), {
    message: "证书必须为 PEM 格式（以 -----BEGIN CERTIFICATE----- 开头）"
  });

const ovhOkmsDomain = z
  .string()
  .trim()
  .min(1, "KMS REST API 端点为必填项")
  .url("KMS REST API 端点必须是有效的 URL（例如 https://eu-west-rbx.okms.ovh.net）")
  .refine((val) => val.startsWith("https://"), {
    message: "KMS REST API 端点必须使用 https"
  });

const ovhOkmsId = z.string().trim().min(1, "必须填写 KMS ID");

export const ovhConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.OVH),
    method: z.literal(OVHConnectionMethod.Certificate),
    credentials: z.object({
      privateKey: ovhPemPrivateKey,
      certificate: ovhPemCertificate,
      okmsDomain: ovhOkmsDomain,
      okmsId: ovhOkmsId
    })
  }),
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.OVH),
    method: z.literal(OVHConnectionMethod.Token),
    credentials: z.object({
      token: z.string().trim().min(1, "令牌为必填项"),
      okmsDomain: ovhOkmsDomain,
      okmsId: ovhOkmsId
    })
  })
]);

export const salesforceConnectionFormSchema = z.discriminatedUnion("method", [
  genericAppConnectionFieldsSchema.extend({
    app: z.literal(AppConnection.Salesforce),
    method: z.literal(SalesforceConnectionMethod.ClientCredentials),
    credentials: z.object({
      instanceUrl: z.string().trim().min(1, "实例地址为必填项"),
      consumerKey: z.string().trim().min(1, "Consumer Key 为必填项"),
      consumerSecret: z.string().trim().min(1, "Consumer Secret 为必填项")
    })
  })
]);

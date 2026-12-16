import { z } from "zod";

import { isIPv4, isIPv6 } from "@app/helpers/ip";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { OnePassConnectionMethod } from "@app/hooks/api/appConnections/types/1password-connection";
import { Auth0ConnectionMethod } from "@app/hooks/api/appConnections/types/auth0-connection";
import {
  DigiCertConnectionMethod,
  DigiCertRegion
} from "@app/hooks/api/appConnections/types/digicert-connection";
import { DNSMadeEasyConnectionMethod } from "@app/hooks/api/appConnections/types/dns-made-easy-connection";
import { DopplerConnectionMethod } from "@app/hooks/api/appConnections/types/doppler-connection";
import { ExternalInfisicalConnectionMethod } from "@app/hooks/api/appConnections/types/external-infisical-connection";
import { F5BigIpConnectionMethod } from "@app/hooks/api/appConnections/types/f5-big-ip-connection";
import { GoDaddyConnectionMethod } from "@app/hooks/api/appConnections/types/godaddy-connection";
import { ImpervaConnectionMethod } from "@app/hooks/api/appConnections/types/imperva-connection";
import { KempLoadMasterConnectionMethod } from "@app/hooks/api/appConnections/types/kemp-loadmaster-connection";
import { KubernetesConnectionMethod } from "@app/hooks/api/appConnections/types/kubernetes-connection";
import { NetScalerConnectionMethod } from "@app/hooks/api/appConnections/types/netscaler-connection";
import { NutanixPrismCentralConnectionMethod } from "@app/hooks/api/appConnections/types/nutanix-prism-central-connection";
import { OktaConnectionMethod } from "@app/hooks/api/appConnections/types/okta-connection";
import { PaloAltoNetworksConnectionMethod } from "@app/hooks/api/appConnections/types/palo-alto-networks-connection";
import { PortainerConnectionMethod } from "@app/hooks/api/appConnections/types/portainer-connection";
import { RedfishConnectionMethod } from "@app/hooks/api/appConnections/types/redfish-connection";
import {
  UltraDNSConnectionMethod,
  UltraDNSEnvironment
} from "@app/hooks/api/appConnections/types/ultradns-connection";
import {
  VenafiConnectionMethod,
  VenafiRegion
} from "@app/hooks/api/appConnections/types/venafi-connection";
import { VenafiTppConnectionMethod } from "@app/hooks/api/appConnections/types/venafi-tpp-connection";
import { ZabbixConnectionMethod } from "@app/hooks/api/appConnections/types/zabbix-connection";
import { ZeroSslConnectionMethod } from "@app/hooks/api/appConnections/types/zerossl-connection";

import { genericAppConnectionFieldsSchema } from "./base";

const f5BigIpRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.F5BigIp)
});

export const f5BigIpConnectionFormSchema = z.discriminatedUnion("method", [
  f5BigIpRootSchema.extend({
    method: z.literal(F5BigIpConnectionMethod.BasicAuth),
    credentials: z.object({
      hostname: z
        .string()
        .trim()
        .min(1, "主机名为必填项")
        .max(512, "主机名不能超过 512 个字符"),
      port: z
        .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .trim()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const netScalerRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.NetScaler)
});

export const netScalerConnectionFormSchema = z.discriminatedUnion("method", [
  netScalerRootSchema.extend({
    method: z.literal(NetScalerConnectionMethod.BasicAuth),
    credentials: z.object({
      hostname: z
        .string()
        .trim()
        .min(1, "主机名为必填项")
        .max(512, "主机名不能超过 512 个字符"),
      port: z
        .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .trim()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const paloAltoNetworksRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.PaloAltoNetworks)
});

export const paloAltoNetworksConnectionFormSchema = z.discriminatedUnion("method", [
  paloAltoNetworksRootSchema.extend({
    method: z.literal(PaloAltoNetworksConnectionMethod.BasicAuth),
    credentials: z.object({
      hostname: z
        .string()
        .trim()
        .min(1, "主机名为必填项")
        .max(512, "主机名不能超过 512 个字符")
        .refine((val) => !val.includes("/") && !val.includes("@") && !val.includes("?"), {
          message: "主机名不能包含 /、@ 或 ? 字符"
        }),
      port: z
        .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const kempLoadMasterRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.KempLoadMaster)
});

export const kempLoadMasterConnectionFormSchema = z.discriminatedUnion("method", [
  kempLoadMasterRootSchema.extend({
    method: z.literal(KempLoadMasterConnectionMethod.BasicAuth),
    credentials: z.object({
      hostname: z
        .string()
        .trim()
        .min(1, "主机名为必填项")
        .max(512, "主机名不能超过 512 个字符"),
      port: z
        .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .trim()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const impervaRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Imperva)
});

export const impervaConnectionFormSchema = z.discriminatedUnion("method", [
  impervaRootSchema.extend({
    method: z.literal(ImpervaConnectionMethod.ApiKey),
    credentials: z.object({
      apiId: z
        .string()
        .trim()
        .min(1, "API ID 为必填项")
        .max(256, "API ID 长度不能超过 256 个字符")
        .regex(/^[\x21-\x7e]+$/, "API ID 不能包含空格或换行符"),
      apiKey: z
        .string()
        .trim()
        .min(1, "API 密钥为必填项")
        .max(512, "API 密钥不能超过 512 个字符")
        .regex(/^[\x21-\x7e]+$/, "API 密钥不能包含空格或换行符"),
      accountId: z
        .string()
        .trim()
        .max(32, "账户 ID 长度不能超过 32 个字符")
        .regex(/^[0-9]*$/, "账户 ID 必须为数字")
        .optional()
        .transform((value) => value || undefined)
    })
  })
]);

const isValidHostname = (value: string) =>
  value.length <= 253 &&
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(
    value
  );

const redfishRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Redfish)
});

export const redfishConnectionFormSchema = z.discriminatedUnion("method", [
  redfishRootSchema.extend({
    method: z.literal(RedfishConnectionMethod.BasicAuth),
    credentials: z.object({
      hostname: z
        .string()
        .trim()
        .min(1, "主机名为必填项")
        .max(512, "主机名不能超过 512 个字符")
        .refine(
          (val) => isValidHostname(val) || isIPv4(val) || (isIPv6(val) && !val.includes("%")),
          {
            message: "输入主机名或 IP 地址，不包含协议头、端口、括号或路径"
          }
        ),
      port: z
        .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
      username: z
        .string()
        .trim()
        .min(1, "用户名为必填项")
        .max(256, "用户名不能超过 256 个字符"),
      password: z
        .string()
        .min(1, "密码为必填项")
        .max(512, "密码不能超过 512 个字符"),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .transform((value) => value || undefined)
        .optional()
    })
  })
]);

const nutanixPrismCentralRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.NutanixPrismCentral)
});

const nutanixPrismCentralCredentialsBase = z.object({
  hostname: z
    .string()
    .trim()
    .min(1, "主机名为必填项")
    .max(512, "主机名不能超过 512 个字符")
    .refine(
      (val) =>
        !val.includes("/") &&
        !val.includes("@") &&
        !val.includes("?") &&
        !val.includes(":") &&
        !val.includes("#"),
      { message: "主机名不能包含 /、@、?、: 或 # 字符" }
    ),
  port: z
    .union([z.coerce.number().int().min(1).max(65535), z.literal("")])
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
  sslRejectUnauthorized: z.boolean(),
  sslCertificate: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .optional()
});

export const nutanixPrismCentralConnectionFormSchema = z.discriminatedUnion("method", [
  nutanixPrismCentralRootSchema.extend({
    method: z.literal(NutanixPrismCentralConnectionMethod.ApiKey),
    credentials: nutanixPrismCentralCredentialsBase.extend({
      apiKey: z
        .string()
        .trim()
        .regex(/^[0-9a-f]{32}$/, "API 密钥必须是 32 位小写十六进制字符串")
    })
  }),
  nutanixPrismCentralRootSchema.extend({
    method: z.literal(NutanixPrismCentralConnectionMethod.BasicAuth),
    credentials: nutanixPrismCentralCredentialsBase.extend({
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

const portainerRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Portainer)
});

export const portainerConnectionFormSchema = z.discriminatedUnion("method", [
  portainerRootSchema.extend({
    method: z.literal(PortainerConnectionMethod.ApiToken),
    credentials: z.object({
      instanceUrl: z
        .string()
        .trim()
        .url("无效的实例 URL")
        .min(1, "实例地址为必填项")
        .max(255),
      apiToken: z.string().trim().min(1, "API 令牌为必填项").max(255)
    })
  })
]);

const venafiTppRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.VenafiTpp)
});

export const venafiTppConnectionFormSchema = z.discriminatedUnion("method", [
  venafiTppRootSchema.extend({
    method: z.literal(VenafiTppConnectionMethod.OAuth),
    credentials: z.object({
      tppUrl: z
        .string()
        .trim()
        .min(1, "TPP URL 为必填项")
        .refine((value) => value.startsWith("https://"), "TPP URL 必须使用 HTTPS"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项")
    })
  })
]);

const venafiRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Venafi)
});

export const venafiConnectionFormSchema = z.discriminatedUnion("method", [
  venafiRootSchema.extend({
    method: z.literal(VenafiConnectionMethod.ApiKey),
    credentials: z.object({
      apiKey: z.string().trim().min(1, "API 密钥为必填项"),
      region: z.nativeEnum(VenafiRegion)
    })
  })
]);

const digiCertRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.DigiCert)
});

export const digiCertConnectionFormSchema = z.discriminatedUnion("method", [
  digiCertRootSchema.extend({
    method: z.literal(DigiCertConnectionMethod.ApiKey),
    credentials: z.object({
      apiKey: z.string().trim().min(1, "API 密钥为必填项"),
      region: z.nativeEnum(DigiCertRegion)
    })
  })
]);

const dnsMadeEasyRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.DNSMadeEasy)
});

export const dnsMadeEasyConnectionFormSchema = z.discriminatedUnion("method", [
  dnsMadeEasyRootSchema.extend({
    method: z.literal(DNSMadeEasyConnectionMethod.APIKeySecret),
    credentials: z.object({
      apiKey: z.string().trim().min(1, "API 密钥为必填项"),
      secretKey: z.string().trim().min(1, "密钥为必填项")
    })
  })
]);

const ultraDnsRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.UltraDNS)
});

export const ultraDnsConnectionFormSchema = z.discriminatedUnion("method", [
  ultraDnsRootSchema.extend({
    method: z.literal(UltraDNSConnectionMethod.UsernamePassword),
    credentials: z.object({
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项"),
      environment: z.nativeEnum(UltraDNSEnvironment)
    })
  })
]);

const goDaddyRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GoDaddy)
});

export const goDaddyConnectionFormSchema = z.discriminatedUnion("method", [
  goDaddyRootSchema.extend({
    method: z.literal(GoDaddyConnectionMethod.ApiKey),
    credentials: z.object({
      apiKey: z.string().trim().min(1, "API 密钥为必填项"),
      apiSecret: z.string().trim().min(1, "API 密钥为必填项")
    })
  })
]);

const zeroSslRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.ZeroSSL)
});

export const zeroSslConnectionFormSchema = z.discriminatedUnion("method", [
  zeroSslRootSchema.extend({
    method: z.literal(ZeroSslConnectionMethod.ApiKey),
    credentials: z.object({
      apiKey: z
        .string()
        .trim()
        .min(1, "API 访问密钥为必填项")
        .max(255, "API 访问密钥长度不能超过 255 个字符")
    })
  })
]);

const zabbixRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Zabbix)
});

export const zabbixConnectionFormSchema = z.discriminatedUnion("method", [
  zabbixRootSchema.extend({
    method: z.literal(ZabbixConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 令牌为必填项"),
      instanceUrl: z.string().trim().url("无效的实例 URL")
    })
  })
]);

const oktaRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Okta)
});

export const oktaConnectionFormSchema = z.discriminatedUnion("method", [
  oktaRootSchema.extend({
    method: z.literal(OktaConnectionMethod.ApiToken),
    credentials: z.object({
      instanceUrl: z
        .string()
        .trim()
        .url("无效的实例 URL")
        .min(1, "实例地址为必填项")
        .max(255),
      apiToken: z
        .string()
        .trim()
        .min(1, "API 令牌为必填项")
        .regex(/^00[a-zA-Z0-9_-]{40}$/, "无效的 Okta API 令牌格式")
    })
  })
]);

const auth0RootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Auth0)
});

export const auth0ConnectionFormSchema = z.discriminatedUnion("method", [
  auth0RootSchema.extend({
    method: z.literal(Auth0ConnectionMethod.ClientCredentials),
    credentials: z.object({
      domain: z.string().trim().min(1, "域名为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
      audience: z.string().url().trim().min(1, "受众 (Audience) 为必填项")
    })
  })
]);

const externalInfisicalRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.ExternalInfisical)
});

export const externalInfisicalConnectionFormSchema = z.discriminatedUnion("method", [
  externalInfisicalRootSchema.extend({
    method: z.literal(ExternalInfisicalConnectionMethod.MachineIdentityUniversalAuth),
    credentials: z.object({
      instanceUrl: z.string().trim().url("必须是有效的 URL").min(1, "实例 URL 为必填项"),
      machineIdentityClientId: z
        .string()
        .trim()
        .uuid("必须是有效的 UUID")
        .min(1, "客户端 ID 为必填项"),
      machineIdentityClientSecret: z.string().trim().min(1, "客户端密钥为必填项")
    })
  })
]);

const dopplerRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Doppler)
});

export const dopplerConnectionFormSchema = z.discriminatedUnion("method", [
  dopplerRootSchema.extend({
    method: z.literal(DopplerConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 令牌为必填项")
    })
  })
]);

const onePassRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.OnePass)
});

export const onePassConnectionFormSchema = z.discriminatedUnion("method", [
  onePassRootSchema.extend({
    method: z.literal(OnePassConnectionMethod.ApiToken),
    credentials: z.object({
      apiToken: z.string().trim().min(1, "API 令牌为必填项"),
      instanceUrl: z.string().trim().url("无效的 Connect Server 实例 URL")
    })
  })
]);

export const KUBERNETES_CLUSTER_URL_EXAMPLE = "https://k8s.example.com:6443";

const kubernetesClusterUrlSchema = z
  .string()
  .trim()
  .min(1, "必须填写集群 URL")
  .max(2048)
  .superRefine((value, ctx) => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Cluster URL must be a valid URL, for example ${KUBERNETES_CLUSTER_URL_EXAMPLE}`
      });
      return;
    }
    if (parsed.protocol !== "https:") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cluster URL must start with https://"
      });
      return;
    }
    if (parsed.username || parsed.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cluster URL cannot contain a username or password"
      });
      return;
    }
    if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Cluster URL cannot contain a path or query. Enter only the API server address, for example ${KUBERNETES_CLUSTER_URL_EXAMPLE}`
      });
    }
  });

const kubernetesRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Kubernetes)
});

export const kubernetesConnectionBaseFormSchema = z.discriminatedUnion("method", [
  kubernetesRootSchema.extend({
    method: z.literal(KubernetesConnectionMethod.GatewayServiceAccount),
    credentials: z.object({})
  }),
  kubernetesRootSchema.extend({
    method: z.literal(KubernetesConnectionMethod.ServiceAccountToken),
    credentials: z.object({
      url: kubernetesClusterUrlSchema,
      token: z.string().trim().min(1, "服务账户令牌为必填项").max(8192),
      sslRejectUnauthorized: z.boolean(),
      sslCertificate: z
        .string()
        .trim()
        .max(16384)
        .refine(
          (value) => !value || value.includes("-----BEGIN CERTIFICATE-----"),
          "CA 证书必须为 PEM 格式"
        )
        .refine(
          (value) =>
            !value ||
            value
              .split("-----BEGIN ")
              .slice(1)
              .every((block) => block.startsWith("CERTIFICATE-----")),
          "CA 证书只能包含证书内容。请从中移除私钥或其他任何块。"
        )
        .optional()
        .transform((value) => value || undefined)
    })
  })
]);

export const kubernetesConnectionFormSchema = kubernetesConnectionBaseFormSchema.superRefine(
  (data, ctx) => {
    if (!data.gatewayId && !data.gatewayPoolId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          data.method === KubernetesConnectionMethod.GatewayServiceAccount
            ? "Select the gateway that runs inside the cluster"
            : "Select a gateway that can reach the cluster's API server",
        path: ["gatewayId"]
      });
    }
  }
);

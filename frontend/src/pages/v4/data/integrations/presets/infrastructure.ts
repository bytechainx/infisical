import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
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
  VENAFI_REGION_LABELS,
  VenafiConnectionMethod,
  VenafiRegion
} from "@app/hooks/api/appConnections/types/venafi-connection";
import { VenafiTppConnectionMethod } from "@app/hooks/api/appConnections/types/venafi-tpp-connection";
import { ZabbixConnectionMethod } from "@app/hooks/api/appConnections/types/zabbix-connection";
import { ZeroSslConnectionMethod } from "@app/hooks/api/appConnections/types/zerossl-connection";
import {
  auth0ConnectionFormSchema,
  digiCertConnectionFormSchema,
  dnsMadeEasyConnectionFormSchema,
  dopplerConnectionFormSchema,
  externalInfisicalConnectionFormSchema,
  f5BigIpConnectionFormSchema,
  goDaddyConnectionFormSchema,
  zeroSslConnectionFormSchema,
  redfishConnectionFormSchema,
  impervaConnectionFormSchema,
  kempLoadMasterConnectionFormSchema,
  KUBERNETES_CLUSTER_URL_EXAMPLE,
  kubernetesConnectionBaseFormSchema,
  netScalerConnectionFormSchema,
  nutanixPrismCentralConnectionFormSchema,
  oktaConnectionFormSchema,
  onePassConnectionFormSchema,
  paloAltoNetworksConnectionFormSchema,
  portainerConnectionFormSchema,
  ultraDnsConnectionFormSchema,
  venafiConnectionFormSchema,
  venafiTppConnectionFormSchema,
  zabbixConnectionFormSchema
} from "@app/lib/schemas/app-connections";
import type {
  AppConnectionFieldPreset,
  AppConnectionPreset
} from "@app/pages/v4/components/app-connection-form";

import { methodLabel } from "./shared";

const gatewayValues = { gatewayId: null, gatewayPoolId: null };

const sslFields: AppConnectionFieldPreset[] = [
  {
    name: "credentials.sslCertificate",
    label: "CA 证书",
    kind: "textarea",
    optional: true,
    placeholder: "-----BEGIN CERTIFICATE-----"
  },
  {
    name: "credentials.sslRejectUnauthorized",
    label: "拒绝未授权证书",
    kind: "switch",
    description: "对于自签名证书请关闭此项，或提供 CA 证书。"
  }
];

const portField: AppConnectionFieldPreset = {
  name: "credentials.port",
  label: "端口",
  kind: "number",
  optional: true
};

export const INFRASTRUCTURE_PRESETS: Partial<Record<AppConnection, AppConnectionPreset>> = {
  [AppConnection.Kubernetes]: {
    app: AppConnection.Kubernetes,
    name: APP_CONNECTION_MAP[AppConnection.Kubernetes].name,
    schema: kubernetesConnectionBaseFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: KubernetesConnectionMethod.GatewayServiceAccount,
        label: methodLabel(KubernetesConnectionMethod.GatewayServiceAccount),
        description:
          "Infisical 作为运行在集群内部的网关服务账户进行身份验证。不会存储任何凭据。",
        credentials: {},
        fields: []
      },
      {
        value: KubernetesConnectionMethod.ServiceAccountToken,
        label: methodLabel(KubernetesConnectionMethod.ServiceAccountToken),
        description:
          "Infisical 使用集群 URL 和服务账户的令牌进行身份验证。",
        credentials: { url: "", token: "", sslRejectUnauthorized: true, sslCertificate: "" },
        fields: [
          {
            name: "credentials.url",
            label: "集群 URL",
            mono: true,
            placeholder: KUBERNETES_CLUSTER_URL_EXAMPLE,
            description: "集群 API 服务器的地址。"
          },
          { name: "credentials.token", label: "服务账户令牌", kind: "secret" },
          {
            name: "credentials.sslRejectUnauthorized",
            label: "验证 TLS 证书",
            kind: "switch",
            description:
              "仅当 API 服务器提供有效且受信任的证书时，Infisical 才会连接。"
          },
          {
            name: "credentials.sslCertificate",
            label: "CA 证书",
            kind: "textarea",
            optional: true,
            placeholder: "-----BEGIN CERTIFICATE-----",
            description:
              "如果 API 服务器的证书由私有 CA 颁发，请填写集群的 CA 证书。留空则使用系统信任库。"
          }
        ]
      }
    ]
  },
  [AppConnection.F5BigIp]: {
    app: AppConnection.F5BigIp,
    name: APP_CONNECTION_MAP[AppConnection.F5BigIp].name,
    schema: f5BigIpConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: F5BigIpConnectionMethod.BasicAuth,
        label: methodLabel(F5BigIpConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          port: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "bigip.example.com"
          },
          { ...portField, placeholder: "443" },
          { name: "credentials.username", label: "用户名", mono: true, placeholder: "admin" },
          { name: "credentials.password", label: "密码", kind: "secret" },
          ...sslFields
        ]
      }
    ]
  },
  [AppConnection.NetScaler]: {
    app: AppConnection.NetScaler,
    name: APP_CONNECTION_MAP[AppConnection.NetScaler].name,
    schema: netScalerConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: NetScalerConnectionMethod.BasicAuth,
        label: methodLabel(NetScalerConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          port: "",
          username: "",
          password: "",
          sslRejectUnauthorized: false,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "ns.example.com"
          },
          { ...portField, placeholder: "443" },
          { name: "credentials.username", label: "用户名", mono: true, placeholder: "nsroot" },
          { name: "credentials.password", label: "密码", kind: "secret" },
          ...sslFields
        ]
      }
    ]
  },
  [AppConnection.PaloAltoNetworks]: {
    app: AppConnection.PaloAltoNetworks,
    name: APP_CONNECTION_MAP[AppConnection.PaloAltoNetworks].name,
    schema: paloAltoNetworksConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: PaloAltoNetworksConnectionMethod.BasicAuth,
        label: methodLabel(PaloAltoNetworksConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "firewall.example.com",
            description: "防火墙或 Panorama 的管理界面。"
          },
          {
            ...portField,
            placeholder: "443",
            description: "管理接口的 HTTPS 端口，默认为 443。"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "admin",
            description:
              "具有配置、操作请求、提交和导入 XML API 访问权限的 PAN-OS 管理员。请使用专用于 Infisical 的账户。"
          },
          {
            name: "credentials.password",
            label: "密码",
            kind: "secret"
          },
          sslFields[0],
          {
            ...sslFields[1],
            description:
              "开启时，仅当管理接口提供受信任证书时，Infisical 才会连接。PAN-OS 默认使用自签名证书，因此请在上方添加其 CA 证书或关闭此选项。"
          }
        ]
      }
    ]
  },
  [AppConnection.KempLoadMaster]: {
    app: AppConnection.KempLoadMaster,
    name: APP_CONNECTION_MAP[AppConnection.KempLoadMaster].name,
    schema: kempLoadMasterConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: KempLoadMasterConnectionMethod.BasicAuth,
        label: methodLabel(KempLoadMasterConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          port: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "lm.example.com"
          },
          { ...portField, placeholder: "8443" },
          { name: "credentials.username", label: "用户名", mono: true, placeholder: "bal" },
          { name: "credentials.password", label: "密码", kind: "secret" },
          ...sslFields
        ]
      }
    ]
  },
  [AppConnection.Imperva]: {
    app: AppConnection.Imperva,
    name: APP_CONNECTION_MAP[AppConnection.Imperva].name,
    schema: impervaConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: ImpervaConnectionMethod.ApiKey,
        label: methodLabel(ImpervaConnectionMethod.ApiKey),
        credentials: { apiId: "", apiKey: "", accountId: "" },
        fields: [
          {
            name: "credentials.apiId",
            label: "API ID",
            mono: true,
            placeholder: "12345",
            description:
              "可在 Imperva Cloud Security 控制台的 Account Management > User Management > My Profile 下找到。"
          },
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            kind: "secret",
            description:
              "Imperva 创建密钥时默认处于禁用状态，因此创建后请开启该密钥。其角色还需要 Manage SSL Certificates 权限。"
          },
          {
            name: "credentials.accountId",
            label: "账户 ID",
            mono: true,
            optional: true,
            placeholder: "678901",
            description:
              "设置此项以管理属于子账户的网站。默认为 API 密钥所属的账户。"
          }
        ]
      }
    ]
  },
  [AppConnection.Redfish]: {
    app: AppConnection.Redfish,
    name: APP_CONNECTION_MAP[AppConnection.Redfish].name,
    schema: redfishConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: RedfishConnectionMethod.BasicAuth,
        label: methodLabel(RedfishConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          port: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "bmc.example.com"
          },
          { ...portField, placeholder: "443" },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "管理员"
          },
          { name: "credentials.password", label: "密码", kind: "secret" },
          ...sslFields
        ]
      }
    ]
  },
  [AppConnection.NutanixPrismCentral]: {
    app: AppConnection.NutanixPrismCentral,
    name: APP_CONNECTION_MAP[AppConnection.NutanixPrismCentral].name,
    schema: nutanixPrismCentralConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: NutanixPrismCentralConnectionMethod.BasicAuth,
        label: methodLabel(NutanixPrismCentralConnectionMethod.BasicAuth),
        credentials: {
          hostname: "",
          port: "",
          username: "",
          password: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "prism.example.com"
          },
          { ...portField, placeholder: "9440" },
          { name: "credentials.username", label: "用户名", mono: true, placeholder: "admin" },
          { name: "credentials.password", label: "密码", kind: "secret" },
          ...sslFields
        ]
      },
      {
        value: NutanixPrismCentralConnectionMethod.ApiKey,
        label: methodLabel(NutanixPrismCentralConnectionMethod.ApiKey),
        credentials: {
          hostname: "",
          port: "",
          apiKey: "",
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          {
            name: "credentials.hostname",
            label: "主机名",
            mono: true,
            placeholder: "prism.example.com"
          },
          { ...portField, placeholder: "9440" },
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            kind: "secret",
            description:
              "具备 SSL 证书管理权限的 Nutanix API 密钥，格式为 32 位小写十六进制字符串。"
          },
          ...sslFields
        ]
      }
    ]
  },
  [AppConnection.Portainer]: {
    app: AppConnection.Portainer,
    name: APP_CONNECTION_MAP[AppConnection.Portainer].name,
    schema: portainerConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: PortainerConnectionMethod.ApiToken,
        label: methodLabel(PortainerConnectionMethod.ApiToken),
        credentials: { instanceUrl: "", apiToken: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://portainer.example.com"
          },
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.VenafiTpp]: {
    app: AppConnection.VenafiTpp,
    name: APP_CONNECTION_MAP[AppConnection.VenafiTpp].name,
    schema: venafiTppConnectionFormSchema,
    values: gatewayValues,
    methods: [
      {
        value: VenafiTppConnectionMethod.OAuth,
        label: methodLabel(VenafiTppConnectionMethod.OAuth),
        credentials: { tppUrl: "", clientId: "", username: "", password: "" },
        fields: [
          {
            name: "credentials.tppUrl",
            label: "TPP URL",
            mono: true,
            placeholder: "https://tpp.example.com"
          },
          {
            name: "credentials.clientId",
            label: "客户端 ID",
            mono: true,
            placeholder: "my-infisical-integration",
            description: "在 Venafi TPP API 集成中注册的 OAuth 客户端 ID。"
          },
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "admin@domain.com"
          },
          { name: "credentials.password", label: "密码", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Venafi]: {
    app: AppConnection.Venafi,
    name: APP_CONNECTION_MAP[AppConnection.Venafi].name,
    schema: venafiConnectionFormSchema,
    methods: [
      {
        value: VenafiConnectionMethod.ApiKey,
        label: methodLabel(VenafiConnectionMethod.ApiKey),
        credentials: { region: VenafiRegion.US, apiKey: "" },
        fields: [
          {
            name: "credentials.region",
            label: "区域",
            kind: "select",
            options: Object.values(VenafiRegion).map((region) => ({
              value: region,
              label: VENAFI_REGION_LABELS[region]
            }))
          },
          { name: "credentials.apiKey", label: "API 密钥", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.DigiCert]: {
    app: AppConnection.DigiCert,
    name: APP_CONNECTION_MAP[AppConnection.DigiCert].name,
    schema: digiCertConnectionFormSchema,
    methods: [
      {
        value: DigiCertConnectionMethod.ApiKey,
        label: methodLabel(DigiCertConnectionMethod.ApiKey),
        credentials: { region: DigiCertRegion.US, apiKey: "" },
        fields: [
          {
            name: "credentials.region",
            label: "CertCentral 区域",
            kind: "select",
            description:
              "颁发您 API 密钥的 CertCentral 租户。美国（US）和欧盟（EU）密钥不可跨区域使用。",
            options: [
              { value: DigiCertRegion.US, label: "美国" },
              { value: DigiCertRegion.EU, label: "欧盟" }
            ]
          },
          {
            name: "credentials.apiKey",
            label: "CertCentral API 密钥",
            kind: "secret",
            description: "在 CertCentral 的 Automation > API Keys 下生成一个。"
          }
        ]
      }
    ]
  },
  [AppConnection.DNSMadeEasy]: {
    app: AppConnection.DNSMadeEasy,
    name: APP_CONNECTION_MAP[AppConnection.DNSMadeEasy].name,
    schema: dnsMadeEasyConnectionFormSchema,
    methods: [
      {
        value: DNSMadeEasyConnectionMethod.APIKeySecret,
        label: methodLabel(DNSMadeEasyConnectionMethod.APIKeySecret),
        credentials: { apiKey: "", secretKey: "" },
        fields: [
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            mono: true,
            placeholder: "af1b628f-3272-46aa-9cde-837d0c59155d"
          },
          { name: "credentials.secretKey", label: "密钥", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.UltraDNS]: {
    app: AppConnection.UltraDNS,
    name: APP_CONNECTION_MAP[AppConnection.UltraDNS].name,
    schema: ultraDnsConnectionFormSchema,
    methods: [
      {
        value: UltraDNSConnectionMethod.UsernamePassword,
        label: methodLabel(UltraDNSConnectionMethod.UsernamePassword),
        credentials: {
          username: "",
          password: "",
          environment: UltraDNSEnvironment.Production
        },
        fields: [
          {
            name: "credentials.username",
            label: "用户名",
            mono: true,
            placeholder: "infisical-api",
            description:
              "UltraDNS 会阻止开启了移动双因素认证的用户进行 API 访问，因此请使用未开启该功能的用户。"
          },
          { name: "credentials.password", label: "密码", kind: "secret" },
          {
            name: "credentials.environment",
            label: "环境",
            kind: "select",
            description:
              "要连接的 UltraDNS API。选择“测试”以连接 UltraDNS 客户测试环境，该环境拥有独立的账户与区域。",
            options: [
              { value: UltraDNSEnvironment.Production, label: "生产" },
              { value: UltraDNSEnvironment.Test, label: "测试" }
            ]
          }
        ]
      }
    ]
  },
  [AppConnection.GoDaddy]: {
    app: AppConnection.GoDaddy,
    name: APP_CONNECTION_MAP[AppConnection.GoDaddy].name,
    schema: goDaddyConnectionFormSchema,
    methods: [
      {
        value: GoDaddyConnectionMethod.ApiKey,
        label: methodLabel(GoDaddyConnectionMethod.ApiKey),
        credentials: { apiKey: "", apiSecret: "" },
        fields: [
          {
            name: "credentials.apiKey",
            label: "API 密钥",
            mono: true,
            description: "在 developer.godaddy.com 的 Keys 下生成 Key 和密钥。"
          },
          { name: "credentials.apiSecret", label: "API 密钥", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.ZeroSSL]: {
    app: AppConnection.ZeroSSL,
    name: APP_CONNECTION_MAP[AppConnection.ZeroSSL].name,
    schema: zeroSslConnectionFormSchema,
    methods: [
      {
        value: ZeroSslConnectionMethod.ApiKey,
        label: methodLabel(ZeroSslConnectionMethod.ApiKey),
        credentials: { apiKey: "" },
        fields: [
          {
            name: "credentials.apiKey",
            label: "API 访问密钥",
            kind: "secret",
            description: "在您的 ZeroSSL 控制台的 Developer 下找到您的 API 访问密钥。"
          }
        ]
      }
    ]
  },
  [AppConnection.Zabbix]: {
    app: AppConnection.Zabbix,
    name: APP_CONNECTION_MAP[AppConnection.Zabbix].name,
    schema: zabbixConnectionFormSchema,
    methods: [
      {
        value: ZabbixConnectionMethod.ApiToken,
        label: methodLabel(ZabbixConnectionMethod.ApiToken),
        credentials: { apiToken: "", instanceUrl: "" },
        fields: [
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" },
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://zabbix.example.com"
          }
        ]
      }
    ]
  },
  [AppConnection.Okta]: {
    app: AppConnection.Okta,
    name: APP_CONNECTION_MAP[AppConnection.Okta].name,
    schema: oktaConnectionFormSchema,
    methods: [
      {
        value: OktaConnectionMethod.ApiToken,
        label: methodLabel(OktaConnectionMethod.ApiToken),
        credentials: { instanceUrl: "", apiToken: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://example.okta.com"
          },
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Auth0]: {
    app: AppConnection.Auth0,
    name: APP_CONNECTION_MAP[AppConnection.Auth0].name,
    schema: auth0ConnectionFormSchema,
    methods: [
      {
        value: Auth0ConnectionMethod.ClientCredentials,
        label: methodLabel(Auth0ConnectionMethod.ClientCredentials),
        credentials: { domain: "", clientId: "", clientSecret: "", audience: "" },
        fields: [
          {
            name: "credentials.domain",
            label: "域名",
            mono: true,
            placeholder: "tenant.us.auth0.com"
          },
          { name: "credentials.clientId", label: "客户端 ID", mono: true },
          { name: "credentials.clientSecret", label: "客户端密钥", kind: "secret" },
          {
            name: "credentials.audience",
            label: "受众",
            mono: true,
            description: "您的 Auth0 API 的标识符（URL 格式）。"
          }
        ]
      }
    ]
  },
  [AppConnection.ExternalInfisical]: {
    app: AppConnection.ExternalInfisical,
    name: APP_CONNECTION_MAP[AppConnection.ExternalInfisical].name,
    schema: externalInfisicalConnectionFormSchema,
    methods: [
      {
        value: ExternalInfisicalConnectionMethod.MachineIdentityUniversalAuth,
        label: methodLabel(ExternalInfisicalConnectionMethod.MachineIdentityUniversalAuth),
        credentials: {
          instanceUrl: "",
          machineIdentityClientId: "",
          machineIdentityClientSecret: ""
        },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            placeholder: "https://app.infisical.com"
          },
          {
            name: "credentials.machineIdentityClientId",
            label: "机器身份客户端 ID",
            mono: true,
            description:
              "在外部 Infisical 实例上配置了通用认证（Universal Auth）的机器身份的客户端 ID。"
          },
          {
            name: "credentials.machineIdentityClientSecret",
            label: "机器身份客户端密钥",
            kind: "secret"
          }
        ]
      }
    ]
  },
  [AppConnection.Doppler]: {
    app: AppConnection.Doppler,
    name: APP_CONNECTION_MAP[AppConnection.Doppler].name,
    schema: dopplerConnectionFormSchema,
    methods: [
      {
        value: DopplerConnectionMethod.ApiToken,
        label: methodLabel(DopplerConnectionMethod.ApiToken),
        credentials: { apiToken: "" },
        fields: [{ name: "credentials.apiToken", label: "API 令牌", kind: "secret" }]
      }
    ]
  },
  [AppConnection.OnePass]: {
    app: AppConnection.OnePass,
    name: APP_CONNECTION_MAP[AppConnection.OnePass].name,
    schema: onePassConnectionFormSchema,
    methods: [
      {
        value: OnePassConnectionMethod.ApiToken,
        label: methodLabel(OnePassConnectionMethod.ApiToken),
        credentials: { instanceUrl: "", apiToken: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "连接服务器 URL",
            mono: true,
            placeholder: "https://1pass.example.com"
          },
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" }
        ]
      }
    ]
  }
};

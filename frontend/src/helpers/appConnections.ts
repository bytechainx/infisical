import { useRouterState } from "@tanstack/react-router";
import {
  BlocksIcon,
  FileBadgeIcon,
  GithubIcon,
  IdCardIcon,
  KeyRoundIcon,
  LinkIcon,
  LockIcon,
  LucideIcon,
  RadarIcon,
  ServerIcon,
  UserIcon
} from "lucide-react";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  Auth0ConnectionMethod,
  AwsConnectionMethod,
  AzureADCSConnectionMethod,
  AzureAppConfigurationConnectionMethod,
  AzureClientSecretsConnectionMethod,
  AzureDevOpsConnectionMethod,
  AzureKeyVaultConnectionMethod,
  CamundaConnectionMethod,
  CloudflareConnectionMethod,
  DatabricksConnectionMethod,
  DaytonaConnectionMethod,
  DbtConnectionMethod,
  DevinConnectionMethod,
  SentinelOneConnectionMethod,
  FlyioConnectionMethod,
  GcpConnectionMethod,
  GitHubConnectionMethod,
  GitHubRadarConnectionMethod,
  GitHubIacConnectionMethod,
  GitLabConnectionMethod,
  HCVaultConnectionMethod,
  HumanitecConnectionMethod,
  LdapConnectionMethod,
  MongoDBConnectionMethod,
  MsSqlConnectionMethod,
  MySqlConnectionMethod,
  OctopusDeployConnectionMethod,
  OktaConnectionMethod,
  OnePassConnectionMethod,
  OracleDBConnectionMethod,
  PostgresConnectionMethod,
  QoveryConnectionMethod,
  RedisConnectionMethod,
  TAppConnection,
  TeamCityConnectionMethod,
  TerraformCloudConnectionMethod,
  VercelConnectionMethod,
  WindmillConnectionMethod,
  ZabbixConnectionMethod
} from "@app/hooks/api/appConnections/types";
import { AdcsConnectionMethod } from "@app/hooks/api/appConnections/types/adcs-connection";
import { AnthropicConnectionMethod } from "@app/hooks/api/appConnections/types/anthropic-connection";
import { AzureBlobStorageConnectionMethod } from "@app/hooks/api/appConnections/types/azure-blob-storage-connection";
import { AzureDNSConnectionMethod } from "@app/hooks/api/appConnections/types/azure-dns-connection";
import { AzureEntraIdConnectionMethod } from "@app/hooks/api/appConnections/types/azure-entra-id-connection";
import { BitbucketConnectionMethod } from "@app/hooks/api/appConnections/types/bitbucket-connection";
import { BuildkiteConnectionMethod } from "@app/hooks/api/appConnections/types/buildkite-connection";
import { ChecklyConnectionMethod } from "@app/hooks/api/appConnections/types/checkly-connection";
import { ChefConnectionMethod } from "@app/hooks/api/appConnections/types/chef-connection";
import { CircleCIConnectionMethod } from "@app/hooks/api/appConnections/types/circleci-connection";
import { ClickHouseConnectionMethod } from "@app/hooks/api/appConnections/types/clickhouse-connection";
import { Cloud66ConnectionMethod } from "@app/hooks/api/appConnections/types/cloud-66-connection";
import { ConvexConnectionMethod } from "@app/hooks/api/appConnections/types/convex-connection";
import { CoolifyConnectionMethod } from "@app/hooks/api/appConnections/types/coolify-connection";
import { DatadogConnectionMethod } from "@app/hooks/api/appConnections/types/datadog-connection";
import { DigiCertConnectionMethod } from "@app/hooks/api/appConnections/types/digicert-connection";
import { DigitalOceanConnectionMethod } from "@app/hooks/api/appConnections/types/digital-ocean";
import { DNSMadeEasyConnectionMethod } from "@app/hooks/api/appConnections/types/dns-made-easy-connection";
import { DopplerConnectionMethod } from "@app/hooks/api/appConnections/types/doppler-connection";
import { ExternalInfisicalConnectionMethod } from "@app/hooks/api/appConnections/types/external-infisical-connection";
import { F5BigIpConnectionMethod } from "@app/hooks/api/appConnections/types/f5-big-ip-connection";
import { FireworksConnectionMethod } from "@app/hooks/api/appConnections/types/fireworks-connection";
import { GoDaddyConnectionMethod } from "@app/hooks/api/appConnections/types/godaddy-connection";
import { HasuraCloudConnectionMethod } from "@app/hooks/api/appConnections/types/hasura-cloud-connection";
import { HerokuConnectionMethod } from "@app/hooks/api/appConnections/types/heroku-connection";
import { ImpervaConnectionMethod } from "@app/hooks/api/appConnections/types/imperva-connection";
import { IncidentIoConnectionMethod } from "@app/hooks/api/appConnections/types/incident-io-connection";
import { JenkinsConnectionMethod } from "@app/hooks/api/appConnections/types/jenkins-connection";
import { JiraConnectionMethod } from "@app/hooks/api/appConnections/types/jira-connection";
import { KeeperConnectionMethod } from "@app/hooks/api/appConnections/types/keeper-connection";
import { KempLoadMasterConnectionMethod } from "@app/hooks/api/appConnections/types/kemp-loadmaster-connection";
import { KubernetesConnectionMethod } from "@app/hooks/api/appConnections/types/kubernetes-connection";
import { LaravelForgeConnectionMethod } from "@app/hooks/api/appConnections/types/laravel-forge-connection";
import { LinearConnectionMethod } from "@app/hooks/api/appConnections/types/linear-connection";
import { LiteLLMConnectionMethod } from "@app/hooks/api/appConnections/types/litellm-connection";
import { MicrosoftIntuneConnectionMethod } from "@app/hooks/api/appConnections/types/microsoft-intune-connection";
import { NetlifyConnectionMethod } from "@app/hooks/api/appConnections/types/netlify-connection";
import { NetScalerConnectionMethod } from "@app/hooks/api/appConnections/types/netscaler-connection";
import { NorthflankConnectionMethod } from "@app/hooks/api/appConnections/types/northflank-connection";
import { NutanixPrismCentralConnectionMethod } from "@app/hooks/api/appConnections/types/nutanix-prism-central-connection";
import { OCIConnectionMethod } from "@app/hooks/api/appConnections/types/oci-connection";
import { OnaConnectionMethod } from "@app/hooks/api/appConnections/types/ona-connection";
import { OpenAIConnectionMethod } from "@app/hooks/api/appConnections/types/open-ai-connection";
import { OpenRouterConnectionMethod } from "@app/hooks/api/appConnections/types/open-router-connection";
import { OVHConnectionMethod } from "@app/hooks/api/appConnections/types/ovh-connection";
import { PaloAltoNetworksConnectionMethod } from "@app/hooks/api/appConnections/types/palo-alto-networks-connection";
import { PortainerConnectionMethod } from "@app/hooks/api/appConnections/types/portainer-connection";
import { PowerDnsConnectionMethod } from "@app/hooks/api/appConnections/types/powerdns-connection";
import { RailwayConnectionMethod } from "@app/hooks/api/appConnections/types/railway-connection";
import { RedfishConnectionMethod } from "@app/hooks/api/appConnections/types/redfish-connection";
import { RenderConnectionMethod } from "@app/hooks/api/appConnections/types/render-connection";
import { Rfc2136ConnectionMethod } from "@app/hooks/api/appConnections/types/rfc2136-connection";
import { RundeckConnectionMethod } from "@app/hooks/api/appConnections/types/rundeck-connection";
import { S3CompatibleConnectionMethod } from "@app/hooks/api/appConnections/types/s3-compatible-connection";
import { SalesforceConnectionMethod } from "@app/hooks/api/appConnections/types/salesforce-connection";
import { ServiceNowConnectionMethod } from "@app/hooks/api/appConnections/types/servicenow-connection";
import { SmbConnectionMethod } from "@app/hooks/api/appConnections/types/smb-connection";
import { SnowflakeConnectionMethod } from "@app/hooks/api/appConnections/types/snowflake-connection";
import { SpaceliftConnectionMethod } from "@app/hooks/api/appConnections/types/spacelift-connection";
import { SshConnectionMethod } from "@app/hooks/api/appConnections/types/ssh-connection";
import { StripeConnectionMethod } from "@app/hooks/api/appConnections/types/stripe-connection";
import { SupabaseConnectionMethod } from "@app/hooks/api/appConnections/types/supabase-connection";
import { TravisCIConnectionMethod } from "@app/hooks/api/appConnections/types/travis-ci-connection";
import { TriggerDevConnectionMethod } from "@app/hooks/api/appConnections/types/trigger-dev-connection";
import { UltraDNSConnectionMethod } from "@app/hooks/api/appConnections/types/ultradns-connection";
import { VenafiConnectionMethod } from "@app/hooks/api/appConnections/types/venafi-connection";
import { VenafiTppConnectionMethod } from "@app/hooks/api/appConnections/types/venafi-tpp-connection";
import { WinRMConnectionMethod } from "@app/hooks/api/appConnections/types/winrm-connection";
import { ZeroSslConnectionMethod } from "@app/hooks/api/appConnections/types/zerossl-connection";
import { IntegrationsListPageTabs } from "@app/types/integrations";

export const APP_CONNECTION_MAP: Record<
  AppConnection,
  {
    name: string;
    image: string;
    category: string;
    description: string;
    size?: number;
    icon?: LucideIcon;
    enterprise?: boolean;
    aliases?: string[];
  }
> = {
  [AppConnection.AWS]: {
    name: "AWS",
    image: "Amazon Web Services.png",
    category: "AWS",
    description: "使用 IAM 访问密钥或角色代入进行连接。"
  },
  [AppConnection.GitHub]: {
    name: "GitHub",
    image: "GitHub.png",
    category: "VERSION CONTROL",
    description: "通过 GitHub App、OAuth 或个人访问令牌进行身份验证。"
  },
  [AppConnection.GitHubRadar]: {
    name: "GitHub Radar",
    image: "GitHub.png",
    icon: RadarIcon,
    category: "SECURITY",
    description: "用于密钥扫描的 GitHub App 连接。"
  },
  [AppConnection.GitHubIac]: {
    name: "GitHub IaC",
    image: "GitHub.png",
    icon: BlocksIcon,
    category: "DEVELOPER_TOOLS",
    description: "用于基础设施管理的 GitHub App 连接。"
  },
  [AppConnection.GCP]: {
    name: "GCP",
    image: "Google Cloud Platform.png",
    category: "GOOGLE CLOUD",
    description: "通过工作负载身份联合或服务账户模拟进行身份验证。"
  },
  [AppConnection.AzureKeyVault]: {
    name: "Azure Key Vault",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "云托管的加密密钥、密钥与证书。"
  },
  [AppConnection.AzureAppConfiguration]: {
    name: "Azure App Configuration",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "Azure 上的集中式应用程序设置。"
  },
  [AppConnection.AzureClientSecrets]: {
    name: "Azure Client Secrets",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "管理 Entra ID 应用程序客户端密钥。"
  },
  [AppConnection.AzureDevOps]: {
    name: "Azure DevOps",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "Azure DevOps 的流水线和项目访问权限。"
  },
  [AppConnection.AzureADCS]: {
    name: "Azure ADCS (Web Enrollment)",
    image: "Microsoft Azure.png",
    category: "CERTIFICATES",
    description: "通过 HTTPS 上的 ADCS Web 注册签发证书。"
  },
  [AppConnection.ADCS]: {
    name: "Microsoft ADCS",
    image: "Windows.png",
    category: "CERTIFICATES",
    description: "通过网关经由 Active Directory 证书服务签发证书。"
  },
  [AppConnection.AzureDNS]: {
    name: "Azure DNS",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "管理 Azure 上的 DNS 区域和记录。"
  },
  [AppConnection.Databricks]: {
    name: "Databricks",
    image: "Databricks.png",
    category: "DATA",
    description: "作业、Notebook 和密钥的工作空间访问权限。"
  },
  [AppConnection.Humanitec]: {
    name: "Humanitec",
    image: "Humanitec.png",
    category: "PLATFORM",
    description: "用于应用配置的平台编排器。"
  },
  [AppConnection.TerraformCloud]: {
    name: "Terraform Cloud",
    image: "Terraform Cloud.png",
    category: "INFRASTRUCTURE",
    description: "管理 Terraform Cloud 工作空间中的变量。"
  },
  [AppConnection.Vercel]: {
    name: "Vercel",
    image: "Vercel.png",
    category: "HOSTING",
    description: "Vercel 的项目和环境访问权限。"
  },
  [AppConnection.Postgres]: {
    name: "PostgreSQL",
    image: "Postgres.png",
    category: "DATABASE",
    description: "连接到 PostgreSQL 数据库。"
  },
  [AppConnection.MsSql]: {
    name: "Microsoft SQL Server",
    image: "MsSql.png",
    category: "DATABASE",
    description: "连接到 Microsoft SQL Server 数据库。"
  },
  [AppConnection.MySql]: {
    name: "MySQL",
    image: "MySql.png",
    category: "DATABASE",
    description: "连接到 MySQL 数据库。"
  },
  [AppConnection.OracleDB]: {
    name: "OracleDB",
    image: "Oracle.png",
    enterprise: true,
    category: "DATABASE",
    description: "连接到 Oracle 数据库。"
  },
  [AppConnection.Camunda]: {
    name: "Camunda",
    image: "Camunda.png",
    category: "PLATFORM",
    description: "Camunda 8 的集群和客户端访问权限。"
  },
  [AppConnection.Windmill]: {
    name: "Windmill",
    image: "Windmill.png",
    category: "PLATFORM",
    description: "Windmill 脚本和工作流的工作空间访问权限。"
  },
  [AppConnection.Auth0]: {
    name: "Auth0",
    image: "Auth0.png",
    size: 40,
    category: "IDENTITY",
    description: "通过客户端凭据管理 Auth0 租户。"
  },
  [AppConnection.HCVault]: {
    name: "Hashicorp Vault",
    image: "Vault.png",
    size: 65,
    category: "SECRET MANAGER",
    description: "连接到自托管的 HashiCorp Vault。"
  },
  [AppConnection.LDAP]: {
    name: "LDAP",
    image: "LDAP.png",
    size: 65,
    category: "IDENTITY",
    description: "绑定到 LDAP 目录服务器。"
  },
  [AppConnection.TeamCity]: {
    name: "TeamCity",
    image: "TeamCity.png",
    category: "CI/CD",
    description: "JetBrains TeamCity 的项目和构建访问权限。"
  },
  [AppConnection.OCI]: {
    name: "OCI",
    image: "Oracle.png",
    enterprise: true,
    category: "ORACLE CLOUD",
    description: "向 Oracle Cloud Infrastructure 进行身份验证。"
  },
  [AppConnection.OnePass]: {
    name: "1Password",
    image: "1Password.png",
    category: "PASSWORD MANAGER",
    description: "读取并管理 1Password 保管库中的条目。"
  },
  [AppConnection.Keeper]: {
    name: "Keeper",
    image: "Keeper.png",
    category: "PASSWORD MANAGER",
    description: "连接到 Keeper Commander 服务模式。"
  },
  [AppConnection.Heroku]: {
    name: "Heroku",
    image: "Heroku.png",
    category: "HOSTING",
    description: "用于 Heroku 的应用与配置变量访问。"
  },
  [AppConnection.Stripe]: {
    name: "Stripe",
    image: "Stripe.svg",
    category: "PLATFORM",
    description: "Stripe 的 API 密钥管理。"
  },
  [AppConnection.Render]: {
    name: "Render",
    image: "Render.png",
    category: "HOSTING",
    description: "Render 的服务与环境访问权限。"
  },
  [AppConnection.Flyio]: {
    name: "Fly.io",
    image: "Flyio.svg",
    category: "HOSTING",
    description: "用于 Fly.io 的应用与密钥访问。"
  },
  [AppConnection.GitLab]: {
    name: "GitLab",
    image: "GitLab.png",
    category: "VERSION CONTROL",
    description: "通过 OAuth 或访问令牌进行身份验证。"
  },
  [AppConnection.Cloudflare]: {
    name: "Cloudflare",
    image: "Cloudflare.png",
    category: "NETWORKING",
    description: "通过 API 令牌管理 Cloudflare 账户资源。"
  },
  [AppConnection.DNSMadeEasy]: {
    name: "DNS Made Easy",
    image: "DNSMadeEasy.svg",
    size: 120,
    category: "DNS",
    description: "管理 DNS Made Easy 上的 DNS 记录。"
  },
  [AppConnection.PowerDns]: {
    name: "PowerDNS",
    image: "PowerDNS.png",
    category: "DNS",
    description: "管理自托管 PowerDNS 服务器上的 DNS 记录。"
  },
  [AppConnection.Rfc2136]: {
    name: "DNS Server (RFC 2136)",
    image: "DNS Server.svg",
    aliases: ["bind", "knot", "tsig", "nsupdate", "dynamic dns"],
    category: "DNS",
    description: "使用 TSIG 密钥管理您自己的 DNS 服务器（如 BIND 或 Knot）上的 DNS 记录。"
  },
  [AppConnection.UltraDNS]: {
    name: "UltraDNS",
    image: "UltraDNS.png",
    category: "DNS",
    description: "管理 UltraDNS 上的 DNS 记录。"
  },
  [AppConnection.Zabbix]: {
    name: "Zabbix",
    image: "Zabbix.png",
    category: "MONITORING",
    description: "Zabbix 的监控与主机访问。"
  },
  [AppConnection.Railway]: {
    name: "Railway",
    image: "Railway.png",
    category: "HOSTING",
    description: "Railway 的项目和环境访问权限。"
  },
  [AppConnection.Bitbucket]: {
    name: "Bitbucket",
    image: "Bitbucket.png",
    category: "VERSION CONTROL",
    description: "Bitbucket 的仓库与工作空间访问权限。"
  },
  [AppConnection.Checkly]: {
    name: "Checkly",
    image: "Checkly.png",
    category: "MONITORING",
    description: "Checkly 的合成监控访问权限。"
  },
  [AppConnection.Supabase]: {
    name: "Supabase",
    image: "Supabase.png",
    category: "PLATFORM",
    description: "Supabase 平台的项目访问权限。"
  },
  [AppConnection.DigitalOcean]: {
    name: "Digital Ocean",
    image: "Digital Ocean.png",
    category: "CLOUD",
    description: "DigitalOcean 的账户和资源访问权限。"
  },
  [AppConnection.Netlify]: {
    name: "Netlify",
    image: "Netlify.png",
    category: "HOSTING",
    description: "Netlify 的站点和环境访问权限。"
  },
  [AppConnection.Northflank]: {
    name: "Northflank",
    image: "Northflank.png",
    category: "HOSTING",
    description: "Northflank 的项目和服务访问权限。"
  },
  [AppConnection.Okta]: {
    name: "Okta",
    image: "Okta.png",
    category: "IDENTITY",
    description: "通过 API 令牌管理 Okta 组织。"
  },
  [AppConnection.Redis]: {
    name: "Redis",
    image: "Redis.png",
    category: "DATABASE",
    description: "连接到 Redis 实例。"
  },
  [AppConnection.MongoDB]: {
    name: "MongoDB",
    image: "MongoDB.png",
    category: "DATABASE",
    description: "连接到 MongoDB 数据库。"
  },
  [AppConnection.ClickHouse]: {
    name: "ClickHouse",
    image: "ClickHouse.png",
    category: "DATABASE",
    description: "连接到 ClickHouse 数据库。"
  },
  [AppConnection.LaravelForge]: {
    name: "Laravel Forge",
    image: "Laravel Forge.png",
    size: 65,
    category: "HOSTING",
    description: "Laravel Forge 的服务器与站点访问权限。"
  },
  [AppConnection.Chef]: {
    name: "Chef",
    image: "Chef.png",
    enterprise: true,
    category: "INFRASTRUCTURE",
    description: "用于 Chef Infra 的节点与数据包访问。"
  },
  [AppConnection.OctopusDeploy]: {
    name: "Octopus Deploy",
    image: "Octopus Deploy.png",
    category: "CI/CD",
    description: "Octopus Deploy 的项目和部署访问权限。"
  },
  [AppConnection.SSH]: {
    name: "SSH",
    image: "SSH.png",
    category: "INFRASTRUCTURE",
    description: "通过 SSH 连接到主机。"
  },
  [AppConnection.Dbt]: {
    name: "DBT",
    image: "DBT.png",
    category: "DATA",
    description: "dbt 的账户和作业访问权限。"
  },
  [AppConnection.SMB]: {
    name: "Windows (SMB)",
    image: "SMB.png",
    size: 50,
    category: "STORAGE",
    description: "连接到 SMB/CIFS 文件共享。"
  },
  [AppConnection.WinRM]: {
    name: "Windows (WinRM)",
    image: "Windows.png",
    category: "INFRASTRUCTURE",
    description: "通过网关经由 WinRM 连接到 Windows 主机。"
  },
  [AppConnection.Kubernetes]: {
    name: "Kubernetes",
    image: "Kubernetes.png",
    aliases: ["k8s", "cluster", "eks", "gke", "aks", "openshift"],
    category: "INFRASTRUCTURE",
    description: "以服务账户身份连接到 Kubernetes 集群。"
  },
  [AppConnection.OpenRouter]: {
    name: "OpenRouter",
    image: "OpenRouter.png",
    category: "AI",
    description: "跨 LLM 提供程序路由请求。"
  },
  [AppConnection.OpenAI]: {
    name: "OpenAI",
    image: "OpenAI.png",
    category: "AI",
    description: "管理 OpenAI API 访问权限。"
  },
  [AppConnection.CircleCI]: {
    name: "CircleCI",
    image: "CircleCI.png",
    category: "CI/CD",
    description: "CircleCI 的项目和流水线访问权限。"
  },
  [AppConnection.Cloud66]: {
    name: "Cloud 66",
    image: "Cloud 66.png",
    category: "HOSTING",
    description: "用于 Cloud 66 的应用与部署访问。"
  },
  [AppConnection.AzureEntraId]: {
    name: "Azure Entra ID",
    image: "Microsoft Azure.png",
    category: "IDENTITY",
    description: "管理 Entra ID 中的用户和用户组。"
  },
  [AppConnection.MicrosoftIntune]: {
    name: "Microsoft Intune",
    image: "Microsoft Intune.svg",
    category: "CERTIFICATES",
    enterprise: true,
    description: "使用 Microsoft Intune 验证 SCEP 证书请求。"
  },
  [AppConnection.Venafi]: {
    name: "Venafi TLS Protect Cloud",
    image: "Venafi.png",
    category: "CERTIFICATES",
    description: "通过 Venafi Cloud 颁发和管理证书。"
  },
  [AppConnection.VenafiTpp]: {
    name: "Venafi TPP",
    image: "Venafi.png",
    category: "CERTIFICATES",
    description: "通过 Venafi Trust Protection Platform 颁发证书。"
  },
  [AppConnection.ExternalInfisical]: {
    name: "Infisical",
    image: "Infisical.png",
    category: "SECRET MANAGER",
    description: "连接到另一个 Infisical 实例。"
  },
  [AppConnection.Doppler]: {
    name: "Doppler",
    image: "Doppler.png",
    category: "SECRET MANAGER",
    description: "Doppler 的项目和配置访问权限。"
  },
  [AppConnection.NetScaler]: {
    name: "NetScaler",
    image: "NetScaler.png",
    category: "NETWORKING",
    description: "管理 Citrix NetScaler 设备。"
  },
  [AppConnection.PaloAltoNetworks]: {
    name: "Palo Alto Networks",
    image: "Palo Alto Networks.png",
    category: "NETWORKING",
    description: "连接到 Palo Alto Networks 防火墙或 Panorama。"
  },
  [AppConnection.Imperva]: {
    name: "Imperva",
    image: "Imperva.png",
    category: "NETWORKING",
    description: "管理受 Imperva Cloud WAF 保护的网站。"
  },
  [AppConnection.KempLoadMaster]: {
    name: "Kemp LoadMaster",
    image: "Kemp LoadMaster.png",
    category: "NETWORKING",
    description: "管理 Progress Kemp LoadMaster 负载均衡器。"
  },
  [AppConnection.Anthropic]: {
    name: "Anthropic",
    image: "Anthropic.png",
    category: "AI",
    description: "管理 Anthropic API 访问权限。"
  },
  [AppConnection.LiteLLM]: {
    name: "LiteLLM",
    image: "LiteLLM.png",
    category: "AI",
    description: "管理 LiteLLM API 访问权限。"
  },
  [AppConnection.Fireworks]: {
    name: "Fireworks",
    image: "Fireworks.png",
    category: "AI",
    description: "管理 Fireworks API 访问权限。"
  },
  [AppConnection.HasuraCloud]: {
    name: "Hasura Cloud",
    image: "Hasura.svg",
    category: "PLATFORM",
    description: "适用于 Hasura Cloud 的 GraphQL API 与数据访问。"
  },
  [AppConnection.OVH]: {
    name: "OVHcloud",
    image: "OVH.png",
    category: "CLOUD",
    description: "OVHcloud 的账户和服务访问权限。"
  },
  [AppConnection.Devin]: {
    name: "Devin",
    image: "Devin.png",
    size: 55,
    category: "AI",
    description: "管理 Devin API 访问权限。"
  },
  [AppConnection.SentinelOne]: {
    name: "SentinelOne",
    image: "SentinelOne.png",
    category: "SECURITY",
    description: "在 PAM 访问前通过 SentinelOne 检查设备状态。"
  },
  [AppConnection.Ona]: {
    name: "Ona",
    image: "Ona.png",
    aliases: ["gitpod"],
    category: "PLATFORM",
    description: "Ona（原 Gitpod）的工作空间访问权限。"
  },
  [AppConnection.DigiCert]: {
    name: "DigiCert",
    image: "DigiCert.png",
    category: "CERTIFICATES",
    description: "通过 DigiCert 颁发和管理证书。"
  },
  [AppConnection.GoDaddy]: {
    name: "GoDaddy",
    image: "GoDaddy.png",
    category: "DNS",
    description: "管理 GoDaddy 上的 DNS 记录。"
  },
  [AppConnection.ZeroSSL]: {
    name: "ZeroSSL",
    image: "ZeroSSL.png",
    category: "CERTIFICATES",
    description: "通过 ZeroSSL 颁发和管理 SSL 证书。"
  },
  [AppConnection.TravisCI]: {
    name: "Travis CI",
    image: "Travis CI.png",
    category: "CI/CD",
    description: "Travis CI 的仓库与构建访问权限。"
  },
  [AppConnection.Salesforce]: {
    name: "Salesforce",
    image: "Salesforce.png",
    category: "CRM",
    description: "通过已连接应用的客户端凭据进行组织访问。"
  },
  [AppConnection.Snowflake]: {
    name: "Snowflake",
    image: "Snowflake.png",
    category: "DATA",
    description: "连接到 Snowflake 数据仓库。"
  },
  [AppConnection.Datadog]: {
    name: "Datadog",
    image: "DatadogWhite.png",
    category: "MONITORING",
    description: "Datadog 的指标与监控访问。"
  },
  [AppConnection.F5BigIp]: {
    name: "F5 BIG-IP",
    image: "F5 BIG-IP.png",
    category: "NETWORKING",
    description: "管理 F5 BIG-IP 设备。"
  },
  [AppConnection.Redfish]: {
    name: "Redfish",
    image: "Redfish.png",
    category: "INFRASTRUCTURE",
    description: "通过服务器的 Redfish API（如 HPE iLO）管理服务器。"
  },
  [AppConnection.Convex]: {
    name: "Convex",
    image: "Convex.png",
    category: "PLATFORM",
    description: "Convex 的项目和部署访问权限。"
  },
  [AppConnection.Qovery]: {
    name: "Qovery",
    image: "Qovery.png",
    category: "HOSTING",
    description: "在 Qovery 上部署和管理应用程序。"
  },
  [AppConnection.TriggerDev]: {
    name: "Trigger.dev",
    image: "TriggerDev.png",
    category: "INFRASTRUCTURE",
    description: "Trigger.dev 访问权限。"
  },
  [AppConnection.Rundeck]: {
    name: "Rundeck",
    image: "Rundeck.svg",
    category: "INFRASTRUCTURE",
    description: "Rundeck 的作业和项目访问权限。"
  },
  [AppConnection.Portainer]: {
    name: "Portainer",
    image: "Portainer.png",
    category: "INFRASTRUCTURE",
    description: "Portainer 的 Stack 和环境访问权限。"
  },
  [AppConnection.NutanixPrismCentral]: {
    name: "Nutanix Prism Central",
    image: "Nutanix.png",
    category: "INFRASTRUCTURE",
    description: "管理 Nutanix Prism Central 实例。"
  },
  [AppConnection.Spacelift]: {
    name: "Spacelift",
    image: "Spacelift.png",
    category: "INFRASTRUCTURE",
    description: "与 Spacelift 同步并管理资源。"
  },
  [AppConnection.Daytona]: {
    name: "Daytona",
    image: "Daytona.png",
    category: "PLATFORM",
    description: "Daytona 沙箱的组织密钥访问。"
  },
  [AppConnection.ServiceNow]: {
    name: "ServiceNow",
    image: "ServiceNow.png",
    category: "PLATFORM",
    description: "通过 ServiceNow 审批路由访问请求。",
    enterprise: true
  },
  [AppConnection.S3Compatible]: {
    name: "S3-Compatible Storage",
    image: "S3 Compatible.svg",
    aliases: ["aws s3", "cloudflare r2", "google cloud storage", "gcs", "oracle", "oci"],
    category: "STORAGE",
    description: "连接到 AWS S3、Cloudflare R2、Google Cloud Storage 或 OCI Object Storage。"
  },
  [AppConnection.AzureBlobStorage]: {
    name: "Azure Blob Storage",
    image: "Microsoft Azure.png",
    aliases: ["azure storage", "blob"],
    category: "STORAGE",
    description: "将 PAM 会话录制文件存储在 Azure 存储账户中。"
  },
  [AppConnection.Jira]: {
    name: "Jira",
    image: "Jira.svg",
    category: "PRODUCTIVITY",
    description: "Atlassian Jira Cloud 和 Data Center。"
  },
  [AppConnection.IncidentIo]: {
    name: "incident.io",
    image: "incident.io.png",
    category: "MONITORING",
    description: "用于 PAM 自动审批的值班排班表。"
  },
  [AppConnection.Linear]: {
    name: "Linear",
    image: "Linear.svg",
    category: "PRODUCTIVITY",
    description: "用于 PAM 自动审批的 Linear 议题。"
  },
  [AppConnection.Jenkins]: {
    name: "Jenkins",
    image: "Jenkins.png",
    category: "CI/CD",
    description: "用于 Jenkins 的凭据和文件夹访问权限。"
  },
  [AppConnection.Coolify]: {
    name: "Coolify",
    image: "Coolify.png",
    category: "HOSTING",
    description: "用于 Coolify 的应用、服务和数据库访问。"
  },
  [AppConnection.Buildkite]: {
    name: "Buildkite",
    image: "Buildkite.png",
    category: "CI/CD",
    description: "Buildkite 的集群密钥访问权限。"
  }
};

const S3_COMPATIBLE_PROVIDERS = [
  { name: "AWS S3", hostname: /^s3\.[a-z0-9-]+\.amazonaws\.com$/ },
  { name: "Cloudflare R2", hostname: /^[a-f0-9]{32}(\.[a-z]+)?\.r2\.cloudflarestorage\.com$/ },
  { name: "Google Cloud Storage", hostname: /^storage\.googleapis\.com$/ },
  {
    name: "OCI Object Storage",
    hostname:
      /^[a-z0-9-]+\.compat\.objectstorage\.[a-z0-9-]+\.(oraclecloud\.com|oci\.customer-oci\.com)$/
  }
];

const STORAGE_HOSTNAME_REGEX = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$/;

export const isStorageHostname = (hostname: string) => {
  if (!STORAGE_HOSTNAME_REGEX.test(hostname)) return false;
  try {
    return new URL(`https://${hostname}`).host === hostname;
  } catch {
    return false;
  }
};

export const getS3CompatibleProviderName = (
  endpoint: string,
  allowedStorageHostnames: string[] = []
) => {
  try {
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    const providerName = url.port
      ? undefined
      : S3_COMPATIBLE_PROVIDERS.find(({ hostname }) => hostname.test(url.hostname))?.name;
    if (providerName) return providerName;
    return allowedStorageHostnames.includes(url.host) ? url.host : null;
  } catch {
    return null;
  }
};

export const getAppConnectionProviderName = (connection: TAppConnection) =>
  (connection.app === AppConnection.S3Compatible &&
    getS3CompatibleProviderName(connection.credentials.endpoint)) ||
  APP_CONNECTION_MAP[connection.app].name;

export const POPULAR_APP_CONNECTIONS: AppConnection[] = [
  AppConnection.AWS,
  AppConnection.GitHub,
  AppConnection.GCP,
  AppConnection.AzureKeyVault,
  AppConnection.Postgres,
  AppConnection.Vercel
];

// Created before it can be verified, so creating it is a step of the form rather than the end of it
export const isFederatedAppConnection = ({
  app,
  method
}: Pick<TAppConnection, "app" | "method">) => {
  switch (method) {
    case AzureKeyVaultConnectionMethod.ManagedIdentity:
    case AzureAppConfigurationConnectionMethod.ManagedIdentity:
    case AzureClientSecretsConnectionMethod.ManagedIdentity:
    case AzureDevOpsConnectionMethod.ManagedIdentity:
    case AzureDNSConnectionMethod.ManagedIdentity:
    case AzureEntraIdConnectionMethod.ManagedIdentity:
      return true;
    default:
      return app === AppConnection.GCP && method === GcpConnectionMethod.WorkloadIdentityFederation;
  }
};

// ADCS shares its "username-password" value with other apps, so its NTLM label needs the app to be known.
export const getAppConnectionMethodDetails = (
  method: TAppConnection["method"],
  app?: AppConnection
) => {
  if (app === AppConnection.ADCS && method === AdcsConnectionMethod.UsernamePassword) {
    return { name: "NTLM", icon: LockIcon };
  }

  switch (method) {
    case GitHubConnectionMethod.App:
    case GitHubRadarConnectionMethod.App:
    case GitHubIacConnectionMethod.App:
      return { name: "GitHub App", icon: GithubIcon };
    case GitHubConnectionMethod.Pat:
    case OnaConnectionMethod.PersonalAccessToken:
    case JiraConnectionMethod.PersonalAccessToken:
      return { name: "Personal Access Token", icon: KeyRoundIcon };
    case AzureKeyVaultConnectionMethod.OAuth:
    case AzureAppConfigurationConnectionMethod.OAuth:
    case AzureClientSecretsConnectionMethod.OAuth:
    case AzureDevOpsConnectionMethod.OAuth:
    case GitHubConnectionMethod.OAuth:
    case HerokuConnectionMethod.OAuth:
    case GitLabConnectionMethod.OAuth:
    case VenafiTppConnectionMethod.OAuth:
    case StripeConnectionMethod.OAuth:
      return { name: "OAuth", icon: IdCardIcon };
    case AwsConnectionMethod.AccessKey:
    case OCIConnectionMethod.AccessKey:
    case S3CompatibleConnectionMethod.AccessKey:
    case AzureBlobStorageConnectionMethod.AccessKey:
      return { name: "Access Key", icon: KeyRoundIcon };
    case AwsConnectionMethod.AssumeRole:
      return { name: "Assume Role", icon: UserIcon };
    case GcpConnectionMethod.ServiceAccountImpersonation:
      return { name: "Service Account Impersonation", icon: UserIcon };
    case GcpConnectionMethod.WorkloadIdentityFederation:
      return { name: "Workload Identity Federation", icon: IdCardIcon };
    case DatabricksConnectionMethod.ServicePrincipal:
      return { name: "Service Principal", icon: UserIcon };
    case CamundaConnectionMethod.ClientCredentials:
      return { name: "Client Credentials", icon: KeyRoundIcon };
    case HumanitecConnectionMethod.ApiToken:
    case TerraformCloudConnectionMethod.ApiToken:
    case VercelConnectionMethod.ApiToken:
    case OnePassConnectionMethod.ApiToken:
    case CloudflareConnectionMethod.ApiToken:
    case BitbucketConnectionMethod.ApiToken:
    case ZabbixConnectionMethod.ApiToken:
    case DigitalOceanConnectionMethod.ApiToken:
    case SentinelOneConnectionMethod.ApiToken:
    case NorthflankConnectionMethod.ApiToken:
    case OktaConnectionMethod.ApiToken:
    case LaravelForgeConnectionMethod.ApiToken:
    case DbtConnectionMethod.ApiToken:
    case CircleCIConnectionMethod.ApiToken:
    case TravisCIConnectionMethod.ApiToken:
    case DopplerConnectionMethod.ApiToken:
    case RundeckConnectionMethod.ApiToken:
    case PortainerConnectionMethod.ApiToken:
    case JiraConnectionMethod.ApiToken:
    case JenkinsConnectionMethod.ApiToken:
    case CoolifyConnectionMethod.ApiToken:
    case BuildkiteConnectionMethod.ApiToken:
      return { name: "API Token", icon: KeyRoundIcon };
    case VenafiConnectionMethod.ApiKey:
      return { name: "API Key", icon: KeyRoundIcon };
    case PostgresConnectionMethod.UsernameAndPassword:
    case MsSqlConnectionMethod.UsernameAndPassword:
    case MySqlConnectionMethod.UsernameAndPassword:
    case OracleDBConnectionMethod.UsernameAndPassword:
    case AzureADCSConnectionMethod.UsernamePassword:
    case AdcsConnectionMethod.UsernamePassword:
    case RedisConnectionMethod.UsernameAndPassword:
    case MongoDBConnectionMethod.UsernameAndPassword:
    case ClickHouseConnectionMethod.UsernameAndPassword:
    case UltraDNSConnectionMethod.UsernamePassword:
      return { name: "Username & Password", icon: LockIcon };
    case AdcsConnectionMethod.Kerberos:
      return { name: "Kerberos", icon: KeyRoundIcon };
    case SnowflakeConnectionMethod.UsernameAndToken:
      return { name: "Username & Token", icon: KeyRoundIcon };
    case HCVaultConnectionMethod.AccessToken:
    case TeamCityConnectionMethod.AccessToken:
    case AzureDevOpsConnectionMethod.AccessToken:
    case WindmillConnectionMethod.AccessToken:
    case FlyioConnectionMethod.AccessToken:
    case NetlifyConnectionMethod.AccessToken:
    case ConvexConnectionMethod.PersonalAccessToken:
    case HasuraCloudConnectionMethod.AccessToken:
    case QoveryConnectionMethod.AccessToken:
    case Cloud66ConnectionMethod.AccessToken:
      return { name: "Personal Access Token", icon: KeyRoundIcon };
    case Auth0ConnectionMethod.ClientCredentials:
    case SalesforceConnectionMethod.ClientCredentials:
      return { name: "Client Credentials", icon: ServerIcon };
    case HCVaultConnectionMethod.AppRole:
      return { name: "App Role", icon: UserIcon };
    case LdapConnectionMethod.SimpleBind:
      return { name: "Simple Bind", icon: LinkIcon };
    case HerokuConnectionMethod.AuthToken:
      return { name: "Auth Token", icon: KeyRoundIcon };
    case RailwayConnectionMethod.AccountToken:
    case SupabaseConnectionMethod.AccessToken:
      return { name: "Account Token", icon: KeyRoundIcon };
    case RailwayConnectionMethod.TeamToken:
      return { name: "Team Token", icon: KeyRoundIcon };
    case RailwayConnectionMethod.ProjectToken:
      return { name: "Project Token", icon: KeyRoundIcon };
    case RenderConnectionMethod.ApiKey:
    case ChecklyConnectionMethod.ApiKey:
    case OpenRouterConnectionMethod.ApiKey:
    case OpenAIConnectionMethod.ApiKey:
    case AnthropicConnectionMethod.ApiKey:
    case LiteLLMConnectionMethod.ApiKey:
    case FireworksConnectionMethod.ApiKey:
    case DevinConnectionMethod.ApiKey:
    case DigiCertConnectionMethod.ApiKey:
    case GoDaddyConnectionMethod.ApiKey:
    case ZeroSslConnectionMethod.ApiKey:
    case TriggerDevConnectionMethod.ApiKey:
    case DatadogConnectionMethod.ApiKey:
    case DaytonaConnectionMethod.ApiKey:
    case PowerDnsConnectionMethod.ApiKey:
    case KeeperConnectionMethod.ApiKey:
    case IncidentIoConnectionMethod.ApiKey:
    case LinearConnectionMethod.ApiKey:
      return { name: "API Key", icon: KeyRoundIcon };
    case ChefConnectionMethod.UserKey:
      return { name: "User Key", icon: KeyRoundIcon };
    case Rfc2136ConnectionMethod.TsigKey:
      return { name: "TSIG Key", icon: KeyRoundIcon };
    case AzureBlobStorageConnectionMethod.ClientSecret:
    case AzureClientSecretsConnectionMethod.ClientSecret:
    case AzureAppConfigurationConnectionMethod.ClientSecret:
    case AzureKeyVaultConnectionMethod.ClientSecret:
    case AzureDevOpsConnectionMethod.ClientSecret:
      return { name: "Client Secret", icon: KeyRoundIcon };
    case AzureClientSecretsConnectionMethod.Certificate:
    case AzureKeyVaultConnectionMethod.Certificate:
      return { name: "Certificate", icon: FileBadgeIcon };
    case AzureKeyVaultConnectionMethod.ManagedIdentity:
    case AzureAppConfigurationConnectionMethod.ManagedIdentity:
    case AzureClientSecretsConnectionMethod.ManagedIdentity:
    case AzureDevOpsConnectionMethod.ManagedIdentity:
    case AzureDNSConnectionMethod.ManagedIdentity:
    case AzureEntraIdConnectionMethod.ManagedIdentity:
      return { name: "Managed Identity", icon: IdCardIcon };
    case DNSMadeEasyConnectionMethod.APIKeySecret:
    case SpaceliftConnectionMethod.ApiKeySecret:
      return { name: "API Key & Secret", icon: KeyRoundIcon };
    case AzureDNSConnectionMethod.ClientSecret:
    case AzureEntraIdConnectionMethod.ClientSecret:
    case MicrosoftIntuneConnectionMethod.ClientSecret:
      return { name: "Client Secret", icon: KeyRoundIcon };
    case OctopusDeployConnectionMethod.ApiKey:
      return { name: "API Key", icon: KeyRoundIcon };
    case DatadogConnectionMethod.Token:
      return { name: "Service Access Token", icon: KeyRoundIcon };
    case SshConnectionMethod.Password:
      return { name: "Password", icon: LockIcon };
    case SshConnectionMethod.SshKey:
      return { name: "SSH Key", icon: KeyRoundIcon };
    case SmbConnectionMethod.Credentials:
      return { name: "Credentials", icon: LockIcon };
    case WinRMConnectionMethod.UsernamePassword:
      return { name: "Username & Password", icon: LockIcon };
    case KubernetesConnectionMethod.GatewayServiceAccount:
      return { name: "Gateway Service Account", icon: ServerIcon };
    case KubernetesConnectionMethod.ServiceAccountToken:
      return { name: "Service Account Token", icon: KeyRoundIcon };
    case ExternalInfisicalConnectionMethod.MachineIdentityUniversalAuth:
      return { name: "Machine Identity - Universal Auth", icon: KeyRoundIcon };
    case NetScalerConnectionMethod.BasicAuth:
    case PaloAltoNetworksConnectionMethod.BasicAuth:
    case KempLoadMasterConnectionMethod.BasicAuth:
    case NutanixPrismCentralConnectionMethod.BasicAuth:
    case F5BigIpConnectionMethod.BasicAuth:
    case RedfishConnectionMethod.BasicAuth:
    case ServiceNowConnectionMethod.BasicAuth:
      return { name: "Basic Auth", icon: LockIcon };
    case NutanixPrismCentralConnectionMethod.ApiKey:
    case ImpervaConnectionMethod.ApiKey:
      return { name: "API Key", icon: KeyRoundIcon };
    case OVHConnectionMethod.Certificate:
      return { name: "Certificate", icon: FileBadgeIcon };
    case OVHConnectionMethod.Token:
      return { name: "Token", icon: KeyRoundIcon };
    default:
      throw new Error(`Unhandled App Connection Method: ${method}`);
  }
};

export const AWS_REGIONS = [
  { name: "US East (Ohio)", slug: "us-east-2" },
  { name: "US East (N. Virginia)", slug: "us-east-1" },
  { name: "US West (N. California)", slug: "us-west-1" },
  { name: "US West (Oregon)", slug: "us-west-2" },
  { name: "Africa (Cape Town)", slug: "af-south-1" },
  { name: "Asia Pacific (Hong Kong)", slug: "ap-east-1" },
  { name: "Asia Pacific (Hyderabad)", slug: "ap-south-2" },
  { name: "Asia Pacific (Jakarta)", slug: "ap-southeast-3" },
  { name: "Asia Pacific (Melbourne)", slug: "ap-southeast-4" },
  { name: "Asia Pacific (Mumbai)", slug: "ap-south-1" },
  { name: "Asia Pacific (Osaka)", slug: "ap-northeast-3" },
  { name: "Asia Pacific (Seoul)", slug: "ap-northeast-2" },
  { name: "Asia Pacific (Singapore)", slug: "ap-southeast-1" },
  { name: "Asia Pacific (Sydney)", slug: "ap-southeast-2" },
  { name: "Asia Pacific (Tokyo)", slug: "ap-northeast-1" },
  { name: "Canada (Central)", slug: "ca-central-1" },
  { name: "Europe (Frankfurt)", slug: "eu-central-1" },
  { name: "Europe (Ireland)", slug: "eu-west-1" },
  { name: "Europe (London)", slug: "eu-west-2" },
  { name: "Europe (Milan)", slug: "eu-south-1" },
  { name: "Europe (Paris)", slug: "eu-west-3" },
  { name: "Europe (Spain)", slug: "eu-south-2" },
  { name: "Europe (Stockholm)", slug: "eu-north-1" },
  { name: "Europe (Zurich)", slug: "eu-central-2" },
  { name: "Middle East (Bahrain)", slug: "me-south-1" },
  { name: "Middle East (UAE)", slug: "me-central-1" },
  { name: "South America (Sao Paulo)", slug: "sa-east-1" },
  { name: "AWS GovCloud (US-East)", slug: "us-gov-east-1" },
  { name: "AWS GovCloud (US-West)", slug: "us-gov-west-1" }
];

export const CSRF_TOKEN_STORAGE_KEY = "latestCSRFToken";
export const GITHUB_CONNECTION_FORM_STORAGE_KEY = "githubConnectionFormData";
export const V4_CONNECTION_REDIRECT_STORAGE_KEY = "v4-app-connection-redirect";

export const buildGitHubHostUrl = (host?: string | null) =>
  host && host.trim().length > 0 ? `https://${host.trim()}` : "https://github.com";

export const buildGitHubAppUrl = (
  slug: string,
  host?: string | null,
  instanceType?: "cloud" | "server"
) => `${buildGitHubHostUrl(host)}/${instanceType === "server" ? "github-apps" : "apps"}/${slug}`;

export const buildGitHubAppInstallUrl = (
  slug: string,
  state: string,
  host?: string | null,
  instanceType?: "cloud" | "server"
) => `${buildGitHubAppUrl(slug, host, instanceType)}/installations/new?state=${state}`;

export const generateCsrfToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

export const consumeCsrfToken = (state: string) => {
  if (state !== localStorage.getItem(CSRF_TOKEN_STORAGE_KEY)) return false;
  localStorage.removeItem(CSRF_TOKEN_STORAGE_KEY);
  return true;
};

export const useGetAppConnectionOauthReturnUrl = () => {
  const {
    location: { pathname }
  } = useRouterState();

  return pathname;
};

export const getIntegrationsListTab = () => {
  if (localStorage.getItem("pkiSyncFormData")) return IntegrationsListPageTabs.PkiSyncs;
  if (localStorage.getItem("secretSyncFormData")) return IntegrationsListPageTabs.SecretSyncs;
  return IntegrationsListPageTabs.AppConnections;
};

export const getConnectionFlowReturnNavigateOptions = ({
  returnUrl,
  projectId,
  reopenFormApp
}: {
  returnUrl: string;
  projectId?: string;
  reopenFormApp?: AppConnection;
}) => {
  const search = {
    ...(reopenFormApp ? { addConnectionApp: reopenFormApp } : {}),
    ...(returnUrl.includes("integrations")
      ? {
          selectedTab: reopenFormApp
            ? IntegrationsListPageTabs.AppConnections
            : getIntegrationsListTab()
        }
      : {})
  };

  return {
    to: returnUrl,
    params: { projectId },
    search: Object.keys(search).length > 0 ? search : undefined
  };
};

export type TStoredConnectionFormData<T> =
  | { status: "ok"; data: T }
  | { status: "missing" }
  | { status: "corrupt" };

export const readConnectionFormData = <T>(storageKey: string): TStoredConnectionFormData<T> => {
  const raw = localStorage.getItem(storageKey);

  if (raw === null) return { status: "missing" };

  try {
    return { status: "ok", data: JSON.parse(raw) as T };
  } catch {
    localStorage.removeItem(storageKey);
    return { status: "corrupt" };
  }
};

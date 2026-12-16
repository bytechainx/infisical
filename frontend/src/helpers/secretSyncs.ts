import { CoolifyResourceType } from "@app/hooks/api/appConnections/coolify/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  SecretSync,
  SecretSyncImportBehavior,
  SecretSyncInitialSyncBehavior
} from "@app/hooks/api/secretSyncs";
import { CloudflarePagesVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-pages-sync";
import { CloudflareSecretsStoreScope } from "@app/hooks/api/secretSyncs/types/cloudflare-secrets-store-sync";
import { CloudflareWorkersVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";
import { CoolifySyncScope } from "@app/hooks/api/secretSyncs/types/coolify-sync";
import { GcpSyncScope } from "@app/hooks/api/secretSyncs/types/gcp-sync";
import { GitHubSyncSecretType } from "@app/hooks/api/secretSyncs/types/github-sync";
import { HumanitecSyncScope } from "@app/hooks/api/secretSyncs/types/humanitec-sync";
import { JenkinsSyncScope } from "@app/hooks/api/secretSyncs/types/jenkins-sync";
import { RenderSyncScope } from "@app/hooks/api/secretSyncs/types/render-sync";

export const SECRET_SYNC_MAP: Record<
  SecretSync,
  {
    name: string;
    image: string;
    category: string;
    description: string;
    aliases?: string[];
  }
> = {
  [SecretSync.AWSParameterStore]: {
    name: "AWS Parameter Store",
    image: "Amazon Web Services.png",
    category: "AWS",
    description: "AWS Systems Manager 上的分层参数存储。"
  },
  [SecretSync.AWSSecretsManager]: {
    name: "AWS Secrets Manager",
    image: "Amazon Web Services.png",
    category: "AWS",
    description: "AWS 上的托管密钥轮换与审计。"
  },
  [SecretSync.GitHub]: {
    name: "GitHub",
    image: "GitHub.png",
    category: "CI/CD",
    description: "仓库或组织的 Actions、Dependabot 或 Codespaces 密钥。"
  },
  [SecretSync.GCPSecretManager]: {
    name: "GCP Secret Manager",
    image: "Google Cloud Platform.png",
    category: "GOOGLE CLOUD",
    description: "Google Cloud 上的版本化密钥存储。"
  },
  [SecretSync.AzureKeyVault]: {
    name: "Azure Key Vault",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "云托管的加密密钥、密钥与证书。"
  },
  [SecretSync.AzureAppConfiguration]: {
    name: "Azure App Configuration",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "Microsoft Azure 上的集中式应用设置。"
  },
  [SecretSync.AzureDevOps]: {
    name: "Azure DevOps",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "Azure DevOps 项目的流水线变量。"
  },
  [SecretSync.Databricks]: {
    name: "Databricks",
    image: "Databricks.png",
    category: "DATA",
    description: "用于作业和 Notebook 的工作空间密钥作用域。"
  },
  [SecretSync.Humanitec]: {
    name: "Humanitec",
    image: "Humanitec.png",
    category: "PLATFORM",
    description: "应用级或环境级共享值。"
  },
  [SecretSync.TerraformCloud]: {
    name: "Terraform Cloud",
    image: "Terraform Cloud.png",
    category: "INFRASTRUCTURE",
    description: "Terraform Cloud 工作空间的变量。"
  },
  [SecretSync.Camunda]: {
    name: "Camunda",
    image: "Camunda.png",
    category: "PLATFORM",
    description: "Camunda Platform 8 的集群密钥。"
  },
  [SecretSync.Vercel]: {
    name: "Vercel",
    image: "Vercel.png",
    category: "HOSTING",
    description: "将环境变量推送到 Vercel 项目。"
  },
  [SecretSync.Windmill]: {
    name: "Windmill",
    image: "Windmill.png",
    category: "PLATFORM",
    description: "Windmill 脚本和工作流的工作空间变量。"
  },
  [SecretSync.HCVault]: {
    name: "Hashicorp Vault",
    image: "Vault.png",
    category: "SELF-HOSTED",
    description: "您管理的 Vault 实例上的 KV v1 或 v2 引擎。"
  },
  [SecretSync.TeamCity]: {
    name: "TeamCity",
    image: "TeamCity.png",
    category: "CI/CD",
    description: "JetBrains TeamCity 中的项目参数。"
  },
  [SecretSync.OCIVault]: {
    name: "OCI Vault",
    image: "Oracle.png",
    category: "ORACLE",
    description: "Oracle Cloud Infrastructure 上的密钥库。"
  },
  [SecretSync.OnePass]: {
    name: "1Password",
    image: "1Password.png",
    category: "PASSWORD MANAGER",
    description: "1Password 保管库中的条目。"
  },
  [SecretSync.Heroku]: {
    name: "Heroku",
    image: "Heroku.png",
    category: "HOSTING",
    description: "Heroku 应用的配置变量。"
  },
  [SecretSync.Render]: {
    name: "Render",
    image: "Render.png",
    category: "HOSTING",
    description: "Render 服务的环境变量。"
  },
  [SecretSync.Flyio]: {
    name: "Fly.io",
    image: "Flyio.svg",
    category: "HOSTING",
    description: "用于 Fly.io 应用的密钥。"
  },
  [SecretSync.GitLab]: {
    name: "GitLab",
    image: "GitLab.png",
    category: "CI/CD",
    description: "项目或用户组级 CI/CD 变量。"
  },
  [SecretSync.CloudflarePages]: {
    name: "Cloudflare Pages",
    image: "Cloudflare.png",
    category: "HOSTING",
    description: "Cloudflare Pages 的环境变量。"
  },
  [SecretSync.CloudflareWorkers]: {
    name: "Cloudflare Workers",
    image: "Cloudflare.png",
    category: "HOSTING",
    description: "绑定到 Cloudflare Workers 的密钥。"
  },
  [SecretSync.CloudflareSecretsStore]: {
    name: "Cloudflare Secrets Store",
    image: "Cloudflare.png",
    category: "SECRETS",
    description: "Cloudflare Workers 和 AI Gateway 的账户级密钥。"
  },
  [SecretSync.Convex]: {
    name: "Convex",
    image: "Convex.png",
    category: "PLATFORM",
    description: "Convex 部署的环境变量。"
  },
  [SecretSync.Zabbix]: {
    name: "Zabbix",
    image: "Zabbix.png",
    category: "MONITORING",
    description: "Zabbix 监控模板的宏。"
  },
  [SecretSync.Railway]: {
    name: "Railway",
    image: "Railway.png",
    category: "HOSTING",
    description: "Railway 上的服务变量。"
  },
  [SecretSync.Checkly]: {
    name: "Checkly",
    image: "Checkly.png",
    category: "MONITORING",
    description: "Checkly 监控器的环境变量。"
  },
  [SecretSync.Supabase]: {
    name: "Supabase",
    image: "Supabase.png",
    category: "DATA",
    description: "Supabase 的项目密钥。"
  },
  [SecretSync.Rundeck]: {
    name: "Rundeck",
    image: "Rundeck.svg",
    category: "CI/CD",
    description: "用于 Rundeck Key Storage 的作业和项目密钥。"
  },
  [SecretSync.Portainer]: {
    name: "Portainer",
    image: "Portainer.png",
    category: "INFRASTRUCTURE",
    description: "Portainer 的 Stack 环境变量。"
  },
  [SecretSync.DigitalOceanAppPlatform]: {
    name: "Digital Ocean App Platform",
    image: "Digital Ocean.png",
    category: "HOSTING",
    description: "DigitalOcean 上的应用级环境变量。"
  },
  [SecretSync.Netlify]: {
    name: "Netlify",
    image: "Netlify.png",
    category: "HOSTING",
    description: "站点级环境变量。"
  },
  [SecretSync.Bitbucket]: {
    name: "Bitbucket",
    image: "Bitbucket.png",
    category: "CI/CD",
    description: "Bitbucket 上的仓库与部署变量。"
  },
  [SecretSync.Northflank]: {
    name: "Northflank",
    image: "Northflank.png",
    category: "HOSTING",
    description: "用于 Northflank 项目的密钥组。"
  },
  [SecretSync.LaravelForge]: {
    name: "Laravel Forge",
    image: "Laravel Forge.png",
    category: "HOSTING",
    description: "Laravel Forge 上的环境文件值。"
  },
  [SecretSync.Chef]: {
    name: "Chef",
    image: "Chef.png",
    category: "INFRASTRUCTURE",
    description: "用于 Chef Infra 的 Data Bag。"
  },
  [SecretSync.OctopusDeploy]: {
    name: "Octopus Deploy",
    image: "Octopus Deploy.png",
    category: "CI/CD",
    description: "Octopus Deploy 中的项目变量。"
  },
  [SecretSync.CircleCI]: {
    name: "CircleCI",
    image: "CircleCI.png",
    category: "CI/CD",
    description: "项目或上下文环境变量。"
  },
  [SecretSync.AzureEntraIdScim]: {
    name: "Azure Entra ID SCIM",
    image: "Microsoft Azure.png",
    category: "AZURE",
    description: "用于 Azure Entra ID 企业应用程序的 SCIM 预配令牌。"
  },
  [SecretSync.ExternalInfisical]: {
    name: "Infisical",
    image: "Infisical.png",
    category: "SECRETS",
    description: "另一个 Infisical 实例中的密钥。"
  },
  [SecretSync.OVH]: {
    name: "OVHcloud",
    image: "OVH.png",
    category: "CLOUD",
    description: "OVHcloud 上的密钥库。"
  },
  [SecretSync.Devin]: {
    name: "Devin",
    image: "Devin.png",
    category: "AI",
    description: "用于 Devin 代理的组织密钥。"
  },
  [SecretSync.Ona]: {
    name: "Ona",
    image: "Ona.png",
    category: "AI",
    description: "Ona 上的项目级环境变量。",
    aliases: ["gitpod"]
  },
  [SecretSync.TravisCI]: {
    name: "Travis CI",
    image: "Travis CI.png",
    category: "CI/CD",
    description: "Travis CI 上的仓库环境变量。"
  },
  [SecretSync.Snowflake]: {
    name: "Snowflake",
    image: "Snowflake.png",
    category: "DATA",
    description: "Snowflake 账户中的密钥对象。"
  },
  [SecretSync.TriggerDev]: {
    name: "Trigger.dev",
    image: "TriggerDev.png",
    category: "HOSTING",
    description: "Trigger.dev 项目的环境变量。"
  },
  [SecretSync.HasuraCloud]: {
    name: "Hasura Cloud",
    image: "Hasura.svg",
    category: "PLATFORM",
    description: "Hasura Cloud 租户的环境变量。"
  },
  [SecretSync.Qovery]: {
    name: "Qovery",
    image: "Qovery.png",
    category: "HOSTING",
    description: "Qovery 项目的环境密钥和变量。"
  },
  [SecretSync.Cloud66]: {
    name: "Cloud 66",
    image: "Cloud 66.png",
    category: "HOSTING",
    description: "Cloud 66 技术栈的环境变量。"
  },
  [SecretSync.Spacelift]: {
    name: "Spacelift",
    image: "Spacelift.png",
    category: "INFRASTRUCTURE",
    description: "Spacelift 上下文的环境变量或文件挂载。"
  },
  [SecretSync.Daytona]: {
    name: "Daytona",
    image: "Daytona.png",
    category: "PLATFORM",
    description: "用于 Daytona 沙箱的组织密钥。"
  },
  [SecretSync.Keeper]: {
    name: "Keeper Password Manager",
    image: "Keeper.png",
    category: "PASSWORD MANAGER",
    description: "Keeper Password Manager 共享文件夹中的登录记录。"
  },
  [SecretSync.Jenkins]: {
    name: "Jenkins",
    image: "Jenkins.png",
    category: "CI/CD",
    description: "Jenkins 全局或文件夹存储中的密钥文本凭据。"
  },
  [SecretSync.Coolify]: {
    name: "Coolify",
    image: "Coolify.png",
    category: "HOSTING",
    description: "Coolify 应用、服务和数据库的环境变量。"
  },
  [SecretSync.Buildkite]: {
    name: "Buildkite",
    image: "Buildkite.png",
    category: "CI/CD",
    description: "Buildkite 集群中的密钥。"
  }
};

// A folder's path relative to a sync's source folder, eg "api/payments" for "/backend/api/payments"
// synced from "/backend", and "" for the source folder itself.
export const getSecretSyncRelativeFolder = (path: string, secretPath: string) =>
  path.split("/").filter(Boolean).slice(secretPath.split("/").filter(Boolean).length).join("/");

export const applySecretSyncKeySchema = (
  schema: string | undefined,
  key: string,
  environment: string
) =>
  schema ? schema.replaceAll("{{secretKey}}", key).replaceAll("{{environment}}", environment) : key;

export const POPULAR_SECRET_SYNCS: SecretSync[] = [
  SecretSync.AWSParameterStore,
  SecretSync.GCPSecretManager,
  SecretSync.Vercel,
  SecretSync.GitHub
];

export const SECRET_SYNC_CONNECTION_MAP: Record<SecretSync, AppConnection> = {
  [SecretSync.AWSParameterStore]: AppConnection.AWS,
  [SecretSync.AWSSecretsManager]: AppConnection.AWS,
  [SecretSync.GitHub]: AppConnection.GitHub,
  [SecretSync.GCPSecretManager]: AppConnection.GCP,
  [SecretSync.AzureKeyVault]: AppConnection.AzureKeyVault,
  [SecretSync.AzureAppConfiguration]: AppConnection.AzureAppConfiguration,
  [SecretSync.AzureDevOps]: AppConnection.AzureDevOps,
  [SecretSync.Databricks]: AppConnection.Databricks,
  [SecretSync.Humanitec]: AppConnection.Humanitec,
  [SecretSync.TerraformCloud]: AppConnection.TerraformCloud,
  [SecretSync.Camunda]: AppConnection.Camunda,
  [SecretSync.Vercel]: AppConnection.Vercel,
  [SecretSync.Windmill]: AppConnection.Windmill,
  [SecretSync.HCVault]: AppConnection.HCVault,
  [SecretSync.TeamCity]: AppConnection.TeamCity,
  [SecretSync.OCIVault]: AppConnection.OCI,
  [SecretSync.OnePass]: AppConnection.OnePass,
  [SecretSync.Heroku]: AppConnection.Heroku,
  [SecretSync.Render]: AppConnection.Render,
  [SecretSync.Flyio]: AppConnection.Flyio,
  [SecretSync.GitLab]: AppConnection.GitLab,
  [SecretSync.CloudflarePages]: AppConnection.Cloudflare,
  [SecretSync.CloudflareWorkers]: AppConnection.Cloudflare,
  [SecretSync.CloudflareSecretsStore]: AppConnection.Cloudflare,
  [SecretSync.Convex]: AppConnection.Convex,
  [SecretSync.Supabase]: AppConnection.Supabase,
  [SecretSync.Rundeck]: AppConnection.Rundeck,
  [SecretSync.Portainer]: AppConnection.Portainer,
  [SecretSync.Zabbix]: AppConnection.Zabbix,
  [SecretSync.Railway]: AppConnection.Railway,
  [SecretSync.Checkly]: AppConnection.Checkly,
  [SecretSync.DigitalOceanAppPlatform]: AppConnection.DigitalOcean,
  [SecretSync.Netlify]: AppConnection.Netlify,
  [SecretSync.Northflank]: AppConnection.Northflank,
  [SecretSync.Bitbucket]: AppConnection.Bitbucket,
  [SecretSync.LaravelForge]: AppConnection.LaravelForge,
  [SecretSync.Chef]: AppConnection.Chef,
  [SecretSync.OctopusDeploy]: AppConnection.OctopusDeploy,
  [SecretSync.CircleCI]: AppConnection.CircleCI,
  [SecretSync.AzureEntraIdScim]: AppConnection.AzureEntraId,
  [SecretSync.ExternalInfisical]: AppConnection.ExternalInfisical,
  [SecretSync.OVH]: AppConnection.OVH,
  [SecretSync.Devin]: AppConnection.Devin,
  [SecretSync.Ona]: AppConnection.Ona,
  [SecretSync.TravisCI]: AppConnection.TravisCI,
  [SecretSync.Snowflake]: AppConnection.Snowflake,
  [SecretSync.TriggerDev]: AppConnection.TriggerDev,
  [SecretSync.HasuraCloud]: AppConnection.HasuraCloud,
  [SecretSync.Qovery]: AppConnection.Qovery,
  [SecretSync.Cloud66]: AppConnection.Cloud66,
  [SecretSync.Spacelift]: AppConnection.Spacelift,
  [SecretSync.Daytona]: AppConnection.Daytona,
  [SecretSync.Keeper]: AppConnection.Keeper,
  [SecretSync.Jenkins]: AppConnection.Jenkins,
  [SecretSync.Coolify]: AppConnection.Coolify,
  [SecretSync.Buildkite]: AppConnection.Buildkite
};

export const SECRET_SYNC_INITIAL_SYNC_BEHAVIOR_MAP: Record<
  SecretSyncInitialSyncBehavior,
  (destinationName: string) => { name: string; description: string }
> = {
  [SecretSyncInitialSyncBehavior.OverwriteDestination]: (destinationName: string) => ({
    name: "Overwrite Destination Secrets",
    description: `Infisical 将覆盖 ${destinationName} 目标中的所有密钥，并移除 Infisical 中不存在的密钥。`
  }),
  [SecretSyncInitialSyncBehavior.ImportPrioritizeSource]: (destinationName: string) => ({
    name:
      destinationName === "Infisical"
        ? "Import Destination Secrets - Prioritize Source (This Instance) Values"
        : "Import Destination Secrets - Prioritize Infisical Values",
    description: `Infisical 将在同步前导入 ${destinationName} 目标中已有的所有密钥；当密钥冲突时，优先使用 Infisical 的值而非 ${destinationName}。`
  }),
  [SecretSyncInitialSyncBehavior.ImportPrioritizeDestination]: (destinationName: string) => ({
    name:
      destinationName === "Infisical"
        ? "Import Destination Secrets - Prioritize Destination (Remote Instance) Values"
        : `Import Destination Secrets - Prioritize ${destinationName} Values`,
    description: `Infisical 将在同步前导入 ${destinationName} 目标中已有的所有密钥；当密钥冲突时，优先使用 ${destinationName} 的值而非 Infisical。`
  })
};

export const SECRET_SYNC_IMPORT_BEHAVIOR_MAP: Record<
  SecretSyncImportBehavior,
  (destinationName: string) => { name: string; description: string }
> = {
  [SecretSyncImportBehavior.PrioritizeSource]: (destinationName: string) => ({
    name:
      destinationName === "Infisical"
        ? "Prioritize Source (This Instance) Values"
        : "Prioritize Infisical Values",
    description: `Infisical 将导入 ${destinationName} 目标中已有的所有密钥；当密钥冲突时，优先使用 Infisical 的值而非 ${destinationName}。`
  }),
  [SecretSyncImportBehavior.PrioritizeDestination]: (destinationName: string) => ({
    name:
      destinationName === "Infisical"
        ? "Prioritize Destination (Remote Instance) Values"
        : `Prioritize ${destinationName} Values`,
    description: `Infisical 将导入 ${destinationName} 目标中已有的所有密钥；当密钥冲突时，优先使用 ${destinationName} 的值而非 Infisical。`
  })
};

export const HUMANITEC_SYNC_SCOPES: Record<
  HumanitecSyncScope,
  { name: string; description: string }
> = {
  [HumanitecSyncScope.Application]: {
    name: "Application",
    description:
      "Infisical 将把密钥作为应用级共享值同步到指定的 Humanitec 应用。"
  },
  [HumanitecSyncScope.Environment]: {
    name: "Environment",
    description:
      "Infisical 将把密钥作为环境级共享值同步到指定的 Humanitec 应用环境。"
  }
};

export const GITHUB_SYNC_SECRET_TYPES: Record<
  GitHubSyncSecretType,
  { name: string; description: string }
> = {
  [GitHubSyncSecretType.Actions]: {
    name: "Actions",
    description:
      "GitHub Actions 工作流可用的密钥。支持组织、仓库和仓库环境范围。"
  },
  [GitHubSyncSecretType.Dependabot]: {
    name: "Dependabot",
    description:
      "Dependabot 可用的密钥，例如私有镜像仓库凭据。支持组织和仓库范围。"
  },
  [GitHubSyncSecretType.Codespaces]: {
    name: "Codespaces",
    description:
      "GitHub Codespaces 中可用的密钥。支持组织和仓库范围。不适用于 GitHub Enterprise Server。"
  }
};

// Responses from before secretType existed omit it, and those syncs are Actions syncs
export const getGitHubSyncSecretTypeName = (secretType?: GitHubSyncSecretType) =>
  GITHUB_SYNC_SECRET_TYPES[secretType ?? GitHubSyncSecretType.Actions].name;

export const GCP_SYNC_SCOPES: Record<GcpSyncScope, { name: string; description: string }> = {
  [GcpSyncScope.Global]: {
    name: "Global",
    description: "密钥将全局同步，在所有项目区域中均可用。"
  },
  [GcpSyncScope.Region]: {
    name: "Region",
    description: "密钥将同步到指定区域。"
  }
};

export const RENDER_SYNC_SCOPES: Record<RenderSyncScope, { name: string; description: string }> = {
  [RenderSyncScope.Service]: {
    name: "Service",
    description: "Infisical 将把密钥同步到指定的 Render 服务。"
  },
  [RenderSyncScope.EnvironmentGroup]: {
    name: "EnvironmentGroup",
    description: "Infisical 将把密钥同步到指定的 Render 环境组。"
  }
};

export const CLOUDFLARE_SECRETS_STORE_SCOPE_LABELS: Record<CloudflareSecretsStoreScope, string> = {
  [CloudflareSecretsStoreScope.Workers]: "Workers",
  [CloudflareSecretsStoreScope.AiGateway]: "AI Gateway",
  [CloudflareSecretsStoreScope.Containers]: "Containers"
};

export const CLOUDFLARE_PAGES_VARIABLE_TYPE_LABELS: Record<CloudflarePagesVariableType, string> = {
  [CloudflarePagesVariableType.Secret]: "Secret",
  [CloudflarePagesVariableType.Text]: "Text"
};

export const CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS: Record<
  CloudflareWorkersVariableType,
  string
> = {
  [CloudflareWorkersVariableType.Secret]: "Secret",
  [CloudflareWorkersVariableType.Text]: "Text",
  [CloudflareWorkersVariableType.Json]: "JSON"
};

export const JENKINS_SYNC_SCOPE_LABELS: Record<JenkinsSyncScope, string> = {
  [JenkinsSyncScope.Global]: "Global",
  [JenkinsSyncScope.Folder]: "Folder"
};

export const COOLIFY_RESOURCE_TYPE_LABELS: Record<CoolifyResourceType, string> = {
  [CoolifyResourceType.Application]: "Application",
  [CoolifyResourceType.Service]: "Service",
  [CoolifyResourceType.Database]: "Database"
};

export const COOLIFY_SYNC_SCOPE_LABELS: Record<CoolifySyncScope, string> = {
  [CoolifySyncScope.Production]: "Production",
  [CoolifySyncScope.Preview]: "Preview Deployments"
};

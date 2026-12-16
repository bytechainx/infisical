import type { FieldValues } from "react-hook-form";
import { z } from "zod";

import {
  APP_CONNECTION_MAP,
  buildGitHubAppUrl,
  buildGitHubHostUrl
} from "@app/helpers/appConnections";
import { isInfisicalCloud } from "@app/helpers/platform";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { GitLabAccessTokenType } from "@app/hooks/api/appConnections/gitlab/types";
import { AwsConnectionMethod } from "@app/hooks/api/appConnections/types/aws-connection";
import { BitbucketConnectionMethod } from "@app/hooks/api/appConnections/types/bitbucket-connection";
import { GitHubConnectionMethod } from "@app/hooks/api/appConnections/types/github-connection";
import { GitHubIacConnectionMethod } from "@app/hooks/api/appConnections/types/github-iac-connection";
import { GitHubRadarConnectionMethod } from "@app/hooks/api/appConnections/types/github-radar-connection";
import { GitLabConnectionMethod } from "@app/hooks/api/appConnections/types/gitlab-connection";
import { PostgresConnectionMethod } from "@app/hooks/api/appConnections/types/postgres-connection";
import type { TGitHubApp } from "@app/hooks/api/gitHubApps/types";
import {
  awsConnectionFormSchema,
  bitbucketApiTokenConnectionFormSchema,
  gitHubConnectionFormSchema,
  gitHubRadarConnectionFormSchema,
  gitHubIacConnectionFormSchema,
  gitLabConnectionFormSchema,
  postgresConnectionFormSchema
} from "@app/lib/schemas/app-connections";
import type {
  AppConnectionFieldPreset,
  AppConnectionPreset
} from "@app/pages/v4/components/app-connection-form";

import { platformManagedField } from "./databases";
import { methodLabel } from "./shared";

const isGitHubServer = (values: FieldValues) => values.credentials?.instanceType === "server";

const gitHubHostField: AppConnectionFieldPreset = {
  name: "credentials.host",
  label: "实例主机名",
  mono: true,
  placeholder: "github.mycompany.com"
};

const gitHubInstanceFields: AppConnectionFieldPreset[] = [
  {
    name: "credentials.instanceType",
    label: "实例类型",
    kind: "select",
    options: [
      { value: "cloud", label: "GitHub Cloud" },
      { value: "server", label: "GitHub Enterprise Server" }
    ]
  },
  { ...gitHubHostField, visible: isGitHubServer },
  {
    ...gitHubHostField,
    optional: true,
    description: "使用 github.com 请留空。",
    visible: (values) => !isGitHubServer(values)
  }
];

const gitHubHost = (values: FieldValues) => values.credentials?.host as string | undefined;

const gitHubInstance = (stored: Record<string, unknown>) => ({
  instanceType: stored.instanceType === "server" ? "server" : "cloud",
  ...(typeof stored.host === "string" && stored.host && { host: stored.host })
});

/** Select value for the instance's shared GitHub App, which has no id. */
export const INSTANCE_GITHUB_APP = "instance";

export const gitHubPreset = (apps: readonly TGitHubApp[] = []): AppConnectionPreset => {
  const shared = apps.find((app) => app.id === null);
  const picked = (values: FieldValues) => {
    const id = values.credentials?.gitHubAppId;
    return id === INSTANCE_GITHUB_APP ? shared : apps.find((app) => app.id && app.id === id);
  };
  const appField: AppConnectionFieldPreset = {
    name: "credentials.gitHubAppId",
    label: "GitHub App",
    kind: "select",
    options: apps.map((app) => ({
      value: app.id ?? INSTANCE_GITHUB_APP,
      label: app.name,
      group: app.id ? "Private" : "Instance",
      description: `${app.id ? (app.owner ?? "Private") : "Server admin"}，被 ${app.connectionCount} 个连接${app.connectionCount === 1 ? "" : "s"}使用`
    }))
  };
  return {
    app: AppConnection.GitHub,
    name: APP_CONNECTION_MAP[AppConnection.GitHub].name,
    schema: (apps.length
      ? gitHubConnectionFormSchema.and(
          z.object({ credentials: z.object({ gitHubAppId: z.string().optional() }) })
        )
      : gitHubConnectionFormSchema
    ).superRefine((values, ctx) => {
      const host = (values.credentials as { host?: string }).host?.trim().toLowerCase();
      if (
        isInfisicalCloud() &&
        values.method !== GitHubConnectionMethod.Pat &&
        host &&
        host !== "github.com"
      )
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["credentials", "host"],
          message:
            "GitHub App and OAuth with a custom host are only supported on self-hosted Infisical."
        });
    }),
    values: { gatewayId: null, gatewayPoolId: null },
    methods: [
      {
        value: GitHubConnectionMethod.App,
        label: methodLabel(GitHubConnectionMethod.App),
        credentials: {
          instanceType: "cloud",
          host: "",
          ...(apps.length > 0 && { gitHubAppId: shared ? INSTANCE_GITHUB_APP : apps[0].id })
        },
        fields: apps.length ? [appField, ...gitHubInstanceFields] : gitHubInstanceFields,
        ...(apps.length > 0 && {
          fromStored: (stored) => ({
            ...stored,
            gitHubAppId: stored.gitHubAppId ?? INSTANCE_GITHUB_APP
          })
        }),
        redirect: {
          submitLabel: "Connect to GitHub",
          href: ({ values, option }) => {
            const slug =
              picked(values)?.slug ??
              (typeof option?.appClientSlug === "string" ? option.appClientSlug : undefined);
            return slug
              ? `${buildGitHubAppUrl(slug, gitHubHost(values), values.credentials?.instanceType)}/installations/new`
              : undefined;
          },
          unconfigured: "This server has no GitHub App configured.",
          refuse: (callback) =>
            callback.installation_id
              ? undefined
              : "The GitHub App was not installed. If you requested it on an organization, an owner may need to approve the installation first. Complete the installation and try again.",
          credentials: ({ callback, stored }) => ({
            code: callback.code ?? "",
            installationId: callback.installation_id ?? "",
            ...gitHubInstance(stored),
            ...(typeof stored.gitHubAppId === "string" &&
              stored.gitHubAppId !== INSTANCE_GITHUB_APP && { gitHubAppId: stored.gitHubAppId })
          })
        }
      },
      {
        value: GitHubConnectionMethod.OAuth,
        label: methodLabel(GitHubConnectionMethod.OAuth),
        credentials: { instanceType: "cloud", host: "" },
        fields: gitHubInstanceFields,
        redirect: {
          submitLabel: "Connect to GitHub",
          href: ({ values, option }) => {
            if (typeof option?.oauthClientId !== "string" || !option.oauthClientId)
              return undefined;
            const query = new URLSearchParams({
              client_id: option.oauthClientId,
              response_type: "code",
              scope: "repo,admin:org",
              redirect_uri: `${window.location.origin}/organization/app-connections/github/oauth/callback`
            });
            return `${buildGitHubHostUrl(gitHubHost(values))}/login/oauth/authorize?${query}`;
          },
          unconfigured: "This server has no GitHub OAuth application configured.",
          credentials: ({ callback, stored }) => ({
            code: callback.code ?? "",
            ...gitHubInstance(stored)
          })
        }
      },
      {
        value: GitHubConnectionMethod.Pat,
        label: methodLabel(GitHubConnectionMethod.Pat),
        credentials: { instanceType: "cloud", host: "", personalAccessToken: "" },
        fields: [
          ...gitHubInstanceFields,
          {
            name: "credentials.personalAccessToken",
            label: "个人访问令牌",
            kind: "secret"
          }
        ],
        toPayload: ({ host, ...credentials }) => ({ ...credentials, ...(host ? { host } : {}) })
      }
    ]
  };
};

/** Main's assume role hint in Agent Vault projects, which send the project ID as the External ID. */
export const withAwsExternalId = (preset: AppConnectionPreset, projectId: string) => ({
  ...preset,
  methods: preset.methods.map((method) => ({
    ...method,
    fields: method.fields.map((spec) =>
      spec.name === "credentials.roleArn"
        ? {
            ...spec,
            description: `Infisical 代入此角色时会将本项目 ID（${projectId}）作为 External ID 发送。请使用 sts:ExternalId 条件在角色的信任策略中要求该值。`
          }
        : spec
    )
  }))
});

export const CORE_PRESETS: Partial<Record<AppConnection, AppConnectionPreset>> = {
  [AppConnection.GitHub]: gitHubPreset(),
  [AppConnection.GitHubRadar]: {
    app: AppConnection.GitHubRadar,
    name: APP_CONNECTION_MAP[AppConnection.GitHubRadar].name,
    schema: gitHubRadarConnectionFormSchema,
    methods: [
      {
        value: GitHubRadarConnectionMethod.App,
        label: methodLabel(GitHubRadarConnectionMethod.App),
        credentials: {},
        fields: [],
        redirect: {
          submitLabel: "Connect to GitHub",
          href: ({ option }) =>
            typeof option?.appClientSlug === "string" && option.appClientSlug
              ? `https://github.com/apps/${encodeURIComponent(option.appClientSlug)}/installations/new`
              : undefined,
          unconfigured: "This server has no GitHub App configured for GitHub Radar.",
          credentials: ({ callback }) => ({
            code: callback.code ?? "",
            installationId: callback.installation_id ?? ""
          })
        }
      }
    ]
  },
  [AppConnection.GitHubIac]: {
    app: AppConnection.GitHubIac,
    name: APP_CONNECTION_MAP[AppConnection.GitHubIac].name,
    schema: gitHubIacConnectionFormSchema,
    methods: [
      {
        value: GitHubIacConnectionMethod.App,
        label: methodLabel(GitHubIacConnectionMethod.App),
        credentials: {},
        fields: [],
        redirect: {
          submitLabel: "Connect to GitHub",
          href: ({ option }) =>
            typeof option?.appClientSlug === "string" && option.appClientSlug
              ? `https://github.com/apps/${encodeURIComponent(option.appClientSlug)}/installations/new`
              : undefined,
          unconfigured: "This server has no GitHub App configured for GitHub IaC.",
          credentials: ({ callback }) => ({
            code: callback.code ?? "",
            installationId: callback.installation_id ?? ""
          })
        }
      }
    ]
  },
  [AppConnection.AWS]: {
    app: AppConnection.AWS,
    name: APP_CONNECTION_MAP[AppConnection.AWS].name,
    schema: awsConnectionFormSchema,
    methods: [
      {
        value: AwsConnectionMethod.AssumeRole,
        label: methodLabel(AwsConnectionMethod.AssumeRole),
        description: "未存储任何长期密钥。",
        credentials: { roleArn: "", stsEndpoint: "" },
        fields: [
          {
            name: "credentials.roleArn",
            label: "角色 ARN",
            mono: true,
            placeholder: "arn:aws:iam::123456789012:role/infisical"
          },
          {
            name: "credentials.stsEndpoint",
            label: "STS 端点",
            mono: true,
            optional: true,
            placeholder: "https://sts.amazonaws.com",
            description:
              "覆盖 Infisical 在代入角色时调用的 AWS STS 端点，例如用于 VPC (PrivateLink)、GovCloud、中国区、FIPS 或固定区域端点。留空则使用默认值。"
          }
        ]
      },
      {
        value: AwsConnectionMethod.AccessKey,
        label: methodLabel(AwsConnectionMethod.AccessKey),
        description: "使用长期有效的 IAM 用户访问密钥。",
        credentials: { accessKeyId: "", secretAccessKey: "" },
        fields: [
          { name: "credentials.accessKeyId", label: "访问密钥 ID", mono: true },
          { name: "credentials.secretAccessKey", label: "密钥访问密钥", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.Bitbucket]: {
    app: AppConnection.Bitbucket,
    name: APP_CONNECTION_MAP[AppConnection.Bitbucket].name,
    schema: bitbucketApiTokenConnectionFormSchema,
    methods: [
      {
        value: BitbucketConnectionMethod.ApiToken,
        label: methodLabel(BitbucketConnectionMethod.ApiToken),
        credentials: { email: "", apiToken: "" },
        fields: [
          { name: "credentials.email", label: "邮箱", placeholder: "user@example.com" },
          { name: "credentials.apiToken", label: "API 令牌", kind: "secret" }
        ]
      }
    ]
  },
  [AppConnection.GitLab]: {
    app: AppConnection.GitLab,
    name: APP_CONNECTION_MAP[AppConnection.GitLab].name,
    schema: gitLabConnectionFormSchema,
    methods: [
      {
        value: GitLabConnectionMethod.AccessToken,
        label: methodLabel(GitLabConnectionMethod.AccessToken),
        credentials: {
          instanceUrl: "",
          accessTokenType: GitLabAccessTokenType.Personal,
          accessToken: ""
        },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            optional: true,
            placeholder: "https://gitlab.com",
            description: "使用 gitlab.com 请留空。"
          },
          {
            name: "credentials.accessTokenType",
            label: "令牌类型",
            kind: "select",
            createOnly: true,
            options: [
              { value: GitLabAccessTokenType.Personal, label: "个人" },
              { value: GitLabAccessTokenType.Group, label: "组" },
              { value: GitLabAccessTokenType.Project, label: "项目" }
            ]
          },
          { name: "credentials.accessToken", label: "访问令牌", kind: "secret" }
        ]
      },
      {
        value: GitLabConnectionMethod.OAuth,
        label: methodLabel(GitLabConnectionMethod.OAuth),
        credentials: { instanceUrl: "" },
        fields: [
          {
            name: "credentials.instanceUrl",
            label: "实例地址",
            mono: true,
            optional: true,
            placeholder: "https://gitlab.com",
            description: "使用 gitlab.com 请留空。"
          }
        ],
        redirect: {
          submitLabel: "Connect to GitLab",
          href: ({ values, option }) => {
            if (typeof option?.oauthClientId !== "string" || !option.oauthClientId)
              return undefined;
            const base =
              (values.credentials?.instanceUrl as string | undefined)?.trim().replace(/\/+$/, "") ||
              "https://gitlab.com";
            const query = new URLSearchParams({
              client_id: option.oauthClientId,
              redirect_uri: `${window.location.origin}/organization/app-connections/gitlab/oauth/callback`,
              response_type: "code"
            });
            return `${base}/oauth/authorize?${query}`;
          },
          unconfigured: "This server has no GitLab OAuth application configured.",
          credentials: ({ callback, stored }) => ({
            code: callback.code ?? "",
            instanceUrl: (stored.instanceUrl as string | undefined) || undefined
          })
        }
      }
    ]
  },
  [AppConnection.Postgres]: {
    app: AppConnection.Postgres,
    name: APP_CONNECTION_MAP[AppConnection.Postgres].name,
    schema: postgresConnectionFormSchema,
    values: { gatewayId: null, gatewayPoolId: null, isPlatformManagedCredentials: false },
    methods: [
      {
        value: PostgresConnectionMethod.UsernameAndPassword,
        label: methodLabel(PostgresConnectionMethod.UsernameAndPassword),
        credentials: {
          host: "",
          port: 5432,
          database: "default",
          username: "",
          password: "",
          sslEnabled: true,
          sslRejectUnauthorized: true,
          sslCertificate: ""
        },
        fields: [
          { name: "credentials.host", label: "主机", mono: true, placeholder: "db.example.com" },
          { name: "credentials.port", label: "端口", kind: "number" },
          { name: "credentials.database", label: "数据库", mono: true },
          { name: "credentials.username", label: "用户名", mono: true },
          { name: "credentials.password", label: "密码", kind: "secret" },
          { name: "credentials.sslEnabled", label: "使用 SSL", kind: "switch" },
          {
            name: "credentials.sslRejectUnauthorized",
            label: "拒绝未授权证书",
            kind: "switch",
            description:
              "仅当服务器具有有效且受信任的 SSL 证书时，Infisical 才会连接。",
            visible: (values) => Boolean(values.credentials?.sslEnabled)
          },
          {
            name: "credentials.sslCertificate",
            label: "CA 证书",
            kind: "textarea",
            optional: true,
            visible: (values) => Boolean(values.credentials?.sslEnabled)
          },
          platformManagedField
        ]
      }
    ]
  }
};

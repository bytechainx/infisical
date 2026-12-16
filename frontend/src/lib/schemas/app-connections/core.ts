import { z } from "zod";

import { isValidEmail } from "@app/helpers/email";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { GitLabAccessTokenType } from "@app/hooks/api/appConnections/gitlab/types";
import { AwsConnectionMethod } from "@app/hooks/api/appConnections/types/aws-connection";
import { BitbucketConnectionMethod } from "@app/hooks/api/appConnections/types/bitbucket-connection";
import { GitHubConnectionMethod } from "@app/hooks/api/appConnections/types/github-connection";
import { GitHubIacConnectionMethod } from "@app/hooks/api/appConnections/types/github-iac-connection";
import { GitHubRadarConnectionMethod } from "@app/hooks/api/appConnections/types/github-radar-connection";
import { GitLabConnectionMethod } from "@app/hooks/api/appConnections/types/gitlab-connection";
import { PostgresConnectionMethod } from "@app/hooks/api/appConnections/types/postgres-connection";

import {
  BaseSqlUsernameAndPasswordConnectionSchema,
  genericAppConnectionFieldsSchema
} from "./base";

const awsRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.AWS)
});

export const awsConnectionFormSchema = z.discriminatedUnion("method", [
  awsRootSchema.extend({
    method: z.literal(AwsConnectionMethod.AssumeRole),
    credentials: z.object({
      roleArn: z.string().trim().min(1, "角色 ARN 为必填项"),
      stsEndpoint: z
        .string()
        .trim()
        .url("必须是有效的 URL")
        .startsWith("https://", "必须使用 HTTPS")
        .or(z.literal(""))
        .optional()
        .transform((val) => val || undefined)
    })
  }),
  awsRootSchema.extend({
    method: z.literal(AwsConnectionMethod.AccessKey),
    credentials: z.object({
      accessKeyId: z.string().trim().min(1, "Access Key ID 为必填项"),
      secretAccessKey: z.string().trim().min(1, "Secret Access Key 为必填项")
    })
  })
]);

const gitHubRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GitHub),
  method: z.nativeEnum(GitHubConnectionMethod)
});

const gitHubBaseCredentialsSchema = z.union([
  z.object({
    instanceType: z.literal("server"),
    host: z.string().min(1, "服务器实例类型必须填写主机")
  }),
  z.object({
    instanceType: z.literal("cloud").optional(),
    host: z.string().optional()
  })
]);

const gitHubAppSchema = gitHubRootSchema.extend({
  method: z.literal(GitHubConnectionMethod.App),
  credentials: gitHubBaseCredentialsSchema
});

const gitHubOAuthSchema = gitHubRootSchema.extend({
  method: z.literal(GitHubConnectionMethod.OAuth),
  credentials: gitHubBaseCredentialsSchema
});

export const gitHubPatConnectionFormSchema = gitHubRootSchema.extend({
  method: z.literal(GitHubConnectionMethod.Pat),
  credentials: z.union([
    z.object({
      instanceType: z.literal("server"),
      host: z.string().min(1, "服务器实例类型必须填写主机"),
      personalAccessToken: z.string().min(1, "个人访问令牌为必填项")
    }),
    z.object({
      instanceType: z.literal("cloud").optional(),
      host: z.string().optional(),
      personalAccessToken: z.string().min(1, "个人访问令牌为必填项")
    })
  ])
});

export const gitHubConnectionFormSchema = z.discriminatedUnion("method", [
  gitHubAppSchema,
  gitHubOAuthSchema,
  gitHubPatConnectionFormSchema
]);

export const gitHubRadarConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GitHubRadar),
  method: z.nativeEnum(GitHubRadarConnectionMethod)
});
export const gitHubIacConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GitHubIac),
  method: z.nativeEnum(GitHubIacConnectionMethod)
});

const postgresRootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Postgres),
  isPlatformManagedCredentials: z.boolean().optional()
});

export const postgresConnectionFormSchema = z.discriminatedUnion("method", [
  postgresRootSchema.extend({
    method: z.literal(PostgresConnectionMethod.UsernameAndPassword),
    credentials: BaseSqlUsernameAndPasswordConnectionSchema
  })
]);

export const bitbucketApiTokenConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Bitbucket),
  method: z.literal(BitbucketConnectionMethod.ApiToken),
  credentials: z.object({
    email: z.string().trim().min(1, "邮箱为必填项").refine(isValidEmail, "输入有效的邮箱"),
    apiToken: z.string().trim().min(1, "API 令牌为必填项")
  })
});

const gitLabInstanceUrlSchema = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .refine((value) => !value || z.string().url().safeParse(value).success, {
    message: "请输入有效的 URL"
  })
  .optional();

const gitLabOAuthConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GitLab),
  method: z.literal(GitLabConnectionMethod.OAuth),
  credentials: z.object({ instanceUrl: gitLabInstanceUrlSchema })
});

const gitLabAccessTokenConnectionFormSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.GitLab),
  method: z.literal(GitLabConnectionMethod.AccessToken),
  credentials: z.object({
    instanceUrl: gitLabInstanceUrlSchema,
    accessTokenType: z.nativeEnum(GitLabAccessTokenType),
    accessToken: z.string().min(1, "必须填写访问令牌")
  })
});

export const gitLabConnectionFormSchema = z.discriminatedUnion("method", [
  gitLabAccessTokenConnectionFormSchema,
  gitLabOAuthConnectionFormSchema
]);

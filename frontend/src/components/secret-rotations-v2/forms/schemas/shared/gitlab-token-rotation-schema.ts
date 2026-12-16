import { z } from "zod";

import { GitLabTokenScope } from "@app/hooks/api/secretRotationsV2/types/gitlab-service-account-token-rotation";

export const GITLAB_TOKEN_NAME_MAX_LENGTH = 200;
export const GITLAB_TOKEN_DESCRIPTION_MAX_LENGTH = 255;
// two rotation intervals plus padding must fit in GitLab's default maximum token lifetime of 365 days
export const GITLAB_TOKEN_MAX_ROTATION_INTERVAL_DAYS = 180;

export const GitLabTokenRotationParametersSchema = z.object({
  groupId: z.string().trim().min(1, "用户组为必填项"),
  name: z.string().trim().min(1, "令牌名称为必填项").max(GITLAB_TOKEN_NAME_MAX_LENGTH),
  description: z.string().trim().max(GITLAB_TOKEN_DESCRIPTION_MAX_LENGTH).optional(),
  scopes: z.nativeEnum(GitLabTokenScope).array().min(1, "至少需要一个范围")
});

export const GitLabTokenRotationSecretsMappingSchema = z.object({
  tokenId: z.string().trim().min(1, "Token ID 密钥名称为必填项"),
  token: z.string().trim().min(1, "必须填写令牌密钥名称")
});

export const GitLabTokenRotationIntervalSchema = z.coerce
  .number()
  .max(
    GITLAB_TOKEN_MAX_ROTATION_INTERVAL_DAYS,
    `GitLab 令牌将在 365 天内过期，因此间隔最长不能超过 ${GITLAB_TOKEN_MAX_ROTATION_INTERVAL_DAYS} 天`
  );

export enum WebhookType {
  GENERAL = "general",
  SLACK = "slack",
  MICROSOFT_TEAMS = "microsoft-teams"
}

export enum WebhookEvent {
  SecretModified = "secrets.modified",
  SecretRotationFailed = "secrets.rotation-failed",
  HoneyTokenTriggered = "honey-token.triggered",
  ChangeRequestModified = "secrets.change-request.modified",
  AccessRequestModified = "secrets.access-request.modified"
}

export type TWebhookEventMetadata = {
  label: string;
  description: string;
};

export const WEBHOOK_EVENTS = Object.values(WebhookEvent) as WebhookEvent[];

export const DEFAULT_ENABLED_EVENTS = Object.fromEntries(
  WEBHOOK_EVENTS.map((event) => [event, true])
) as Record<WebhookEvent, boolean>;

export const WEBHOOK_EVENT_METADATA: Record<WebhookEvent, TWebhookEventMetadata> = {
  [WebhookEvent.SecretRotationFailed]: {
    label: "密钥轮换失败",
    description: "在密钥轮换失败时触发"
  },
  [WebhookEvent.SecretModified]: {
    label: "密钥已修改",
    description: "在密钥被修改时触发"
  },
  [WebhookEvent.HoneyTokenTriggered]: {
    label: "蜜罐令牌已触发",
    description: "在诱饵令牌被激活时触发"
  },
  [WebhookEvent.ChangeRequestModified]: {
    label: "变更请求已修改",
    description:
      "在密钥变更请求创建、审批、关闭、重新打开或合并时触发"
  },
  [WebhookEvent.AccessRequestModified]: {
    label: "访问请求已修改",
    description: "在访问请求创建、编辑、审批或撤销时触发"
  }
};

export type TWebhook = {
  id: string;
  type: WebhookType;
  projectId: string;
  environment: {
    slug: string;
    name: string;
    id: string;
  };
  envId: string;
  secretPath: string;
  url: string;
  lastStatus: "success" | "failed";
  lastRunErrorMessage?: string;
  isDisabled: boolean;
  eventsFilter: { eventName: WebhookEvent }[];
  createdAt: string;
  updatedAt: string;
};

export type TCreateWebhookDto = {
  projectId: string;
  environment: string;
  webhookUrl: string;
  webhookSecretKey?: string;
  secretPath: string;
  type: WebhookType;
  eventsFilter?: { eventName: WebhookEvent }[];
};

export type TUpdateWebhookDto = {
  webhookId: string;
  projectId: string;
  isDisabled?: boolean;
  eventsFilter?: { eventName: WebhookEvent }[];
};

export type TDeleteWebhookDto = {
  webhookId: string;
  projectId: string;
};

export type TTestWebhookDTO = {
  webhookId: string;
  projectId: string;
};

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { BsSlack } from "react-icons/bs";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  SecretInput
} from "@app/components/v3";
import { useUpdateServerConfig } from "@app/hooks/api";
import { AdminIntegrationsConfig } from "@app/hooks/api/admin/types";

const SLACK_CHANNEL_BOT_SCOPES = [
  "chat:write.public",
  "chat:write",
  "channels:read",
  "groups:read"
];
const SLACK_DIRECT_MESSAGE_BOT_SCOPES = ["im:write", "users:read", "users:read.email"];

const getSlackInteractivityUrl = () =>
  `${window.origin}/api/v1/workflow-integrations/slack/interactions`;

const getCustomSlackAppCreationUrl = () =>
  `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(
    JSON.stringify({
      display_information: {
        name: "Infisical",
        description: "在 Slack 中获取实时 Infisical 更新",
        background_color: "#c2d62b",
        long_description: `This Slack application is designed specifically for use with your self-hosted Infisical instance, allowing seamless integration between your Infisical projects and your Slack workspace. With this integration, your team can stay up-to-date with the latest events, changes, and notifications directly inside Slack.
        - Notifications: Receive real-time updates and alerts about critical events in your Infisical projects. Whether it's a new project being created, updates to secrets, or changes to your team's configuration, you will be promptly notified within the designated Slack channels of your choice.
        - Customization: Tailor the notifications to your team's specific needs by configuring which types of events trigger alerts and in which channels they are sent.
        - Collaboration: Keep your entire team in the loop with notifications that help facilitate more efficient collaboration by ensuring that everyone is aware of important developments in your Infisical projects.

        By integrating Infisical with Slack, you can enhance your workflow by combining the power of secure secrets management with the communication capabilities of Slack.`
      },
      features: {
        app_home: {
          home_tab_enabled: false,
          messages_tab_enabled: true,
          messages_tab_read_only_enabled: true
        },
        bot_user: {
          display_name: "Infisical",
          always_online: true
        }
      },
      oauth_config: {
        redirect_urls: [`${window.origin}/api/v1/workflow-integrations/slack/oauth_redirect`],
        scopes: {
          bot: [...SLACK_CHANNEL_BOT_SCOPES, ...SLACK_DIRECT_MESSAGE_BOT_SCOPES]
        }
      },
      settings: {
        interactivity: {
          is_enabled: true,
          request_url: getSlackInteractivityUrl()
        },
        org_deploy_enabled: false,
        socket_mode_enabled: false,
        token_rotation_enabled: false
      }
    })
  )}`;

const slackFormSchema = z.object({
  clientId: z.string(),
  clientSecret: z.string(),
  signingSecret: z.string().trim().max(256)
});

type TSlackForm = z.infer<typeof slackFormSchema>;

type Props = {
  adminIntegrationsConfig?: AdminIntegrationsConfig;
};

export const SlackIntegrationForm = ({ adminIntegrationsConfig }: Props) => {
  const { mutateAsync: updateAdminServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting, isDirty }
  } = useForm<TSlackForm>({
    resolver: zodResolver(slackFormSchema)
  });

  const onSubmit = async (data: TSlackForm) => {
    await updateAdminServerConfig({
      slackClientId: data.clientId,
      slackClientSecret: data.clientSecret,
      slackSigningSecret: data.signingSecret || undefined
    });

    createNotification({
      text: "已更新管理员 Slack 配置",
      type: "success"
    });
  };

  useEffect(() => {
    if (adminIntegrationsConfig) {
      setValue("clientId", adminIntegrationsConfig.slack.clientId);
      setValue("clientSecret", adminIntegrationsConfig.slack.clientSecret);
      setValue("signingSecret", adminIntegrationsConfig.slack.signingSecret);
    }
  }, [adminIntegrationsConfig]);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="slack-integration" className="data-[state=open]:border-none">
          <AccordionTrigger>
            <div className="flex items-center gap-2">
              <BsSlack className="text-lg" />
              <div className="text-[15px] font-medium">Slack</div>
            </div>
          </AccordionTrigger>
          <AccordionContent className="p-6">
            <div className="flex w-full flex-col gap-4">
              <Alert variant="info">
                <Info />
                <AlertTitle>在启用审批人私信之前创建的 Slack 应用</AlertTitle>
                <AlertDescription>
                  <span>
                    如需允许 PAM 私信审批人，请在 api.slack.com 上更新应用：添加 Bot 权限范围{" "}
                    {SLACK_DIRECT_MESSAGE_BOT_SCOPES.join(", ")}，开启 App Home 消息选项卡，开启交互性（Interactivity）并设置 Request URL{" "}
                    <span className="break-all">{getSlackInteractivityUrl()}</span>，并将签名密钥粘贴到下方。之后由组织管理员重新连接其 Slack 集成。
                  </span>
                </AlertDescription>
              </Alert>
              <div className="max-w-lg text-sm text-label">
                第 1 步：创建您的 Infisical Slack 应用
              </div>
              <div>
                <Button
                  variant="neutral"
                  onClick={() => window.open(getCustomSlackAppCreationUrl())}
                >
                  创建 Slack 应用
                </Button>
              </div>
              <div className="max-w-lg text-sm text-label">
                第 2 步：配置实例级设置以启用与 Slack 的集成。从 Slack 应用的 Basic Information 页面中的 App Credentials 部分复制相关值。
              </div>
              <Controller
                control={control}
                name="clientId"
                render={({ field, fieldState: { error } }) => (
                  <Field className="max-w-96">
                    <FieldLabel htmlFor="slack-client-id">客户端 ID</FieldLabel>
                    <Input
                      id="slack-client-id"
                      {...field}
                      value={field.value || ""}
                      isError={Boolean(error)}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="clientSecret"
                render={({ field, fieldState: { error } }) => (
                  <Field className="max-w-96">
                    <FieldLabel htmlFor="slack-client-secret">客户端密钥</FieldLabel>
                    <SecretInput
                      id="slack-client-secret"
                      {...field}
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="signingSecret"
                render={({ field, fieldState: { error } }) => (
                  <Field className="max-w-96">
                    <FieldLabel htmlFor="slack-signing-secret">签名密钥</FieldLabel>
                    <SecretInput
                      id="slack-signing-secret"
                      {...field}
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                    <FieldDescription>
                      允许 PAM 私信通知审批人并使其能从 Slack 中直接审批。一旦设置，可以更改但无法清除。
                    </FieldDescription>
                    <FieldError>{error?.message}</FieldError>
                  </Field>
                )}
              />
              <div>
                <Button
                  variant="neutral"
                  type="submit"
                  isPending={isSubmitting}
                  isDisabled={!isDirty}
                >
                  保存
                </Button>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </form>
  );
};

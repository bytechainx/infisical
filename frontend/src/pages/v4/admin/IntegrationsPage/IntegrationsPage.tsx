import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";

import { PageTitle } from "@app/components/PageTitle";
import type { AdminIntegrationsConfig } from "@app/hooks/api/admin/types";

import { failed, toast } from "../../access/toast";
import { ProviderLabel } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";

const noop = () => {};

const TEAMS_DOCS =
  "https://infisical.com/docs/documentation/platform/workflow-integrations/microsoft-teams-integration";

const slackAppCreationUrl = () =>
  `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(
    JSON.stringify({
      display_information: {
        name: "Infisical",
        description: "在 Slack 中获取实时 Infisical 更新",
        // v4-check-ignore raw-color -- Slack app manifest value, not a UI color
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
          bot: [
            "chat:write.public",
            "chat:write",
            "channels:read",
            "groups:read",
            "im:write",
            "users:read",
            "users:read.email"
          ]
        }
      },
      settings: {
        interactivity: {
          is_enabled: true,
          request_url: `${window.origin}/api/v1/workflow-integrations/slack/interactions`
        },
        org_deploy_enabled: false,
        socket_mode_enabled: false,
        token_rotation_enabled: false
      }
    })
  )}`;

const SLACK = { name: "Slack", image: "Slack.svg" };
const MICROSOFT_TEAMS = { name: "Microsoft Teams", image: "Microsoft Teams.svg" };

const changed = <T extends Record<string, string>>(draft: T, saved: T) =>
  Object.keys(draft).some((key) => draft[key] !== saved[key]);

const SlackSettings = ({ config }: { config: AdminIntegrationsConfig["slack"] }) => {
  const updateServerConfig = useV4Adapter("admin").useUpdateServerConfig();
  const [saved, setSaved] = useState(config);
  const [draft, setDraft] = useState(config);
  return (
    <SettingsCard
      title={<ProviderLabel provider={SLACK} />}
      description="创建 Infisical Slack 应用，然后从其 Basic Information 页面的 App Credentials 部分复制相应的值。"
      action={
        <Button asChild variant="outline" size="xs" icon="external">
          <a href={slackAppCreationUrl()} target="_blank" rel="noopener noreferrer">
            创建 Slack 应用
          </a>
        </Button>
      }
      dirty={changed(draft, saved)}
      onDiscard={() => setDraft(saved)}
      onSave={async () => {
        await updateServerConfig
          .mutateAsync({
            slackClientId: draft.clientId,
            slackClientSecret: draft.clientSecret,
            slackSigningSecret: draft.signingSecret.trim() || undefined
          })
          .catch((error: unknown) => {
            failed("Slack settings not saved", error);
            throw error;
          });
        setSaved(draft);
        toast({ tone: "ok", title: "Slack 设置已保存" });
      }}
    >
      <Stack gap={16}>
        <Field label="客户端 ID">
          <Input
            mono
            autoComplete="off"
            value={draft.clientId}
            onChange={(event) => setDraft({ ...draft, clientId: event.target.value })}
          />
        </Field>
        <Field label="客户端密钥">
          <SecretInput
            autoComplete="off"
            value={draft.clientSecret}
            onChange={(clientSecret) => setDraft({ ...draft, clientSecret })}
          />
        </Field>
        <Field
          label="签名密钥"
          description="允许 PAM 私信通知审批人并使其能从 Slack 中直接审批。一旦设置，可以更改但无法清除。"
        >
          <SecretInput
            autoComplete="off"
            value={draft.signingSecret}
            onChange={(signingSecret) => setDraft({ ...draft, signingSecret })}
          />
        </Field>
      </Stack>
    </SettingsCard>
  );
};

const MicrosoftTeamsSettings = ({
  config
}: {
  config: AdminIntegrationsConfig["microsoftTeams"];
}) => {
  const updateServerConfig = useV4Adapter("admin").useUpdateServerConfig();
  const [saved, setSaved] = useState(config);
  const [draft, setDraft] = useState(config);
  return (
    <SettingsCard
      title={<ProviderLabel provider={MICROSOFT_TEAMS} />}
      badges={<DocumentationLink href={TEAMS_DOCS} subject="Microsoft Teams integration" />}
      description="创建 Teams 机器人及其 Azure 资源，然后从该机器人的应用注册中复制相应的值。客户端密钥即为机器人的密码。"
      dirty={changed(draft, saved)}
      onDiscard={() => setDraft(saved)}
      onSave={async () => {
        await updateServerConfig
          .mutateAsync({
            microsoftTeamsAppId: draft.appId,
            microsoftTeamsClientSecret: draft.clientSecret,
            microsoftTeamsBotId: draft.botId
          })
          .catch((error: unknown) => {
            failed("Microsoft Teams settings not saved", error);
            throw error;
          });
        setSaved(draft);
        toast({
          tone: "ok",
          title: "已保存 Microsoft Teams 设置",
          description: "更改可能需要最多 5 分钟才能生效。"
        });
      }}
    >
      <Stack gap={16}>
        <Field label="应用程序（客户端）ID">
          <Input
            mono
            autoComplete="off"
            value={draft.appId}
            onChange={(event) => setDraft({ ...draft, appId: event.target.value })}
          />
        </Field>
        <Field
          label="客户端密钥"
          description="位于 Bot 应用注册中的 Certificates & secrets 下。"
        >
          <SecretInput
            autoComplete="off"
            value={draft.clientSecret}
            onChange={(clientSecret) => setDraft({ ...draft, clientSecret })}
          />
        </Field>
        <Field
          label="Microsoft Teams 应用 ID"
          description="位于 Microsoft Teams Developer Portal 的应用概览中。"
        >
          <Input
            mono
            autoComplete="off"
            value={draft.botId}
            onChange={(event) => setDraft({ ...draft, botId: event.target.value })}
          />
        </Field>
      </Stack>
    </SettingsCard>
  );
};

export const IntegrationsPage = () => {
  const { data: config, error } = useV4Adapter("admin").useIntegrationsConfig();
  if (error) throw error;
  return (
    <Stack gap={24}>
      <PageTitle title="集成" />
      <PageHeader
        title="集成"
        description="用于工作流集成的实例级凭据。"
      />
      {config ? (
        <>
          <SlackSettings config={config.slack} />
          <MicrosoftTeamsSettings config={config.microsoftTeams} />
        </>
      ) : (
        <>
          <SettingsCard title={<ProviderLabel provider={SLACK} />} loading onSave={noop} />
          <SettingsCard
            title={<ProviderLabel provider={MICROSOFT_TEAMS} />}
            loading
            onSave={noop}
          />
        </>
      )}
    </Stack>
  );
};

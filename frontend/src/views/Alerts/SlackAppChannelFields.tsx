import { useEffect, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Link } from "@tanstack/react-router";

import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { MAX_SLACK_APP_CHANNELS, TAlertSlackChannel, TChannelsForm } from "@app/hooks/api/alerts";
import {
  useGetSlackIntegrationChannels,
  useGetWorkflowIntegrations
} from "@app/hooks/api/workflowIntegrations/queries";
import {
  WorkflowIntegration,
  WorkflowIntegrationPlatform,
  WorkflowIntegrationStatus
} from "@app/hooks/api/workflowIntegrations/types";

import { getChannelErrors, useChannelPath } from "./channelPath";

type Props = {
  index: number;
};

const SlackChannelsWithoutAccess = ({ index }: Props) => {
  const {
    control,
    formState: { errors }
  } = useFormContext<TChannelsForm>();
  const channelPath = useChannelPath(index);
  const savedChannels = useWatch({ control, name: `${channelPath}.slackChannels` }) ?? [];
  const channelErrors = getChannelErrors(errors, channelPath);

  return (
    <Field>
      <FieldLabel>Slack 频道</FieldLabel>
      <FieldContent>
        {savedChannels.length > 0 && (
          <p className="text-sm text-foreground">
            {savedChannels.map((channel) => `#${channel.name}`).join(", ")}
          </p>
        )}
        <FieldDescription>
          选择 Slack 集成和频道需要读取组织设置的权限。请联系组织管理员，或改为选择 Webhook URL。
        </FieldDescription>
        <FieldError
          errors={[
            channelErrors?.workflowIntegrationId,
            channelErrors?.slackChannels as { message?: string } | undefined
          ]}
        />
      </FieldContent>
    </Field>
  );
};

const SlackChannelPickers = ({ index }: Props) => {
  const { currentOrg } = useOrganization();
  const {
    control,
    setValue,
    formState: { errors }
  } = useFormContext<TChannelsForm>();
  const channelPath = useChannelPath(index);
  const channelErrors = getChannelErrors(errors, channelPath);
  const [isSavedIntegrationDeleted, setIsSavedIntegrationDeleted] = useState(false);

  const workflowIntegrationId = useWatch({
    control,
    name: `${channelPath}.workflowIntegrationId`
  });

  const integrationsQuery = useGetWorkflowIntegrations(currentOrg.id);
  const integrations = (integrationsQuery.data ?? []).filter(
    (integration) =>
      integration.integration === WorkflowIntegrationPlatform.SLACK &&
      integration.status === WorkflowIntegrationStatus.Installed
  );
  const channelsQuery = useGetSlackIntegrationChannels(workflowIntegrationId || undefined);
  const slackChannels = channelsQuery.data ?? [];

  // Only a list fetched after mount proves the saved integration was deleted; a cached one can predate it.
  const { isSuccess, isFetching, isFetchedAfterMount, refetch } = integrationsQuery;
  useEffect(() => {
    if (!isSuccess || !workflowIntegrationId) return;
    if (integrations.some((integration) => integration.id === workflowIntegrationId)) return;
    if (isFetching) return;
    if (!isFetchedAfterMount) {
      refetch();
      return;
    }
    setIsSavedIntegrationDeleted(true);
    setValue(`${channelPath}.workflowIntegrationId`, "", { shouldDirty: true });
  }, [
    isSuccess,
    isFetching,
    isFetchedAfterMount,
    refetch,
    integrations,
    workflowIntegrationId,
    index,
    setValue
  ]);

  const knownChannelIds = new Set(slackChannels.map((channel) => channel.id));
  const archivedChannelIds = new Set(
    slackChannels.filter((channel) => channel.isArchived).map((channel) => channel.id)
  );
  const isMissingChannel = (channel: TAlertSlackChannel) =>
    channelsQuery.isSuccess && !knownChannelIds.has(channel.id);

  const integrationsLink = (
    <Link
      to="/organizations/$orgId/integrations"
      params={{ orgId: currentOrg.id }}
      search={{ selectedTab: "workflow-integrations" }}
      target="_blank"
      className="underline underline-offset-2"
    >
      工作流集成
    </Link>
  );

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${channelPath}-slackIntegration`}>Slack 集成</FieldLabel>
        <FieldContent>
          <Controller
            control={control}
            name={`${channelPath}.workflowIntegrationId`}
            render={({ field }) => {
              const selected = integrations.find((integration) => integration.id === field.value);
              return (
                <Combobox
                  id={`${channelPath}-slackIntegration`}
                  placeholder="选择 Slack 集成..."
                  searchAriaLabel="Search Slack integrations"
                  options={integrations}
                  value={selected ?? null}
                  isLoading={integrationsQuery.isPending}
                  isError={
                    Boolean(channelErrors?.workflowIntegrationId) || integrationsQuery.isError
                  }
                  onPopupOpenChange={(open) => {
                    if (open) integrationsQuery.refetch();
                  }}
                  emptyMessage={
                    integrationsQuery.isError ? (
                      "无法加载 Slack 集成。请关闭此列表并重新打开以重试。"
                    ) : (
                      <span>
                        未找到 Slack 集成。请前往 {integrationsLink} 首先。
                      </span>
                    )
                  }
                  getOptionValue={(integration) => integration.id}
                  getOptionLabel={(integration) => integration.slug}
                  onValueChange={(integration: WorkflowIntegration | null) => {
                    if ((integration?.id ?? "") === field.value) return;
                    setIsSavedIntegrationDeleted(false);
                    field.onChange(integration?.id ?? "");
                    setValue(`${channelPath}.slackChannels`, [], { shouldDirty: true });
                  }}
                />
              );
            }}
          />
          {isSavedIntegrationDeleted && !workflowIntegrationId ? (
            <FieldError
              errors={[
                {
                  message:
                    "The Slack integration this channel posted through was deleted. Select another one."
                }
              ]}
            />
          ) : (
            <FieldError errors={[channelErrors?.workflowIntegrationId]} />
          )}
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${channelPath}-slackChannels`}>Slack 频道</FieldLabel>
        <FieldContent>
          <Controller
            control={control}
            name={`${channelPath}.slackChannels`}
            render={({ field }) => {
              const value = field.value ?? [];
              const isAtLimit = value.length >= MAX_SLACK_APP_CHANNELS;
              return (
                <Combobox
                  multiple
                  id={`${channelPath}-slackChannels`}
                  placeholder={
                    workflowIntegrationId ? "添加 Slack 频道..." : "请先选择集成"
                  }
                  searchAriaLabel="Search Slack channels"
                  options={slackChannels.filter(
                    (channel) =>
                      !channel.isArchived || value.some((selected) => selected.id === channel.id)
                  )}
                  value={value}
                  isDisabled={!workflowIntegrationId}
                  isLoading={Boolean(workflowIntegrationId) && channelsQuery.isPending}
                  isError={Boolean(channelErrors?.slackChannels) || channelsQuery.isError}
                  onPopupOpenChange={(open) => {
                    if (open && workflowIntegrationId) channelsQuery.refetch();
                  }}
                  isOptionDisabled={(channel) =>
                    isAtLimit && !value.some((selected) => selected.id === channel.id)
                  }
                  emptyMessage={
                    channelsQuery.isError
                      ? "无法从 Slack 加载频道。如果此问题持续出现，请在“工作流集成”下重新连接该集成。"
                      : "未找到频道。将 Infisical 应用添加到私有频道后，这些频道就会显示。"
                  }
                  getOptionValue={(channel) => channel.id}
                  getOptionLabel={(channel) => `#${channel.name}`}
                  renderValue={(channel) => {
                    if (isMissingChannel(channel)) {
                      return (
                        <span className="text-warning">#{channel.name} （在 Slack 中未找到）</span>
                      );
                    }
                    if (archivedChannelIds.has(channel.id)) {
                      return <span className="text-warning">#{channel.name} （已归档）</span>;
                    }
                    return `#${channel.name}`;
                  }}
                  onValueChange={(next: TAlertSlackChannel[]) =>
                    field.onChange(next.map(({ id, name }) => ({ id, name })))
                  }
                />
              );
            }}
          />
          <FieldDescription>
            最多 {MAX_SLACK_APP_CHANNELS} 频道。如需向私有频道发送消息，请先在 Slack 中将 Infisical 应用添加到该频道。
          </FieldDescription>
          <FieldError errors={[channelErrors?.slackChannels as { message?: string } | undefined]} />
        </FieldContent>
      </Field>
    </>
  );
};

export const SlackAppChannelFields = ({ index }: Props) => {
  const { permission } = useOrgPermission();
  if (!permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.Settings)) {
    return <SlackChannelsWithoutAccess index={index} />;
  }
  return <SlackChannelPickers index={index} />;
};

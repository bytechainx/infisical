import { useEffect, useState } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { NameLine } from "@infisical/cipher/ui/name-line";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@infisical/cipher/ui/toggle-group";

import { CertificateEnterpriseAlertingUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { isValidEmail } from "@app/helpers/email";
import {
  ADD_MENU_CHANNEL_TYPES,
  ALERT_CHANNEL_TYPE_LABELS,
  AlertChannelType,
  AlertPrincipalType,
  channelFormSchema,
  isWebhookUrlChanged,
  MAX_SLACK_APP_CHANNELS,
  SLACK_CHANNEL_TYPES,
  type TAlertChannelRecipient,
  WEBHOOK_AUTH_FIELDS,
  WebhookAuthType
} from "@app/hooks/api/alerts/types";
import { toChannelInput } from "@app/hooks/api/alerts/utils";
import {
  WorkflowIntegrationPlatform,
  WorkflowIntegrationStatus
} from "@app/hooks/api/workflowIntegrations/types";

import { useOrgId, useOrgPermission } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { ProviderIcon } from "../../components/provider-icon";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license";
import {
  buildNextChannel,
  CHANNEL_ICONS,
  CHANNEL_LOGOS,
  ENTERPRISE_CHANNEL_TYPES,
  KEEP_PLACEHOLDER,
  MAX_CHANNELS,
  normalizeEmail,
  pluralize,
  projectRecipientLabels,
  recipientScopeFor,
  type TRecipientScope,
  type TDraftChannel,
  type TFieldErrors,
  type TMemberEmails,
  toDraftChannel,
  removeIndexedErrors,
  toDraftHeader,
  toFieldErrors,
  toRecipientEmails,
  WEBHOOK_AUTH_COPY,
  withoutErrors
} from "./alert-model";

const NO_AUTH = "none";

type TUpgradeGateRequest = Parameters<ReturnType<typeof useUpgradeGate>["openUpgradeGate"]>[0];

export type TChannelResource = { resourceType: string; resourceId: string | null };

const CERTIFICATE_CHANNEL_UPGRADE: TUpgradeGateRequest = {
  intent: CertificateEnterpriseAlertingUpgradeIntent,
  paywallKey: "cert-manager.application-alert-channels"
};

const ChannelGlyph = ({
  channelType,
  size
}: {
  channelType: AlertChannelType;
  size: "sm" | "md";
}) => {
  const logo = CHANNEL_LOGOS[channelType];
  if (logo) return <ProviderIcon icon={logo} alt="" size={size} />;
  const glyph = CHANNEL_ICONS[channelType];
  return typeof glyph === "string" ? <Icon name={glyph} /> : <Icon icon={glyph} />;
};

export const ChannelTypeLabel = ({ channelType }: { channelType: AlertChannelType }) => (
  <NameLine media={<ChannelGlyph channelType={channelType} size="md" />}>
    {ALERT_CHANNEL_TYPE_LABELS[channelType]}
  </NameLine>
);

export const AddChannelMenu = ({
  channelCount,
  hasEnterprise,
  upgrade = CERTIFICATE_CHANNEL_UPGRADE,
  onAdd
}: {
  channelCount: number;
  hasEnterprise: boolean;
  upgrade?: TUpgradeGateRequest;
  onAdd: (channelType: AlertChannelType) => void;
}) => {
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const { permission } = useOrgPermission();
  const canPickSlackIntegration = permission.can(
    OrgPermissionActions.Read,
    OrgPermissionSubjects.Settings
  );
  const addChannel = (channelType: AlertChannelType) =>
    onAdd(
      channelType === AlertChannelType.SlackApp && !canPickSlackIntegration
        ? AlertChannelType.Slack
        : channelType
    );
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="plus"
            layout="trigger"
            disabledReason={
              channelCount >= MAX_CHANNELS
                ? `An alert can have up to ${MAX_CHANNELS} channels`
                : undefined
            }
          >
            添加渠道
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {ADD_MENU_CHANNEL_TYPES.map((channelType) => {
            const isLocked = !hasEnterprise && ENTERPRISE_CHANNEL_TYPES.includes(channelType);
            return (
              <DropdownMenuItem
                key={channelType}
                onSelect={() => (isLocked ? openUpgradeGate(upgrade) : addChannel(channelType))}
              >
                <ChannelGlyph channelType={channelType} size="sm" />
                {ALERT_CHANNEL_TYPE_LABELS[channelType]}
                {isLocked && <Badge tone="soft">企业版</Badge>}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {upgradeGate}
    </>
  );
};

export type TRecipientGroup = { id: string; name: string };

const GROUP_PREFIX = "group:";

const PROJECT_PRINCIPALS: string[] = [
  AlertPrincipalType.ProjectMembers,
  AlertPrincipalType.ProjectAdmins
];

const EmailRecipientsField = ({
  value,
  onChange,
  error,
  members,
  projectId,
  projectRecipients,
  allowEmailAddresses = true,
  groupOptions,
  scope
}: {
  value: TAlertChannelRecipient[];
  onChange: (recipients: TAlertChannelRecipient[]) => void;
  error?: string;
  members: TMemberEmails;
  projectId?: string;
  projectRecipients?: boolean;
  allowEmailAddresses?: boolean;
  groupOptions?: TRecipientGroup[];
  scope: TRecipientScope;
}) => {
  const recipientLabels = projectRecipientLabels(scope);
  const groupNames = new Map(groupOptions?.map((group) => [group.id, group.name]));
  const projectValues = value
    .filter((recipient) => PROJECT_PRINCIPALS.includes(recipient.principalType))
    .map((recipient) => recipient.principalType as string);
  const emails = toRecipientEmails(value, members);
  const groupRecipients = value.filter(
    (recipient) => recipient.principalType === AlertPrincipalType.Group
  );
  const listedGroups = groupRecipients
    .filter((recipient) => groupNames.has(recipient.principalId))
    .map((recipient) => `${GROUP_PREFIX}${recipient.principalId}`);
  const unlistedGroups = groupRecipients.filter(
    (recipient) => !groupNames.has(recipient.principalId)
  );
  const selected = [...projectValues, ...emails, ...listedGroups];
  const unlistedUsers = value.filter(
    (recipient) =>
      recipient.principalType === AlertPrincipalType.User &&
      !members.emailByUserId.has(recipient.principalId)
  );
  const projectOptions = (projectRecipients ? PROJECT_PRINCIPALS : projectValues).map(
    (principalType) => ({
      value: principalType,
      label: recipientLabels[principalType],
      group: scope.title
    })
  );
  const grouped = projectOptions.length > 0 || Boolean(groupOptions?.length);
  const options = [
    ...projectOptions,
    ...[...new Set([...members.memberIdByEmail.keys(), ...emails])].sort().map((email) => ({
      value: email,
      label: email,
      ...(grouped && { group: "Members" })
    })),
    ...(groupOptions ?? []).map((group) => ({
      value: `${GROUP_PREFIX}${group.id}`,
      label: group.name,
      group: "Groups"
    }))
  ];

  const setEmails = (nextValues: string[]) =>
    onChange([
      ...nextValues.flatMap((entry) => {
        if (PROJECT_PRINCIPALS.includes(entry))
          return projectId
            ? [{ principalType: entry as AlertPrincipalType, principalId: projectId }]
            : [];
        if (entry.startsWith(GROUP_PREFIX))
          return [
            {
              principalType: AlertPrincipalType.Group,
              principalId: entry.slice(GROUP_PREFIX.length)
            }
          ];
        const userId = members.memberIdByEmail.get(entry);
        return [
          userId
            ? { principalType: AlertPrincipalType.User, principalId: userId }
            : { principalType: AlertPrincipalType.Email, principalId: entry }
        ];
      }),
      ...unlistedUsers,
      ...unlistedGroups
    ]);

  const also = [
    unlistedUsers.length ? pluralize(unlistedUsers.length, "more member") : undefined,
    unlistedGroups.length ? pluralize(unlistedGroups.length, "group") : undefined
  ].filter(Boolean);
  const pickableScope = projectId ? scope.noun : "organization";
  const pickable = groupOptions ? `${pickableScope} members or groups` : `${pickableScope} members`;

  return (
    <Field
      wide
      label="接收人"
      error={error ?? members.unavailableReason}
      description={
        [
          allowEmailAddresses
            ? `Pick ${groupOptions ? "members or groups" : "members"}, or type an email address on a verified email domain.`
            : undefined,
          also.length ? `Also sent to ${also.join(" and ")}.` : undefined
        ]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <Combobox
        multiple
        label="接收人"
        options={options}
        value={selected}
        onChange={setEmails}
        placeholder={`选择 ${groupOptions ? "members or groups" : "members"}${allowEmailAddresses ? ", or type an email" : ""}`}
        noMatchText={
          allowEmailAddresses
            ? "No matching members. Type a full email to add it."
            : `No matching ${pickable}.`
        }
        invalid={Boolean(error)}
        onCreate={
          allowEmailAddresses
            ? (query) => {
                const email = normalizeEmail(query);
                if (!isValidEmail(email)) throw new Error("Enter a full email address");
                if (!selected.includes(email)) setEmails([...selected, email]);
              }
            : undefined
        }
      />
    </Field>
  );
};

type TChannelFieldProps = {
  channel: TDraftChannel;
  error: (field: string) => string | undefined;
  onChange: (
    patch: Partial<TDraftChannel>,
    fixErrors?: (errors: TFieldErrors) => TFieldErrors
  ) => void;
};

const WebhookAuthenticationField = ({ channel, error, onChange }: TChannelFieldProps) => {
  const { authType } = channel;
  const isUrlChanged = isWebhookUrlChanged(channel);
  const fields = authType ? WEBHOOK_AUTH_FIELDS[authType] : undefined;
  const hasSavedSecret = Boolean(fields && channel.id && channel[fields.secret.hasSaved]);
  const needsReentry = hasSavedSecret && isUrlChanged;
  let description = "Requests are sent without authentication.";
  if (authType) {
    description =
      needsReentry && fields && !channel[fields.secret.field]
        ? "The URL changed, so enter the credentials again. Saved credentials are only sent to the URL they were saved with."
        : WEBHOOK_AUTH_COPY[authType].description;
  }
  const nameError = fields?.name ? error(fields.name.field) : undefined;
  const secretError = fields ? error(fields.secret.field) : undefined;

  return (
    <Stack gap={12}>
      <Field wide label="认证" description={description}>
        <Select
          label="认证"
          value={authType ?? NO_AUTH}
          options={[
            { value: NO_AUTH, label: "无" },
            ...Object.values(WebhookAuthType).map((type) => ({
              value: type,
              label: WEBHOOK_AUTH_COPY[type].label
            }))
          ]}
          onChange={(value) =>
            onChange({ authType: value === NO_AUTH ? undefined : (value as WebhookAuthType) })
          }
        />
      </Field>
      {fields && (
        <Inline gap={8} align="start" wrap={false}>
          {fields.name && (
            <Field
              wide
              label={fields.name.label}
              error={nameError}
              style={{ flex: 1, minWidth: 0 }}
            >
              <Input
                value={channel[fields.name.field] ?? ""}
                onChange={(event) => onChange({ [fields.name!.field]: event.target.value })}
                placeholder={fields.name.placeholder}
                invalid={Boolean(nameError)}
                autoComplete="off"
              />
            </Field>
          )}
          <Field
            wide
            label={fields.secret.label}
            error={secretError}
            style={{ flex: 1, minWidth: 0 }}
          >
            <SecretInput
              value={channel[fields.secret.field] ?? ""}
              onChange={(value) => onChange({ [fields.secret.field]: value })}
              placeholder={hasSavedSecret && !needsReentry ? KEEP_PLACEHOLDER : undefined}
              invalid={Boolean(secretError)}
            />
          </Field>
        </Inline>
      )}
    </Stack>
  );
};

const WebhookSigningSecretField = ({ channel, error, onChange }: TChannelFieldProps) => {
  const message = error("signingSecret");
  const setEnabled = (enabled: boolean) =>
    onChange({ signingSecretEnabled: enabled, signingSecret: "" });

  return (
    <Field
      wide
      label="签名密钥"
      optional
      error={message}
      description="在 x-infisical-signature 请求头中对每个请求进行签名，以便您的端点验证请求是否来自 Infisical。"
    >
      {channel.signingSecretEnabled ? (
        <Inline gap={8} align="start" wrap={false}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <SecretInput
              aria-label="签名密钥"
              value={channel.signingSecret ?? ""}
              onChange={(value) => onChange({ signingSecret: value })}
              placeholder={channel.id && channel.hasSigningSecret ? KEEP_PLACEHOLDER : undefined}
              invalid={Boolean(message)}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            icon="trash"
            iconOnly
            onClick={() => setEnabled(false)}
          >
            移除签名密钥
          </Button>
        </Inline>
      ) : (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="plus"
            onClick={() => setEnabled(true)}
          >
            添加签名密钥
          </Button>
        </div>
      )}
    </Field>
  );
};

const WebhookHeadersField = ({ channel, error, onChange }: TChannelFieldProps) => {
  const { headers } = channel;
  const setHeader = (headerIndex: number, field: "key" | "value", value: string) =>
    onChange(
      {
        headers: headers.map((header, position) =>
          position === headerIndex ? { ...header, [field]: value } : header
        )
      },
      (errors) => withoutErrors(errors, `headers.${headerIndex}.${field}`)
    );

  return (
    <Field wide label="自定义请求头" optional group>
      <Stack gap={8}>
        {headers.map((header, headerIndex) => {
          const keyError = error(`headers.${headerIndex}.key`);
          const valueError = error(`headers.${headerIndex}.value`);
          return (
            <Inline key={header.uid} gap={8} align="start" wrap={false}>
              <Field wide error={keyError} style={{ width: "40%" }}>
                <Input
                  mono
                  aria-label="请求头名称"
                  placeholder="X-Env"
                  value={header.key}
                  onChange={(event) => setHeader(headerIndex, "key", event.target.value)}
                  invalid={Boolean(keyError)}
                />
              </Field>
              <Field wide error={valueError} style={{ flex: 1, minWidth: 0 }}>
                <Input
                  aria-label="请求头值"
                  placeholder="生产"
                  value={header.value}
                  onChange={(event) => setHeader(headerIndex, "value", event.target.value)}
                  invalid={Boolean(valueError)}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                icon="trash"
                iconOnly
                onClick={() =>
                  onChange({ headers: headers.filter(({ uid }) => uid !== header.uid) }, (errors) =>
                    removeIndexedErrors(errors, "headers.", headerIndex)
                  )
                }
              >
                移除请求头
              </Button>
            </Inline>
          );
        })}
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="plus"
            onClick={() =>
              onChange(
                { headers: [...headers, toDraftHeader({ key: "", value: "" })] },
                (errors) => errors
              )
            }
          >
            添加请求头
          </Button>
        </div>
      </Stack>
    </Field>
  );
};

const SLACK_METHODS = [
  { channelType: AlertChannelType.SlackApp, label: "Slack 应用" },
  { channelType: AlertChannelType.Slack, label: "Webhook 地址" }
];

const SlackMethodSwitch = ({ channel, onChange }: TChannelFieldProps) => {
  const { savedChannel, channelType } = channel;
  const selectMethod = (nextType: AlertChannelType) => {
    if (nextType === channelType) return;
    const isSavedMethod = savedChannel?.channelType === nextType;
    onChange(
      {
        channelType: nextType,
        id: isSavedMethod ? savedChannel.id : undefined,
        hasWebhookUrl: isSavedMethod ? savedChannel.hasWebhookUrl : false
      },
      () => ({})
    );
  };

  return (
    <Stack gap={6}>
      <ToggleGroup
        type="single"
        size="sm"
        aria-label="如何发布到 Slack"
        value={channelType}
        onValueChange={(value) => value && selectMethod(value as AlertChannelType)}
      >
        {SLACK_METHODS.map((method) => (
          <ToggleGroupItem key={method.channelType} value={method.channelType}>
            {method.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {savedChannel && savedChannel.channelType !== channelType && (
        <SmallText muted>保存告警后，将使用新 Slack 频道替换此频道。</SmallText>
      )}
    </Stack>
  );
};

const SlackChannelsWithoutAccess = ({ channel, error }: TChannelFieldProps) => {
  const names = (channel.slackChannels ?? []).map(({ name }) => `#${name}`).join(", ");
  return (
    <Field
      wide
      label="Slack 频道"
      error={error("workflowIntegrationId") ?? error("slackChannels")}
      description="选择 Slack 集成和频道需要读取组织设置的权限。请联系组织管理员，或改为选择 Webhook URL。"
    >
      {names ? <SmallText>{names}</SmallText> : null}
    </Field>
  );
};

const SlackChannelPickers = ({ channel, error, onChange }: TChannelFieldProps) => {
  const orgId = useOrgId();
  const integrationsAdapter = useV4Adapter("projectIntegrations");
  const integrationsQuery = integrationsAdapter.useWorkflowIntegrations(orgId);
  const workflowIntegrationId = channel.workflowIntegrationId ?? "";
  const channelsQuery = integrationsAdapter.useSlackChannels(workflowIntegrationId || undefined);
  const [isSavedIntegrationDeleted, setIsSavedIntegrationDeleted] = useState(false);

  const integrations = (integrationsQuery.data ?? []).filter(
    (integration) =>
      integration.integration === WorkflowIntegrationPlatform.SLACK &&
      integration.status === WorkflowIntegrationStatus.Installed
  );
  const isIntegrationMissing =
    Boolean(integrationsQuery.data) &&
    Boolean(workflowIntegrationId) &&
    !integrations.some((integration) => integration.id === workflowIntegrationId);
  const { isFetching, isFetchedAfterMount, refetch } = integrationsQuery;

  useEffect(() => {
    if (!isIntegrationMissing || isFetching) return;
    if (!isFetchedAfterMount) {
      refetch();
      return;
    }
    setIsSavedIntegrationDeleted(true);
    onChange({ workflowIntegrationId: "" }, (errors) => errors);
  }, [isIntegrationMissing, isFetching, isFetchedAfterMount, refetch, onChange]);

  const selected = channel.slackChannels ?? [];
  const selectedIds = selected.map(({ id }) => id);
  const slackChannels = channelsQuery.data ?? [];
  const knownById = new Map(slackChannels.map((slackChannel) => [slackChannel.id, slackChannel]));
  const isAtLimit = selected.length >= MAX_SLACK_APP_CHANNELS;
  const channelOptions = [
    ...slackChannels
      .filter(({ id, isArchived }) => !isArchived || selectedIds.includes(id))
      .map(({ id, name, isArchived }) => ({
        value: id,
        label: isArchived ? `#${name}（已归档）` : `#${name}`,
        disabled: isAtLimit && !selectedIds.includes(id)
      })),
    ...(channelsQuery.data
      ? selected
          .filter(({ id }) => !knownById.has(id))
          .map(({ id, name }) => ({ value: id, label: `#${name}（在 Slack 中未找到）` }))
      : selected.map(({ id, name }) => ({ value: id, label: `#${name}` })))
  ];

  const integrationError =
    error("workflowIntegrationId") ??
    (isSavedIntegrationDeleted && !workflowIntegrationId
      ? "The Slack integration this channel posted through was deleted. Select another one."
      : undefined);
  const channelsError = error("slackChannels");

  return (
    <>
      <Field
        wide
        label="Slack 集成"
        error={
          integrationError ??
          (integrationsQuery.error ? "Couldn't load Slack integrations." : undefined)
        }
      >
        <Combobox
          label="Slack 集成"
          placeholder="选择 Slack 集成"
          options={integrations.map(({ id, slug }) => ({ value: id, label: slug }))}
          value={workflowIntegrationId}
          loading={integrationsQuery.isPending}
          invalid={Boolean(integrationError)}
          emptyText="未找到 Slack 集成。请先在“工作流集成”下连接一个。"
          onChange={(value) => {
            if (value === workflowIntegrationId) return;
            setIsSavedIntegrationDeleted(false);
            onChange({ workflowIntegrationId: value, slackChannels: [] });
          }}
        />
      </Field>
      <Field
        wide
        label="Slack 频道"
        error={
          channelsError ??
          (channelsQuery.error
            ? "Couldn't load channels from Slack. If this keeps happening, reconnect the integration under Workflow Integrations."
            : undefined)
        }
        description={`最多 ${MAX_SLACK_APP_CHANNELS} 个频道。如需发送至私有频道，请先在 Slack 中将 Infisical 应用添加到该频道。`}
      >
        <Combobox
          multiple
          label="Slack 频道"
          placeholder={workflowIntegrationId ? "添加 Slack 频道" : "请先选择集成"}
          options={channelOptions}
          value={selectedIds}
          disabled={!workflowIntegrationId}
          invalid={Boolean(channelsError)}
          emptyText="未找到频道。将 Infisical 应用添加到私有频道后，这些频道就会显示。"
          onChange={(ids) =>
            onChange({
              slackChannels: ids.flatMap((id) => {
                const match = knownById.get(id) ?? selected.find((entry) => entry.id === id);
                return match ? [{ id: match.id, name: match.name }] : [];
              })
            })
          }
        />
      </Field>
    </>
  );
};

const SlackAppChannelFields = (props: TChannelFieldProps) => {
  const { permission } = useOrgPermission();
  return permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.Settings) ? (
    <SlackChannelPickers {...props} />
  ) : (
    <SlackChannelsWithoutAccess {...props} />
  );
};

const SavedSecretField = ({
  channel,
  error,
  onChange,
  name,
  label,
  placeholder,
  hasSaved
}: TChannelFieldProps & {
  name: "webhookUrl" | "integrationKey" | "token";
  label: string;
  placeholder: string;
  hasSaved: boolean;
}) => {
  const message = error(name);
  return (
    <Field wide label={label} error={message}>
      <SecretInput
        value={channel[name] ?? ""}
        onChange={(value) => onChange({ [name]: value })}
        placeholder={hasSaved ? KEEP_PLACEHOLDER : placeholder}
        invalid={Boolean(message)}
      />
    </Field>
  );
};

const ChannelCard = ({
  channel,
  error,
  onChange,
  projectId,
  alertId,
  members,
  resource,
  projectRecipients,
  allowEmailAddresses,
  groupOptions,
  alertDescription,
  onInvalid,
  onRemove
}: TChannelFieldProps & {
  projectId?: string;
  alertId?: string;
  alertDescription?: string;
  members: TMemberEmails;
  resource: TChannelResource;
  projectRecipients?: boolean;
  allowEmailAddresses?: boolean;
  groupOptions?: TRecipientGroup[];
  onInvalid: (errors: TFieldErrors) => void;
  onRemove: () => void;
}) => {
  const testChannel = useV4Adapter("certManagerSettings").useTestAlertChannel();
  const { channelType } = channel;
  const label = ALERT_CHANNEL_TYPE_LABELS[channelType];
  const isExisting = Boolean(channel.id);
  const fieldProps = { channel, error, onChange };

  const onTest = async () => {
    const parsed = channelFormSchema.safeParse(channel);
    if (!parsed.success) {
      onInvalid(toFieldErrors(parsed.error, () => true));
      return;
    }
    const { config, recipients } = toChannelInput(parsed.data);
    try {
      const result = await testChannel.mutateAsync({
        ...resource,
        projectId,
        alertId,
        channelId: channel.id,
        channelType,
        config,
        recipients,
        description: alertDescription?.trim()
      });
      if (result.success) {
        saved(
          `Test ${label} alert sent${
            result.deliveredTo && result.deliveredTo > 1
              ? ` to ${result.deliveredTo} recipients`
              : ""
          }`
        );
      } else {
        failed(
          `Test ${label} notification failed`,
          new Error(result.error ?? "The channel couldn't be reached.")
        );
      }
    } catch {
      // Request errors are toasted globally.
    }
  };

  return (
    <Card
      title={<ChannelTypeLabel channelType={channelType} />}
      action={
        <Inline gap={8} align="center" wrap={false}>
          <Button type="button" variant="outline" loading={testChannel.isPending} onClick={onTest}>
            发送测试
          </Button>
          <Switch
            aria-label={`${label} 渠道已启用`}
            checked={channel.enabled}
            onCheckedChange={(enabled) => onChange({ enabled })}
          />
          <Button type="button" variant="ghost" icon="trash" iconOnly onClick={onRemove}>
            移除渠道
          </Button>
        </Inline>
      }
    >
      <Stack gap={16}>
        {channelType === AlertChannelType.Email && (
          <EmailRecipientsField
            value={channel.recipients ?? []}
            onChange={(recipients) => onChange({ recipients })}
            error={error("recipients")}
            members={members}
            projectId={projectId}
            projectRecipients={projectRecipients}
            allowEmailAddresses={allowEmailAddresses}
            groupOptions={groupOptions}
            scope={recipientScopeFor(resource.resourceType)}
          />
        )}
        {SLACK_CHANNEL_TYPES.includes(channelType) && <SlackMethodSwitch {...fieldProps} />}
        {channelType === AlertChannelType.SlackApp && <SlackAppChannelFields {...fieldProps} />}
        {channelType === AlertChannelType.Slack && (
          <SavedSecretField
            {...fieldProps}
            name="webhookUrl"
            label="Webhook 地址"
            placeholder="https://hooks.slack.com/..."
            hasSaved={isExisting && Boolean(channel.hasWebhookUrl)}
          />
        )}
        {channelType === AlertChannelType.MicrosoftTeams && (
          <SavedSecretField
            {...fieldProps}
            name="webhookUrl"
            label="Webhook 地址"
            placeholder="https://..."
            hasSaved={isExisting && Boolean(channel.hasWebhookUrl)}
          />
        )}
        {channelType === AlertChannelType.Webhook && (
          <>
            <Field wide label="URL" error={error("url")}>
              <Input
                mono
                value={channel.url ?? ""}
                onChange={(event) => onChange({ url: event.target.value })}
                placeholder="https://example.com/webhook"
                invalid={Boolean(error("url"))}
                autoComplete="off"
              />
            </Field>
            <WebhookAuthenticationField {...fieldProps} />
            <WebhookSigningSecretField {...fieldProps} />
            <WebhookHeadersField {...fieldProps} />
          </>
        )}
        {channelType === AlertChannelType.PagerDuty && (
          <SavedSecretField
            {...fieldProps}
            name="integrationKey"
            label="集成密钥"
            placeholder="32 位集成密钥"
            hasSaved={isExisting && Boolean(channel.hasIntegrationKey)}
          />
        )}
        {channelType === AlertChannelType.IncidentIo && (
          <>
            <Field wide label="URL" error={error("url")}>
              <Input
                mono
                value={channel.url ?? ""}
                onChange={(event) => onChange({ url: event.target.value })}
                placeholder="https://api.incident.io/v2/alert_events/http/..."
                invalid={Boolean(error("url"))}
                autoComplete="off"
              />
            </Field>
            <SavedSecretField
              {...fieldProps}
              name="token"
              label="令牌"
              placeholder="告警源令牌"
              hasSaved={isExisting && Boolean(channel.hasToken) && !isWebhookUrlChanged(channel)}
            />
          </>
        )}
      </Stack>
    </Card>
  );
};

export const ChannelsStep = ({
  channels,
  errors,
  onChange,
  onErrorsChange,
  projectId,
  alertId,
  members,
  hasEnterprise,
  resource,
  upgrade,
  projectRecipients,
  allowEmailAddresses,
  groupOptions,
  alertDescription
}: {
  channels: TDraftChannel[];
  errors: TFieldErrors;
  onChange: (channels: TDraftChannel[]) => void;
  onErrorsChange: (errors: TFieldErrors) => void;
  projectId?: string;
  alertId?: string;
  members: TMemberEmails;
  hasEnterprise: boolean;
  resource: TChannelResource;
  upgrade?: TUpgradeGateRequest;
  projectRecipients?: boolean;
  allowEmailAddresses?: boolean;
  groupOptions?: TRecipientGroup[];
  alertDescription?: string;
}) => (
  <Stack gap={16}>
    <Inline gap={12} justify="between" align="center" wrap={false}>
      <SmallText muted>{channels.length > 0 && pluralize(channels.length, "channel")}</SmallText>
      <AddChannelMenu
        channelCount={channels.length}
        hasEnterprise={hasEnterprise}
        upgrade={upgrade}
        onAdd={(channelType) =>
          onChange([...channels, toDraftChannel(buildNextChannel(channels, channelType))])
        }
      />
    </Inline>
    {channels.length === 0 ? (
      <EmptyState
        size="sm"
        icon="bell"
        title="暂无频道"
        description="添加一个频道以选择此告警的发送目标。"
      />
    ) : (
      channels.map((channel, index) => (
        <ChannelCard
          key={channel.uid}
          channel={channel}
          alertDescription={alertDescription}
          error={(field) => errors[`${index}.${field}`]}
          onChange={(patch, fixErrors) => {
            onChange(
              channels.map((entry) => (entry.uid === channel.uid ? { ...entry, ...patch } : entry))
            );
            const prefix = `${index}.`;
            const own = Object.fromEntries(
              Object.entries(errors)
                .filter(([key]) => key.startsWith(prefix))
                .map(([key, message]) => [key.slice(prefix.length), message])
            );
            const fixed = fixErrors
              ? fixErrors(own)
              : Object.keys(patch).reduce((next, field) => withoutErrors(next, field), own);
            onErrorsChange({
              ...withoutErrors(errors, String(index)),
              ...Object.fromEntries(
                Object.entries(fixed).map(([key, message]) => [`${prefix}${key}`, message])
              )
            });
          }}
          onInvalid={(channelErrors) =>
            onErrorsChange({
              ...withoutErrors(errors, String(index)),
              ...Object.fromEntries(
                Object.entries(channelErrors).map(([field, message]) => [
                  `${index}.${field}`,
                  message
                ])
              )
            })
          }
          projectId={projectId}
          alertId={alertId}
          members={members}
          resource={resource}
          projectRecipients={projectRecipients}
          allowEmailAddresses={allowEmailAddresses}
          groupOptions={groupOptions}
          onRemove={() => {
            onChange(channels.filter(({ uid }) => uid !== channel.uid));
            onErrorsChange(removeIndexedErrors(errors, "", index));
          }}
        />
      ))
    )}
  </Stack>
);

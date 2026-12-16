import { FieldArrayWithId, UseFormReturn, useWatch } from "react-hook-form";
import { BellIcon } from "lucide-react";

import {
  CertificateEnterpriseAlertingUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import {
  Combobox,
  Empty,
  EmptyDescription,
  EmptyMedia,
  FieldDescription,
  FieldError
} from "@app/components/v3";
import { useSubscription } from "@app/context";
import { isValidEmail } from "@app/helpers/email";
import { AlertChannelType, AlertPrincipalType } from "@app/hooks/api/alerts";
import { AddChannelMenu, ChannelCard, TChannelRecipientsRenderProps } from "@app/views/Alerts";

import {
  getAlertResourceId,
  getAlertResourceType,
  MAX_CHANNELS,
  normalizeEmail,
  TCertificateAlertForm,
  TCertificateAlertScope,
  TMemberEmails,
  toRecipientEmails
} from "./types";

type TChannelField = FieldArrayWithId<TCertificateAlertForm, "channels">;

const ENTERPRISE_CHANNEL_TYPES = [
  AlertChannelType.SlackApp,
  AlertChannelType.Slack,
  AlertChannelType.MicrosoftTeams,
  AlertChannelType.Webhook,
  AlertChannelType.PagerDuty,
  AlertChannelType.IncidentIo
];

export const CertificateAlertAddChannelMenu = ({
  channelCount,
  onAdd
}: {
  channelCount: number;
  onAdd: (channelType: AlertChannelType) => void;
}) => {
  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const isEnterpriseAllowed = Boolean(subscription?.pkiEnterpriseAlerting);

  return (
    <>
      <AddChannelMenu
        onAdd={onAdd}
        isDisabled={channelCount >= MAX_CHANNELS}
        lockedChannelTypes={isEnterpriseAllowed ? [] : ENTERPRISE_CHANNEL_TYPES}
        onLockedSelect={() =>
          openUpgradeGate({
            intent: CertificateEnterpriseAlertingUpgradeIntent,
            paywallKey: "cert-manager.application-alert-channels"
          })
        }
        label="添加渠道"
        contentClassName="min-w-56"
      />
      {upgradeGate}
    </>
  );
};

const EmailRecipientsField = ({
  value,
  onChange,
  isError,
  members
}: TChannelRecipientsRenderProps & { members: TMemberEmails }) => {
  const emails = toRecipientEmails(value, members);
  const groups = value.filter((recipient) => recipient.principalType === AlertPrincipalType.Group);
  const unlistedUsers = value.filter(
    (recipient) =>
      recipient.principalType === AlertPrincipalType.User &&
      !members.emailByUserId.has(recipient.principalId)
  );
  const memberEmails = [...members.memberIdByEmail.keys()].sort();

  const setEmails = (nextEmails: string[]) =>
    onChange([
      ...nextEmails.map((email) => {
        const userId = members.memberIdByEmail.get(email);
        return userId
          ? { principalType: AlertPrincipalType.User, principalId: userId }
          : { principalType: AlertPrincipalType.Email, principalId: email };
      }),
      ...unlistedUsers,
      ...groups
    ]);

  return (
    <>
      <Combobox
        multiple
        modal
        includeMissingSelectedOptions
        options={memberEmails}
        value={emails}
        onValueChange={setEmails}
        getOptionValue={(email) => email}
        getOptionLabel={(email) => email}
        placeholder="选择成员或输入邮箱..."
        emptyMessage="无匹配的成员。请输入完整邮箱地址以添加。"
        isError={isError}
        creation={{
          isValid: (inputValue) => isValidEmail(normalizeEmail(inputValue)),
          isDuplicate: (inputValue, email) => normalizeEmail(inputValue) === email,
          formatLabel: (inputValue) => `Add "${normalizeEmail(inputValue)}"`,
          emptyLabel: "Add email",
          onCreate: (inputValue) => {
            const email = normalizeEmail(inputValue);
            if (!emails.includes(email)) setEmails([...emails, email]);
          }
        }}
      />
      <FieldDescription>
        选择组织成员，或输入已验证邮箱域名下的邮箱地址。
        {unlistedUsers.length > 0 && `同时已发送至 ${unlistedUsers.length} 名成员。`}
        {groups.length > 0 && `同时已发送至 ${groups.length} 个用户组。`}
      </FieldDescription>
    </>
  );
};

export const ChannelsStep = ({
  form,
  fields,
  onRemove,
  projectId,
  scope,
  alertId,
  members
}: {
  form: UseFormReturn<TCertificateAlertForm>;
  fields: TChannelField[];
  onRemove: (index: number) => void;
  projectId: string;
  scope: TCertificateAlertScope;
  alertId?: string;
  members: TMemberEmails;
}) => {
  const channelsError = form.formState.errors.channels?.root ?? form.formState.errors.channels;
  const eventType = useWatch({ control: form.control, name: "eventType" });

  if (!fields.length) {
    return (
      <div className="flex flex-col gap-2">
        <Empty className="border">
          <EmptyMedia variant="icon">
            <BellIcon />
          </EmptyMedia>
          <EmptyDescription>
            选择“添加渠道”以指定此告警的发送位置。
          </EmptyDescription>
        </Empty>
        <FieldError errors={[channelsError as { message?: string } | undefined]} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {fields.map((field, index) => (
        <ChannelCard
          key={field.id}
          index={index}
          projectId={projectId}
          resourceType={getAlertResourceType(scope, eventType)}
          resourceId={getAlertResourceId(scope)}
          alertId={alertId}
          canRemove
          onRemove={() => onRemove(index)}
          renderRecipients={(props) => <EmailRecipientsField {...props} members={members} />}
          getAlertDescription={() => form.getValues("description")?.trim()}
          validateAlertDescription={() => form.trigger("description")}
        />
      ))}
    </div>
  );
};

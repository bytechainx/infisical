import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { subject } from "@casl/ability";
import { BellIcon, TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
  Toggle
} from "@app/components/v3";
import { ProjectPermissionSub, useProjectPermission } from "@app/context";
import { ProjectPermissionSecretRotationActions } from "@app/context/ProjectPermissionContext/types";
import { AlertChannelType, AlertResourceType, TChannelForm } from "@app/hooks/api/alerts";
import { ChannelsField } from "@app/views/Alerts";

import { TSecretRotationV2Form } from "./schemas";

type TProjectPermission = ReturnType<typeof useProjectPermission>["permission"];

// Mirrors the backend, where adding, changing or removing a rotation's alert needs edit on the rotation.
export const canManageFailureAlert = (
  permission: TProjectPermission,
  {
    environment,
    secretPath,
    connectionId
  }: { environment?: string; secretPath?: string; connectionId?: string }
) => {
  if (!environment || !secretPath) return false;

  return permission.can(
    ProjectPermissionSecretRotationActions.Edit,
    subject(ProjectPermissionSub.SecretRotation, {
      environment,
      secretPath,
      ...(connectionId && { connectionId })
    })
  );
};

// Recipient cleanup switches off a saved email channel once everyone on it has left.
const isEmptiedChannel = (channel: TChannelForm) =>
  Boolean(channel.id) &&
  !channel.enabled &&
  channel.channelType === AlertChannelType.Email &&
  channel.recipients.length === 0;

const describeEmptiedChannels = (names: string[]) =>
  names.length === 1
    ? `The "${names[0]}" channel has no recipients left, so it's switched off. Add a recipient or remove the channel.`
    : `The ${names.map((name) => `"${name}"`).join(", ")} channels have no recipients left, so they're switched off. Add a recipient or remove them.`;

// Watches the channels on its own so typing in a channel doesn't re-render every other channel card.
const EmptiedChannelsWarning = () => {
  const { control } = useFormContext<TSecretRotationV2Form>();
  const channels = useWatch({ control, name: "channels" });
  const names = (channels ?? []).filter(isEmptiedChannel).map((channel) => channel.name);
  if (names.length === 0) return null;

  return (
    <Alert variant="warning">
      <TriangleAlertIcon />
      <AlertDescription>{describeEmptiedChannels(names)}</AlertDescription>
    </Alert>
  );
};

type Props = {
  projectId: string;
  rotationId?: string;
  isAlertUnavailable: boolean;
};

export const SecretRotationV2AlertsFields = ({
  projectId,
  rotationId,
  isAlertUnavailable
}: Props) => {
  const { control, clearErrors, setValue } = useFormContext<TSecretRotationV2Form>();
  const { permission } = useProjectPermission();
  const [isFailureAlertEnabled, environment, secretPath, connection] = useWatch({
    control,
    name: ["isFailureAlertEnabled", "environment", "secretPath", "connection"]
  });

  const canManage = canManageFailureAlert(permission, {
    environment: environment?.slug,
    secretPath,
    connectionId: connection?.id
  });

  useEffect(() => {
    if (canManage || !isFailureAlertEnabled) return;
    setValue("isFailureAlertEnabled", false, { shouldDirty: false });
    clearErrors("channels");
  }, [canManage, isFailureAlertEnabled, setValue, clearErrors]);

  if (isAlertUnavailable) {
    return (
      <p className="text-sm text-danger">
        无法加载此轮换的失败告警。保存将使其保持不变。请关闭并重新打开轮换以重试。
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Controller
        control={control}
        name="isFailureAlertEnabled"
        render={({ field: { value, onChange, onBlur, ref } }) => (
          <Item variant="outline" className={canManage ? undefined : "opacity-60"}>
            <ItemMedia variant="icon">
              <BellIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle id="secret-rotation-failure-alert-title">
                轮换失败时告警
              </ItemTitle>
              <ItemDescription id="secret-rotation-failure-alert-description">
                定时轮换在所有重试均失败后发送通知。
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Toggle
                ref={ref}
                variant="project"
                checked={canManage && value}
                disabled={!canManage}
                onBlur={onBlur}
                onCheckedChange={(checked) => {
                  onChange(checked);
                  if (!checked) clearErrors("channels");
                }}
                aria-labelledby="secret-rotation-failure-alert-title"
                aria-describedby="secret-rotation-failure-alert-description"
              />
            </ItemActions>
          </Item>
        )}
      />
      {!canManage && (
        <p className="text-sm text-muted">
          您无法为此轮换设置失败告警。这需要在此环境和路径下编辑密钥轮换的权限。请联系项目管理员添加。
        </p>
      )}
      {canManage && isFailureAlertEnabled && (
        <>
          <EmptiedChannelsWarning />
          <ChannelsField
            projectId={projectId}
            resourceType={AlertResourceType.SecretRotation}
            resourceId={rotationId}
          />
        </>
      )}
      {canManage && !isFailureAlertEnabled && (
        <p className="text-sm text-muted">
          此轮换未配置告警。计划轮换失败时，管理员仍会收到应用内通知。
        </p>
      )}
    </div>
  );
};

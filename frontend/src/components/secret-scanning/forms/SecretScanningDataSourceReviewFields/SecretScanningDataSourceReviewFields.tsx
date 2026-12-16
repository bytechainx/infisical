import { Fragment, ReactNode } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import {
  Badge,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue
} from "@app/components/v3";
import { useProjectPermission } from "@app/context";
import {
  doesDataSourceSupportDiscovery,
  RESOURCE_DESCRIPTION_HELPER,
  SECRET_SCANNING_DATA_SOURCE_MAP
} from "@app/helpers/secretScanningV2";
import { ALERT_EVENT_TYPE_LABELS } from "@app/hooks/api/alerts";
import { SecretScanningDataSource } from "@app/hooks/api/secretScanningV2";
import { GitLabDataSourceScope } from "@app/hooks/api/secretScanningV2/types/gitlab-data-source";
import { describeChannel } from "@app/views/Alerts";

import { TSecretScanningDataSourceForm } from "../schemas";
import {
  canManageDataSourceAlerts,
  DATA_SOURCE_ALERTS
} from "../SecretScanningDataSourceAlertsFields";

const ReviewGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <DetailGroup>
    <DetailGroupHeader>{title}</DetailGroupHeader>
    <div className="flex flex-wrap gap-x-8 gap-y-4">{children}</div>
  </DetailGroup>
);

const ReviewDetail = ({ label, children }: { label: string; children: ReactNode }) => (
  <Detail>
    <DetailLabel>{label}</DetailLabel>
    <DetailValue>{children || "无"}</DetailValue>
  </Detail>
);

const EnabledBadge = ({ isEnabled }: { isEnabled: boolean }) => (
  <Badge variant={isEnabled ? "success" : "neutral"}>{isEnabled ? "已启用" : "已禁用"}</Badge>
);

const getConnectionDetails = (
  form: TSecretScanningDataSourceForm
): { label: string; value?: string }[] => {
  switch (form.type) {
    case SecretScanningDataSource.GitHub:
      return [];
    case SecretScanningDataSource.Bitbucket:
      return [{ label: "工作区", value: form.config.workspaceSlug }];
    case SecretScanningDataSource.GitLab:
      if (form.config?.scope === GitLabDataSourceScope.Project) {
        return [{ label: "项目", value: form.config.projectName }];
      }

      return [
        {
          label: "组",
          value:
            form.config?.scope === GitLabDataSourceScope.Group
              ? form.config.groupName
              : "None (all accessible projects)"
        }
      ];
    default:
      throw new Error("Unhandled data source type");
  }
};

type TAlertsReviewProps = {
  isEdit: boolean;
  isAlertsUnavailable: boolean;
};

const AlertsReview = ({
  form,
  isEdit,
  isAlertsUnavailable
}: TAlertsReviewProps & { form: TSecretScanningDataSourceForm }) => {
  const { permission } = useProjectPermission();

  if (isAlertsUnavailable) {
    return (
      <span className="text-sm text-muted">未加载。保存后将保持这些告警不变。</span>
    );
  }

  if (!canManageDataSourceAlerts(permission)) {
    return (
      <span className="text-sm text-muted">
        {isEdit ? "未更改" : "默认向项目管理员发送告警"}
      </span>
    );
  }

  // A grid so each alert's channels start in the same column, whatever the length of its event's name.
  return (
    <div className="grid w-full grid-cols-[auto_1fr] gap-x-8 gap-y-4">
      {DATA_SOURCE_ALERTS.map(({ eventType, field }) => {
        const { enabled, channels } = form[field];
        return (
          <Fragment key={field}>
            <ReviewDetail label="事件">
              {ALERT_EVENT_TYPE_LABELS[eventType]}
              {enabled ? "" : "（关闭）"}
            </ReviewDetail>
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              {enabled &&
                channels.map((channel) => (
                  <ReviewDetail key={channel.id ?? channel.name} label={channel.name}>
                    {describeChannel(channel)}
                    {channel.enabled ? "" : "（已禁用）"}
                  </ReviewDetail>
                ))}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
};

export const SecretScanningDataSourceReviewFields = (alertsProps: TAlertsReviewProps) => {
  const { control } = useFormContext<TSecretScanningDataSourceForm>();
  const form = useWatch({ control }) as TSecretScanningDataSourceForm;

  const { name: platform } = SECRET_SCANNING_DATA_SOURCE_MAP[form.type];
  const connection = getConnectionDetails(form);

  return (
    <div className="flex flex-col gap-8">
      <ReviewGroup title="连接">
        <ReviewDetail label="平台">{platform}</ReviewDetail>
        <ReviewDetail label="应用连接">{form.connection?.name}</ReviewDetail>
        {connection.map(({ label, value }) => (
          <ReviewDetail key={label} label={label}>
            {value}
          </ReviewDetail>
        ))}
      </ReviewGroup>
      <ReviewGroup title="扫描选项">
        <ReviewDetail label="历史扫描">
          <EnabledBadge isEnabled={form.isHistoricalScanEnabled} />
        </ReviewDetail>
        <ReviewDetail label="扫描新提交">
          <EnabledBadge isEnabled={form.isScanNewCommitsEnabled} />
        </ReviewDetail>
        <ReviewDetail label="扫描合并提交">
          <EnabledBadge
            isEnabled={form.isScanNewCommitsEnabled && form.config.isScanMergeCommitsEnabled}
          />
        </ReviewDetail>
        <ReviewDetail label={`发现新 ${RESOURCE_DESCRIPTION_HELPER[form.type].pluralTitle}`}>
          {doesDataSourceSupportDiscovery(form) ? (
            <EnabledBadge isEnabled={form.isDiscoveryEnabled} />
          ) : (
            <Badge variant="neutral">不可用</Badge>
          )}
        </ReviewDetail>
      </ReviewGroup>
      <ReviewGroup title="详情">
        <ReviewDetail label="名称">{form.name}</ReviewDetail>
        <ReviewDetail label="描述">{form.description}</ReviewDetail>
      </ReviewGroup>
      <ReviewGroup title="告警">
        <AlertsReview form={form} {...alertsProps} />
      </ReviewGroup>
    </div>
  );
};

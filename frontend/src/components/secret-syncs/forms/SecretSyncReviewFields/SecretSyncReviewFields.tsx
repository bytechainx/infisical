import { ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { TriangleAlert } from "lucide-react";

import {
  getSecretSyncDestinationConfig,
  TSecretSyncForm
} from "@app/components/secret-syncs/forms/schemas";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue
} from "@app/components/v3";
import { useOrganization, useProject, useProjectPermission } from "@app/context";
import { SECRET_SYNC_INITIAL_SYNC_BEHAVIOR_MAP, SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import {
  ALERT_EVENT_TYPE_LABELS,
  ALERT_PROJECT_RECIPIENT_LABELS,
  AlertChannelType,
  AlertEventType,
  AlertPrincipalType,
  TAlertChannelRecipient,
  TChannelForm
} from "@app/hooks/api/alerts";
import { SecretSync, useDuplicateDestinationCheck } from "@app/hooks/api/secretSyncs";

import { canManageFailureAlert } from "../SecretSyncAlertsFields";
import {
  AwsParameterStoreDestinationReviewFields,
  AwsParameterStoreSyncOptionsReviewFields
} from "./AwsParameterStoreSyncReviewFields";
import {
  AwsSecretsManagerSyncOptionsReviewFields,
  AwsSecretsManagerSyncReviewFields
} from "./AwsSecretsManagerSyncReviewFields";
import { AzureAppConfigurationSyncReviewFields } from "./AzureAppConfigurationSyncReviewFields";
import { AzureDevOpsSyncReviewFields } from "./AzureDevOpsSyncReviewFields";
import { AzureEntraIdScimSyncReviewFields } from "./AzureEntraIdScimSyncReviewFields";
import { AzureKeyVaultSyncReviewFields } from "./AzureKeyVaultSyncReviewFields";
import { BitbucketSyncReviewFields } from "./BitbucketSyncReviewFields";
import { BuildkiteSyncReviewFields } from "./BuildkiteSyncReviewFields";
import { CamundaSyncReviewFields } from "./CamundaSyncReviewFields";
import { ChecklySyncReviewFields } from "./ChecklySyncReviewFields";
import { ChefSyncReviewFields } from "./ChefSyncReviewFields";
import { CircleCISyncReviewFields } from "./CircleCISyncReviewFields";
import { Cloud66SyncReviewFields } from "./Cloud66SyncReviewFields";
import {
  CloudflarePagesSyncOptionsReviewFields,
  CloudflarePagesSyncReviewFields
} from "./CloudflarePagesReviewFields";
import { CloudflareSecretsStoreSyncReviewFields } from "./CloudflareSecretsStoreSyncReviewFields";
import {
  CloudflareWorkersSyncOptionsReviewFields,
  CloudflareWorkersSyncReviewFields
} from "./CloudflareWorkersReviewFields";
import { ConvexSyncReviewFields } from "./ConvexSyncReviewFields";
import { CoolifySyncReviewFields } from "./CoolifySyncReviewFields";
import { DatabricksSyncReviewFields } from "./DatabricksSyncReviewFields";
import { DevinSyncReviewFields } from "./DevinSyncReviewFields";
import { DigitalOceanAppPlatformSyncReviewFields } from "./DigitalOceanAppPlatformSyncReviewFields";
import { ExternalInfisicalSyncReviewFields } from "./ExternalInfisicalSyncReviewFields";
import { FlyioSyncOptionsReviewFields, FlyioSyncReviewFields } from "./FlyioSyncReviewFields";
import { GcpSyncReviewFields } from "./GcpSyncReviewFields";
import { GitHubSyncReviewFields } from "./GitHubSyncReviewFields";
import { GitLabSyncReviewFields } from "./GitLabSyncReviewFields";
import { HasuraCloudSyncReviewFields } from "./HasuraCloudSyncReviewFields";
import { HCVaultSyncReviewFields } from "./HCVaultSyncReviewFields";
import { HerokuSyncReviewFields } from "./HerokuSyncReviewFields";
import { HumanitecSyncReviewFields } from "./HumanitecSyncReviewFields";
import { JenkinsSyncReviewFields } from "./JenkinsSyncReviewFields";
import { KeeperSyncReviewFields } from "./KeeperSyncReviewFields";
import { LaravelForgeSyncReviewFields } from "./LaravelForgeSyncReviewFields";
import { NetlifySyncReviewFields } from "./NetlifySyncReviewFields";
import { NorthflankSyncReviewFields } from "./NorthflankSyncReviewFields";
import { OCIVaultSyncReviewFields } from "./OCIVaultSyncReviewFields";
import { OctopusDeploySyncReviewFields } from "./OctopusDeploySyncReviewFields";
import { OnaSyncReviewFields } from "./OnaSyncReviewFields";
import { OnePassSyncReviewFields } from "./OnePassSyncReviewFields";
import { OvhSyncReviewFields } from "./OvhSyncReviewFields";
import { PortainerSyncReviewFields } from "./PortainerSyncReviewFields";
import { QoverySyncReviewFields } from "./QoverySyncReviewFields";
import { RailwaySyncReviewFields } from "./RailwaySyncReviewFields";
import { RenderSyncOptionsReviewFields, RenderSyncReviewFields } from "./RenderSyncReviewFields";
import { RundeckSyncReviewFields } from "./RundeckSyncReviewFields";
import { SnowflakeSyncReviewFields } from "./SnowflakeSyncReviewFields";
import {
  SpaceliftSyncOptionsReviewFields,
  SpaceliftSyncReviewFields
} from "./SpaceliftSyncReviewFields";
import { SupabaseSyncReviewFields } from "./SupabaseSyncReviewFields";
import { TeamCitySyncReviewFields } from "./TeamCitySyncReviewFields";
import { TerraformCloudSyncReviewFields } from "./TerraformCloudSyncReviewFields";
import { TravisCISyncReviewFields } from "./TravisCISyncReviewFields";
import {
  TriggerDevSyncOptionsReviewFields,
  TriggerDevSyncReviewFields
} from "./TriggerDevSyncReviewFields";
import { VercelSyncReviewFields } from "./VercelSyncReviewFields";
import { WindmillSyncReviewFields } from "./WindmillSyncReviewFields";
import { ZabbixSyncReviewFields } from "./ZabbixSyncReviewFields";

const pluralize = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const describeRecipientType = (principalType: AlertPrincipalType, count: number) => {
  switch (principalType) {
    case AlertPrincipalType.ProjectMembers:
    case AlertPrincipalType.ProjectAdmins:
      return ALERT_PROJECT_RECIPIENT_LABELS[principalType];
    case AlertPrincipalType.User:
      return pluralize(count, "user");
    case AlertPrincipalType.Group:
      return pluralize(count, "group");
    case AlertPrincipalType.Email:
      return pluralize(count, "email");
    default:
      return "";
  }
};

const describeRecipients = (recipients: TAlertChannelRecipient[]) =>
  Object.values(AlertPrincipalType)
    .map((principalType) => ({
      principalType,
      count: recipients.filter((recipient) => recipient.principalType === principalType).length
    }))
    .filter(({ count }) => count > 0)
    .map(({ principalType, count }) => describeRecipientType(principalType, count))
    .join(", ");

const describeChannel = (channel: TChannelForm) => {
  switch (channel.channelType) {
    case AlertChannelType.Email:
      return describeRecipients(channel.recipients);
    case AlertChannelType.Slack:
      return "Slack incoming webhook";
    case AlertChannelType.MicrosoftTeams:
      return "Microsoft Teams incoming webhook";
    case AlertChannelType.Webhook:
      return channel.url;
    case AlertChannelType.PagerDuty:
      return "PagerDuty Events API v2";
    case AlertChannelType.IncidentIo:
      return channel.url || "incident.io HTTP alert source";
    default:
      return "";
  }
};

const FailureAlertReview = ({
  isFailureAlertEnabled,
  channels,
  canManage
}: {
  isFailureAlertEnabled: boolean;
  channels: TChannelForm[];
  canManage: boolean;
}) => {
  // The form only creates the alert for someone who can edit the sync, whether or not they opened the
  // Alerts step, so the review must not promise one to anyone else.
  if (!canManage) {
    return (
      <DetailValue>
        暂无告警。添加告警需要具备在此环境和路径下编辑密钥同步的权限。
      </DetailValue>
    );
  }

  if (!isFailureAlertEnabled) {
    return <DetailValue>无告警</DetailValue>;
  }

  return (
    <>
      <Detail>
        <DetailLabel>事件</DetailLabel>
        <DetailValue>{ALERT_EVENT_TYPE_LABELS[AlertEventType.SecretSyncFailed]}</DetailValue>
      </Detail>
      {channels.map((channel) => (
        <Detail key={channel.id ?? channel.name}>
          <DetailLabel>{channel.name}</DetailLabel>
          <DetailValue>
            {describeChannel(channel)}
            {channel.enabled ? "" : "（已禁用）"}
          </DetailValue>
        </Detail>
      ))}
    </>
  );
};

export const SecretSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm>();
  const { permission } = useProjectPermission();
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();

  let DestinationFieldsComponent: ReactNode;
  let AdditionalSyncOptionsFieldsComponent: ReactNode;

  const {
    name,
    description,
    connection,
    environment,
    secretPath,
    includeAllSubFolders,
    syncOptions: { disableSecretDeletion, initialSyncBehavior, keySchema },
    destination,
    isAutoSyncEnabled,
    isFailureAlertEnabled,
    channels
  } = watch();

  const destinationName = SECRET_SYNC_MAP[destination].name;

  const { hasDuplicate, duplicateProjectId, isChecking } = useDuplicateDestinationCheck({
    destination,
    projectId: currentProject?.id || "",
    connectionId: connection?.id,
    enabled: true,
    destinationConfig: getSecretSyncDestinationConfig(destination, watch("destinationConfig"))
  });

  switch (destination) {
    case SecretSync.AWSParameterStore:
      DestinationFieldsComponent = <AwsParameterStoreDestinationReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <AwsParameterStoreSyncOptionsReviewFields />;
      break;
    case SecretSync.AWSSecretsManager:
      DestinationFieldsComponent = <AwsSecretsManagerSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <AwsSecretsManagerSyncOptionsReviewFields />;
      break;
    case SecretSync.GitHub:
      DestinationFieldsComponent = <GitHubSyncReviewFields />;
      break;
    case SecretSync.GCPSecretManager:
      DestinationFieldsComponent = <GcpSyncReviewFields />;
      break;
    case SecretSync.AzureKeyVault:
      DestinationFieldsComponent = <AzureKeyVaultSyncReviewFields />;
      break;
    case SecretSync.AzureAppConfiguration:
      DestinationFieldsComponent = <AzureAppConfigurationSyncReviewFields />;
      break;
    case SecretSync.AzureDevOps:
      DestinationFieldsComponent = <AzureDevOpsSyncReviewFields />;
      break;
    case SecretSync.Databricks:
      DestinationFieldsComponent = <DatabricksSyncReviewFields />;
      break;
    case SecretSync.Humanitec:
      DestinationFieldsComponent = <HumanitecSyncReviewFields />;
      break;
    case SecretSync.TerraformCloud:
      DestinationFieldsComponent = <TerraformCloudSyncReviewFields />;
      break;
    case SecretSync.Camunda:
      DestinationFieldsComponent = <CamundaSyncReviewFields />;
      break;
    case SecretSync.Vercel:
      DestinationFieldsComponent = <VercelSyncReviewFields />;
      break;
    case SecretSync.Windmill:
      DestinationFieldsComponent = <WindmillSyncReviewFields />;
      break;
    case SecretSync.HCVault:
      DestinationFieldsComponent = <HCVaultSyncReviewFields />;
      break;
    case SecretSync.TeamCity:
      DestinationFieldsComponent = <TeamCitySyncReviewFields />;
      break;
    case SecretSync.OCIVault:
      DestinationFieldsComponent = <OCIVaultSyncReviewFields />;
      break;
    case SecretSync.OnePass:
      DestinationFieldsComponent = <OnePassSyncReviewFields />;
      break;
    case SecretSync.Heroku:
      DestinationFieldsComponent = <HerokuSyncReviewFields />;
      break;
    case SecretSync.Render:
      DestinationFieldsComponent = <RenderSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <RenderSyncOptionsReviewFields />;
      break;
    case SecretSync.Flyio:
      DestinationFieldsComponent = <FlyioSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <FlyioSyncOptionsReviewFields />;
      break;
    case SecretSync.GitLab:
      DestinationFieldsComponent = <GitLabSyncReviewFields />;
      break;
    case SecretSync.CloudflarePages:
      DestinationFieldsComponent = <CloudflarePagesSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <CloudflarePagesSyncOptionsReviewFields />;
      break;
    case SecretSync.CloudflareWorkers:
      DestinationFieldsComponent = <CloudflareWorkersSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <CloudflareWorkersSyncOptionsReviewFields />;
      break;
    case SecretSync.CloudflareSecretsStore:
      DestinationFieldsComponent = <CloudflareSecretsStoreSyncReviewFields />;
      break;
    case SecretSync.Convex:
      DestinationFieldsComponent = <ConvexSyncReviewFields />;
      break;
    case SecretSync.Zabbix:
      DestinationFieldsComponent = <ZabbixSyncReviewFields />;
      break;
    case SecretSync.Railway:
      DestinationFieldsComponent = <RailwaySyncReviewFields />;
      break;
    case SecretSync.HasuraCloud:
      DestinationFieldsComponent = <HasuraCloudSyncReviewFields />;
      break;
    case SecretSync.Checkly:
      DestinationFieldsComponent = <ChecklySyncReviewFields />;
      break;
    case SecretSync.Supabase:
      DestinationFieldsComponent = <SupabaseSyncReviewFields />;
      break;
    case SecretSync.Rundeck:
      DestinationFieldsComponent = <RundeckSyncReviewFields />;
      break;
    case SecretSync.Portainer:
      DestinationFieldsComponent = <PortainerSyncReviewFields />;
      break;
    case SecretSync.DigitalOceanAppPlatform:
      DestinationFieldsComponent = <DigitalOceanAppPlatformSyncReviewFields />;
      break;
    case SecretSync.Netlify:
      DestinationFieldsComponent = <NetlifySyncReviewFields />;
      break;
    case SecretSync.Northflank:
      DestinationFieldsComponent = <NorthflankSyncReviewFields />;
      break;
    case SecretSync.Bitbucket:
      DestinationFieldsComponent = <BitbucketSyncReviewFields />;
      break;
    case SecretSync.LaravelForge:
      DestinationFieldsComponent = <LaravelForgeSyncReviewFields />;
      break;
    case SecretSync.Chef:
      DestinationFieldsComponent = <ChefSyncReviewFields />;
      break;
    case SecretSync.OctopusDeploy:
      DestinationFieldsComponent = <OctopusDeploySyncReviewFields />;
      break;
    case SecretSync.CircleCI:
      DestinationFieldsComponent = <CircleCISyncReviewFields />;
      break;
    case SecretSync.AzureEntraIdScim:
      DestinationFieldsComponent = <AzureEntraIdScimSyncReviewFields />;
      break;
    case SecretSync.ExternalInfisical:
      DestinationFieldsComponent = <ExternalInfisicalSyncReviewFields />;
      break;
    case SecretSync.OVH:
      DestinationFieldsComponent = <OvhSyncReviewFields />;
      break;
    case SecretSync.Devin:
      DestinationFieldsComponent = <DevinSyncReviewFields />;
      break;
    case SecretSync.Ona:
      DestinationFieldsComponent = <OnaSyncReviewFields />;
      break;
    case SecretSync.TravisCI:
      DestinationFieldsComponent = <TravisCISyncReviewFields />;
      break;
    case SecretSync.Snowflake:
      DestinationFieldsComponent = <SnowflakeSyncReviewFields />;
      break;
    case SecretSync.TriggerDev:
      DestinationFieldsComponent = <TriggerDevSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <TriggerDevSyncOptionsReviewFields />;
      break;
    case SecretSync.Qovery:
      DestinationFieldsComponent = <QoverySyncReviewFields />;
      break;
    case SecretSync.Cloud66:
      DestinationFieldsComponent = <Cloud66SyncReviewFields />;
      break;
    case SecretSync.Daytona:
      // The connection is the whole destination; it is already shown above.
      break;
    case SecretSync.Keeper:
      DestinationFieldsComponent = <KeeperSyncReviewFields />;
      break;
    case SecretSync.Spacelift:
      DestinationFieldsComponent = <SpaceliftSyncReviewFields />;
      AdditionalSyncOptionsFieldsComponent = <SpaceliftSyncOptionsReviewFields />;
      break;
    case SecretSync.Jenkins:
      DestinationFieldsComponent = <JenkinsSyncReviewFields />;
      break;
    case SecretSync.Coolify:
      DestinationFieldsComponent = <CoolifySyncReviewFields />;
      break;
    case SecretSync.Buildkite:
      DestinationFieldsComponent = <BuildkiteSyncReviewFields />;
      break;
    default:
      throw new Error(`Unhandled Destination Review Fields: ${destination}`);
  }

  return (
    <div className="mb-4 flex flex-col gap-y-8">
      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">来源</DetailGroupHeader>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>环境</DetailLabel>
            <DetailValue>{environment.name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>密钥路径</DetailLabel>
            <DetailValue>{secretPath}</DetailValue>
          </Detail>
        </div>
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">
          目标
          {isChecking && <span className="ml-2 text-xs font-normal text-muted">Checking...</span>}
        </DetailGroupHeader>

        {hasDuplicate && (
          <Alert variant={currentOrg?.blockDuplicateSecretSyncDestinations ? "danger" : "warning"}>
            <TriangleAlert />
            <AlertTitle>
              {currentOrg?.blockDuplicateSecretSyncDestinations
                ? "已阻止重复目标"
                : "检测到重复的目标位置"}
            </AlertTitle>
            <AlertDescription>
              <p>
                {currentOrg?.blockDuplicateSecretSyncDestinations
                  ? "您组织中的另一个密钥同步已配置了相同的目标。您的组织不允许重复的目标配置。"
                  : "您组织中的另一个密钥同步已配置了相同的目标位置。这可能会导致冲突或意外行为。"}
              </p>
              <p>
                {duplicateProjectId ? (
                  <>
                    在项目 ID 中发现重复项：{" "}
                    <code className="rounded-sm bg-foreground/10 px-1 py-0.5 font-mono">
                      {duplicateProjectId}
                    </code>
                  </>
                ) : (
                  "在您组织的另一个项目中发现重复项。"
                )}
              </p>
            </AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>连接</DetailLabel>
            <DetailValue>{connection.name}</DetailValue>
          </Detail>
          {DestinationFieldsComponent}
        </div>
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">同步选项</DetailGroupHeader>

        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>自动同步</DetailLabel>
            <DetailValue>
              <Badge variant={isAutoSyncEnabled ? "success" : "neutral"}>
                {isAutoSyncEnabled ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>初始同步行为</DetailLabel>
            <DetailValue>
              {SECRET_SYNC_INITIAL_SYNC_BEHAVIOR_MAP[initialSyncBehavior](destinationName).name}
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>键模式</DetailLabel>
            {keySchema ? (
              <DetailValue>{keySchema}</DetailValue>
            ) : (
              <DetailValue className="text-muted italic">无</DetailValue>
            )}
          </Detail>
          {AdditionalSyncOptionsFieldsComponent}
          <Detail>
            <DetailLabel>包含所有子文件夹</DetailLabel>
            <DetailValue>
              <Badge variant={includeAllSubFolders ? "success" : "neutral"}>
                {includeAllSubFolders ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>密钥删除保护</DetailLabel>
            <DetailValue>
              <Badge variant={disableSecretDeletion ? "success" : "neutral"}>
                {disableSecretDeletion ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        </div>
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">详情</DetailGroupHeader>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>描述</DetailLabel>
            {description ? (
              <DetailValue>{description}</DetailValue>
            ) : (
              <DetailValue className="text-muted italic">无</DetailValue>
            )}
          </Detail>
        </div>
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">告警</DetailGroupHeader>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <FailureAlertReview
            isFailureAlertEnabled={isFailureAlertEnabled}
            channels={channels}
            canManage={canManageFailureAlert(permission, {
              environment: environment?.slug,
              secretPath,
              connectionId: connection?.id
            })}
          />
        </div>
      </DetailGroup>
    </div>
  );
};

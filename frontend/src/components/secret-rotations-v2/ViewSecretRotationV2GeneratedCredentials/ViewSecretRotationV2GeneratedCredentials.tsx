import { ReactNode } from "react";
import { faRotate } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { format } from "date-fns";
import { InfoIcon } from "lucide-react";

import { ViewAuth0ClientSecretRotationGeneratedCredentials } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/ViewAuth0ClientSecretRotationGeneratedCredentials";
import { ViewAzureClientSecretRotationGeneratedCredentials } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/ViewAzureClientSecretRotationGeneratedCredentials";
import { ViewConvexAccessKeyRotationGeneratedCredentials } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/ViewConvexAccessKeyRotationGeneratedCredentials";
import { ViewDatabricksServicePrincipalSecretRotationGeneratedCredentials } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/ViewDatabricksServicePrincipalSecretRotationGeneratedCredentials";
import { ViewLdapPasswordRotationGeneratedCredentials } from "@app/components/secret-rotations-v2/ViewSecretRotationV2GeneratedCredentials/ViewLdapPasswordRotationGeneratedCredentials";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Spinner
} from "@app/components/v3";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { IS_ROTATION_DUAL_CREDENTIALS, SECRET_ROTATION_MAP } from "@app/helpers/secretRotationsV2";
import {
  SecretRotation,
  TSecretRotationV2,
  useViewSecretRotationV2GeneratedCredentials
} from "@app/hooks/api/secretRotationsV2";

import {
  ViewGitLabTokenRotationGeneratedCredentials,
  ViewSqlCredentialsRotationGeneratedCredentials
} from "./shared";
import { ViewAwsIamUserSecretRotationGeneratedCredentials } from "./ViewAwsIamUserSecretRotationGeneratedCredentials";
import { ViewCloudflareApiTokenRotationGeneratedCredentials } from "./ViewCloudflareApiTokenRotationGeneratedCredentials";
import { ViewCloudflareR2AccessKeyRotationGeneratedCredentials } from "./ViewCloudflareR2AccessKeyRotationGeneratedCredentials";
import { ViewDatadogApiKeyRotationGeneratedCredentials } from "./ViewDatadogApiKeyRotationGeneratedCredentials";
import { ViewDatadogApplicationKeySecretRotationGeneratedCredentials } from "./ViewDatadogApplicationKeySecretRotationGeneratedCredentials";
import { ViewDbtServiceTokenRotationGeneratedCredentials } from "./ViewDbtSeviceTokenRotationGeneratedCredentials";
import { ViewFireworksApiKeyRotationGeneratedCredentials } from "./ViewFireworksApiKeyRotationGeneratedCredentials";
import { ViewGcpServiceAccountKeyRotationGeneratedCredentials } from "./ViewGcpServiceAccountKeyRotationGeneratedCredentials";
import { ViewHpIloRotationGeneratedCredentials } from "./ViewHpIloRotationGeneratedCredentials";
import { ViewLiteLLMApiKeyRotationGeneratedCredentials } from "./ViewLiteLLMApiKeyRotationGeneratedCredentials";
import { ViewOktaClientSecretRotationGeneratedCredentials } from "./ViewOktaClientSecretRotationGeneratedCredentials";
import { ViewOpenAIServiceAccountRotationGeneratedCredentials } from "./ViewOpenAIServiceAccountRotationGeneratedCredentials";
import { ViewOpenRouterApiKeyRotationGeneratedCredentials } from "./ViewOpenRouterApiKeyRotationGeneratedCredentials";
import { ViewRedisCredentialsRotationGeneratedCredentials } from "./ViewRedisCredentialsRotationGeneratedCredentials";
import { ViewSalesforceOauthCredentialsRotationGeneratedCredentials } from "./ViewSalesforceOauthCredentialsRotationGeneratedCredentials";
import { ViewSnowflakeUserKeyPairRotationGeneratedCredentials } from "./ViewSnowflakeUserKeyPairRotationGeneratedCredentials";
import { ViewStripeApiKeyRotationGeneratedCredentials } from "./ViewStripeApiKeyRotationGeneratedCredentials";
import { ViewSupabaseApiKeyRotationGeneratedCredentials } from "./ViewSupabaseApiKeyRotationGeneratedCredentials";
import { ViewUnixLinuxLocalAccountRotationGeneratedCredentials } from "./ViewUnixLinuxLocalAccountRotationGeneratedCredentials";
import { ViewWindowsLocalAccountRotationGeneratedCredentials } from "./ViewWindowsLocalAccountRotationGeneratedCredentials";

type Props = {
  secretRotation?: TSecretRotationV2;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

type ContentProps = {
  secretRotation: TSecretRotationV2;
};

const Content = ({ secretRotation }: ContentProps) => {
  const { id: rotationId, type, nextRotationAt } = secretRotation;

  const { data: generatedCredentialsResponse, isPending } =
    useViewSecretRotationV2GeneratedCredentials({
      rotationId,
      type
    });

  if (isPending) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-2.5">
        <Spinner size="lg" label="正在加载生成的凭据" />
        <p className="mt-4 text-sm text-muted">正在加载生成的凭据...</p>
      </div>
    );
  }

  if (!generatedCredentialsResponse) {
    return (
      <div className="flex w-full justify-center">
        <p className="text-sm text-danger">未找到此轮换生成的凭据。</p>
      </div>
    );
  }

  let Component: ReactNode;
  switch (generatedCredentialsResponse.type) {
    case SecretRotation.PostgresCredentials:
    case SecretRotation.MySqlCredentials:
    case SecretRotation.MsSqlCredentials:
    case SecretRotation.OracleDBCredentials:
    case SecretRotation.MongoDBCredentials:
    case SecretRotation.ClickHouseCredentials:
      Component = (
        <ViewSqlCredentialsRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.Auth0ClientSecret:
      Component = (
        <ViewAuth0ClientSecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.AzureClientSecret:
      Component = (
        <ViewAzureClientSecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.LdapPassword:
      Component = (
        <ViewLdapPasswordRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.AwsIamUserSecret:
      Component = (
        <ViewAwsIamUserSecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.OktaClientSecret:
      Component = (
        <ViewOktaClientSecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.RedisCredentials:
      Component = (
        <ViewRedisCredentialsRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.DatabricksServicePrincipalSecret:
      Component = (
        <ViewDatabricksServicePrincipalSecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.UnixLinuxLocalAccount:
      Component = (
        <ViewUnixLinuxLocalAccountRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.DbtServiceToken:
      Component = (
        <ViewDbtServiceTokenRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.WindowsLocalAccount:
      Component = (
        <ViewWindowsLocalAccountRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.OpenRouterApiKey:
      Component = (
        <ViewOpenRouterApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.LiteLLMApiKey:
      Component = (
        <ViewLiteLLMApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.OpenAIServiceAccount:
      Component = (
        <ViewOpenAIServiceAccountRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.HpIloLocalAccount:
      Component = (
        <ViewHpIloRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.SupabaseApiKey:
      Component = (
        <ViewSupabaseApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.SalesforceOauthCredentials:
      Component = (
        <ViewSalesforceOauthCredentialsRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.DatadogApplicationKeySecret:
      Component = (
        <ViewDatadogApplicationKeySecretRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.DatadogApiKey:
      Component = (
        <ViewDatadogApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.ConvexAccessKey:
      Component = (
        <ViewConvexAccessKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.FireworksApiKey:
      Component = (
        <ViewFireworksApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.SnowflakeUserKeyPair:
      Component = (
        <ViewSnowflakeUserKeyPairRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.CloudflareApiToken:
      Component = (
        <ViewCloudflareApiTokenRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.CloudflareR2AccessKey:
      Component = (
        <ViewCloudflareR2AccessKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.StripeApiKey:
      Component = (
        <ViewStripeApiKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.GcpServiceAccountKey:
      Component = (
        <ViewGcpServiceAccountKeyRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    case SecretRotation.GitLabServiceAccountToken:
    case SecretRotation.GitLabGroupAccessToken:
      Component = (
        <ViewGitLabTokenRotationGeneratedCredentials
          generatedCredentialsResponse={generatedCredentialsResponse}
        />
      );
      break;
    default:
      throw new Error("Unhandled View Generated Credential Rotation Type");
  }

  const appName = APP_CONNECTION_MAP[secretRotation.connection.app].name;

  return (
    <div className="flex flex-col gap-y-4">
      {Component}
      {!IS_ROTATION_DUAL_CREDENTIALS[type] && (
        <Alert variant="info">
          <InfoIcon />
          <AlertTitle>{appName} 已停用凭证行为</AlertTitle>
          <AlertDescription>
            <p>
              由于 {SECRET_ROTATION_MAP[type].name} 对于使用单个凭据集的轮换任务，已停用的凭据将无法向以下对象进行身份验证 {appName} 在其{" "}
              <a
                target="_blank"
                href="https://infisical.com/docs/documentation/platform/secret-rotation/overview#how-rotation-works"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-info"
              >
                非活动期
              </a>
              。这是以下服务的限制： {appName} 且无法由 Infisical 修复。
            </p>
          </AlertDescription>
        </Alert>
      )}
      {nextRotationAt && (
        <div className="flex items-center gap-x-1.5 text-sm text-foreground-secondary">
          <FontAwesomeIcon icon={faRotate} className="text-muted" />
          <span>
            下次轮换时间： {format(nextRotationAt, "MM/dd/yyyy")} 于{" "}
            {format(nextRotationAt, "h:mm aa")} <span className="text-label">（本地时间）</span>
          </span>
        </div>
      )}
    </div>
  );
};

export const ViewSecretRotationV2GeneratedCredentialsModal = ({
  isOpen,
  onOpenChange,
  secretRotation
}: Props) => {
  if (!secretRotation) return null;

  const rotationType = SECRET_ROTATION_MAP[secretRotation.type].name;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>已生成的凭据</DialogTitle>
          <DialogDescription>查看当前和已停用的 {rotationType}.</DialogDescription>
        </DialogHeader>
        <Content secretRotation={secretRotation} />
      </DialogContent>
    </Dialog>
  );
};

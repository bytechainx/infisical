import { useWatch } from "react-hook-form";
import { Stack } from "@infisical/cipher/ui/layout";

import { AWS_REGIONS } from "@app/helpers/appConnections";

import { useV4Adapter } from "../../../../../../data/adapters";
import {
  notListedHint,
  PasswordRequirementsFields,
  PasswordRequirementsReview,
  ResourceComboboxField,
  ReviewSection,
  type RotationViews,
  SecretsMappingFields,
  TextField,
  useConnectionOptions,
  useIsUpdate,
  useRotationForm
} from "../fields";
import { ROTATION_TEMPLATES } from "../model";
import {
  GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH,
  OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH,
  SecretRotation
} from "../schemas";

const DATADOG_API_KEY_NAME_MAX_LENGTH = 255;

const getUserId = (name: string) => name.split("/").pop() ?? name;

const useValues = () => {
  const { control } = useRotationForm();
  const [parameters, secretsMapping] = useWatch({
    control,
    name: ["parameters", "secretsMapping"]
  });
  return { parameters: parameters ?? {}, secretsMapping: secretsMapping ?? {} };
};

const mappings = (type: SecretRotation, rows: [string, string][]) =>
  function Mappings() {
    const template = ROTATION_TEMPLATES[type].secretsMapping;
    return (
      <SecretsMappingFields
        items={rows.map(([name, key]) => ({ name, key, placeholder: template[key] }))}
      />
    );
  };

function MappingReview({ rows }: { rows: [string, string][] }) {
  const { secretsMapping } = useValues();
  return (
    <ReviewSection
      label="密钥映射"
      items={rows.map(([label, key]) => [label, secretsMapping[key]] as const)}
    />
  );
}

const clientRows: [string, string][] = [
  ["Client ID", "clientId"],
  ["Client Secret", "clientSecret"]
];

function Auth0Parameters() {
  const clients = useConnectionOptions(useV4Adapter("secrets").useAuth0Clients);
  return (
    <ResourceComboboxField
      name="parameters.clientId"
      label="应用"
      placeholder="选择一个应用..."
      options={clients.map((client) => ({ value: client.id, label: client.name }))}
      description={notListedHint(
        "Don't see the application you're looking for?",
        "Ensure that your connection has the read_clients permission and the application exists in the connection's audience."
      )}
    />
  );
}

function Auth0Review() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection label="参数" items={[["Client ID", parameters.clientId]]} />
      <MappingReview rows={clientRows} />
    </>
  );
}

function AzureParameters() {
  const apps = useConnectionOptions(useV4Adapter("secrets").useAzureClients);
  const { setValue } = useRotationForm();
  return (
    <ResourceComboboxField
      name="parameters.objectId"
      label="应用"
      placeholder="选择一个应用..."
      options={apps.map((app) => ({ value: app.id, label: app.name }))}
      onSelect={(id) => {
        const app = apps.find((entry) => entry.id === id);
        setValue("parameters.appName", app?.name);
        setValue("parameters.clientId", app?.appId);
      }}
      description={notListedHint(
        "Don't see the application you're looking for?",
        "Ensure that your connection has the Application.ReadWrite.All, Directory.ReadWrite.All, Application.ReadWrite.OwnedBy, user_impersonation and User.Read permissions and the application exists in Azure."
      )}
    />
  );
}

function AzureReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["App Name", parameters.appName],
          ["App ID", parameters.objectId]
        ]}
      />
      <MappingReview rows={clientRows} />
    </>
  );
}

function AwsParameters() {
  const users = useConnectionOptions(useV4Adapter("secrets").useAwsIamUsers);
  return (
    <>
      <ResourceComboboxField
        name="parameters.userName"
        label="IAM 用户"
        placeholder="选择 IAM 用户..."
        options={users.map((user) => ({ value: user.UserName, label: user.UserName }))}
        description={notListedHint(
          "Don't see the IAM user you're looking for?",
          "Ensure that your connection has the correct permissions."
        )}
      />
      <ResourceComboboxField
        name="parameters.region"
        label="区域（可选）"
        tooltip="仅在未设置全局范围时为必填项。"
        placeholder="选择区域..."
        requiresConnection={false}
        options={AWS_REGIONS.map((region) => ({
          value: region.slug,
          label: region.name,
          meta: region.slug
        }))}
      />
    </>
  );
}

function AwsReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Region", parameters.region],
          ["User Name", parameters.userName]
        ]}
      />
      <MappingReview
        rows={[
          ["Secret Access Key ID", "accessKeyId"],
          ["Secret Access Key", "secretAccessKey"]
        ]}
      />
    </>
  );
}

function OktaParameters() {
  const apps = useConnectionOptions(useV4Adapter("secrets").useOktaApps);
  return (
    <ResourceComboboxField
      name="parameters.clientId"
      label="OpenID Connect 应用"
      placeholder="选择一个应用..."
      options={apps.map((app) => ({ value: app.id, label: app.label }))}
    />
  );
}

function OktaReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection label="参数" items={[["App ID", parameters.clientId]]} />
      <MappingReview rows={clientRows} />
    </>
  );
}

function DatabricksParameters() {
  const principals = useConnectionOptions(useV4Adapter("secrets").useDatabricksServicePrincipals);
  const { setValue } = useRotationForm();
  return (
    <ResourceComboboxField
      name="parameters.servicePrincipalId"
      label="服务主体"
      placeholder="选择一个服务主体..."
      options={principals.map((sp) => ({ value: sp.id, label: sp.name }))}
      onSelect={(id) => {
        const sp = principals.find((entry) => entry.id === id);
        setValue("parameters.servicePrincipalName", sp?.name);
        setValue("parameters.clientId", sp?.clientId);
      }}
      description={notListedHint(
        "Don't see the service principal you're looking for?",
        "Ensure that your connection has the necessary permissions to list and manage service principals in your Databricks workspace."
      )}
    />
  );
}

function DatabricksReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Service Principal", parameters.servicePrincipalName || parameters.servicePrincipalId],
          ...(parameters.clientId ? [["Client ID", parameters.clientId] as const] : [])
        ]}
      />
      <MappingReview rows={clientRows} />
    </>
  );
}

function SalesforceParameters() {
  const apps = useConnectionOptions(useV4Adapter("secrets").useSalesforceOauthApps);
  const { setValue } = useRotationForm();
  return (
    <ResourceComboboxField
      name="parameters.appId"
      label="外部客户端应用"
      placeholder="选择外部客户端应用..."
      options={apps.map((app) => ({ value: app.identifier, label: app.developerName }))}
      onSelect={(identifier) =>
        setValue(
          "parameters.appName",
          apps.find((app) => app.identifier === identifier)?.developerName,
          { shouldDirty: true, shouldValidate: true }
        )
      }
      description={notListedHint(
        "Don't see the app you're looking for?",
        "Ensure that your Salesforce External Client App has OAuth client credentials enabled and is reachable by the connection."
      )}
    />
  );
}

function SalesforceReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection label="参数" items={[["External Client App", parameters.appName]]} />
      <MappingReview
        rows={[
          ["Consumer Key", "consumerKey"],
          ["Consumer Secret", "consumerSecret"]
        ]}
      />
    </>
  );
}

function GcpParameters() {
  const isUpdate = useIsUpdate();
  return (
    <TextField
      name="parameters.serviceAccountEmail"
      label="服务账户邮箱"
      tooltip="将要轮换密钥的服务账户。连接的服务账户需要对其拥有 Service Account Key Admin 角色（roles/iam.serviceAccountKeyAdmin）。"
      placeholder="my-app@my-project.iam.gserviceaccount.com"
      maxLength={GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH}
      disabled={isUpdate}
      description={isUpdate ? "无法更新。" : undefined}
    />
  );
}

function GcpReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[["Service Account Email", parameters.serviceAccountEmail]]}
      />
      <MappingReview rows={[["Service Account Key", "serviceAccountKey"]]} />
    </>
  );
}

function OpenAIParameters() {
  const projects = useConnectionOptions(useV4Adapter("secrets").useOpenAIProjects);
  return (
    <>
      <ResourceComboboxField
        name="parameters.projectId"
        label="项目"
        tooltip="要在其中创建服务账户的 OpenAI 项目。创建轮换后不可更改。"
        placeholder="选择项目..."
        options={projects.map((project) => ({ value: project.id, label: project.name }))}
      />
      <TextField
        name="parameters.name"
        label="服务账户名称"
        tooltip="生成的服务账户的描述性名称。此名称将连同服务账户创建时间戳后缀一并保存在 OpenAI 控制台以供参考。"
        placeholder="OpenAI 服务账户名称"
        maxLength={OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH}
      />
    </>
  );
}

function OpenAIReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[
          ["Project ID", parameters.projectId],
          ["Service Account Name", parameters.name]
        ]}
      />
      <MappingReview rows={[["API Key", "apiKey"]]} />
    </>
  );
}

function DatadogApiParameters() {
  return (
    <TextField
      name="parameters.name"
      label="密钥名称"
      tooltip="生成的 Datadog API 密钥的名称"
      placeholder="Infisical 已轮换的 API 密钥"
      maxLength={DATADOG_API_KEY_NAME_MAX_LENGTH}
    />
  );
}

function DatadogApiReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection label="参数" items={[["Key Name", parameters.name]]} />
      <MappingReview
        rows={[
          ["API Key ID", "apiKeyId"],
          ["API Key", "apiKey"]
        ]}
      />
    </>
  );
}

function DatadogApplicationParameters() {
  const accounts = useConnectionOptions(useV4Adapter("secrets").useDatadogServiceAccounts);
  return (
    <ResourceComboboxField
      name="parameters.serviceAccountId"
      label="服务账户"
      placeholder="选择服务账户..."
      options={accounts.map((account) => ({
        value: account.id,
        label: account.name
      }))}
    />
  );
}

function DatadogApplicationReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[["Service Account ID", parameters.serviceAccountId]]}
      />
      <MappingReview
        rows={[
          ["Application Key ID", "applicationKeyId"],
          ["Application Key", "applicationKey"]
        ]}
      />
    </>
  );
}

function ConvexParameters() {
  return (
    <TextField
      name="parameters.namePrefix"
      label="名称前缀"
      placeholder="例如 infisical-rotation"
    />
  );
}

function ConvexReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection label="参数" items={[["Name Prefix", parameters.namePrefix]]} />
      <MappingReview rows={[["Access Key", "accessKey"]]} />
    </>
  );
}

function FireworksParameters() {
  const accounts = useConnectionOptions(useV4Adapter("secrets").useFireworksServiceAccounts);
  return (
    <ResourceComboboxField
      name="parameters.serviceAccountUserId"
      label="服务账户"
      tooltip="要为其创建 API 密钥的 Fireworks 服务账户"
      placeholder="选择服务账户..."
      options={accounts.map((account) => ({
        value: getUserId(account.name),
        label: `${account.displayName} (${getUserId(account.name)})`
      }))}
    />
  );
}

function FireworksReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[["Service Account", parameters.serviceAccountUserId]]}
      />
      <MappingReview rows={[["API Key", "apiKey"]]} />
    </>
  );
}

function RedisParameters() {
  return (
    <>
      <TextField
        name="parameters.permissionScope"
        label="权限范围"
        defaultValue=""
        placeholder="~* +@read @write"
        tooltip={
          <Stack gap={8}>
            <p>
              这是将为签发的 Redis 用户设置的访问控制权限。格式必须为有效的 Redis ACL 模式。
            </p>
            <p>
              默认值为 <code>~* +@all</code>。您可以根据需要进行修改。
            </p>
            <p>
              如需了解更多信息，请参阅{" "}
              <a
                href="https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Redis ACL 文档
              </a>
              .
            </p>
          </Stack>
        }
      />
      <PasswordRequirementsFields />
    </>
  );
}

function RedisReview() {
  const { parameters } = useValues();
  return (
    <>
      <ReviewSection
        label="参数"
        items={[["Permission Scope", parameters.permissionScope]]}
      />
      <PasswordRequirementsReview requirements={parameters.passwordRequirements} />
      <MappingReview
        rows={[
          ["Username", "username"],
          ["Password", "password"]
        ]}
      />
    </>
  );
}

export const providerRotationViews = {
  [SecretRotation.Auth0ClientSecret]: {
    Parameters: Auth0Parameters,
    Mappings: mappings(SecretRotation.Auth0ClientSecret, clientRows),
    Review: Auth0Review
  },
  [SecretRotation.AzureClientSecret]: {
    Parameters: AzureParameters,
    Mappings: mappings(SecretRotation.AzureClientSecret, clientRows),
    Review: AzureReview
  },
  [SecretRotation.AwsIamUserSecret]: {
    Parameters: AwsParameters,
    Mappings: mappings(SecretRotation.AwsIamUserSecret, [
      ["Access Key ID", "accessKeyId"],
      ["Secret Access Key", "secretAccessKey"]
    ]),
    Review: AwsReview
  },
  [SecretRotation.OktaClientSecret]: {
    Parameters: OktaParameters,
    Mappings: mappings(SecretRotation.OktaClientSecret, clientRows),
    Review: OktaReview
  },
  [SecretRotation.DatabricksServicePrincipalSecret]: {
    Parameters: DatabricksParameters,
    Mappings: mappings(SecretRotation.DatabricksServicePrincipalSecret, clientRows),
    Review: DatabricksReview
  },
  [SecretRotation.SalesforceOauthCredentials]: {
    Parameters: SalesforceParameters,
    Mappings: mappings(SecretRotation.SalesforceOauthCredentials, [
      ["Consumer Key", "consumerKey"],
      ["Consumer Secret", "consumerSecret"]
    ]),
    Review: SalesforceReview
  },
  [SecretRotation.GcpServiceAccountKey]: {
    Parameters: GcpParameters,
    Mappings: mappings(SecretRotation.GcpServiceAccountKey, [
      ["Service Account Key", "serviceAccountKey"]
    ]),
    Review: GcpReview
  },
  [SecretRotation.OpenAIServiceAccount]: {
    Parameters: OpenAIParameters,
    Mappings: mappings(SecretRotation.OpenAIServiceAccount, [["API Key", "apiKey"]]),
    Review: OpenAIReview
  },
  [SecretRotation.DatadogApiKey]: {
    Parameters: DatadogApiParameters,
    Mappings: mappings(SecretRotation.DatadogApiKey, [
      ["API Key ID", "apiKeyId"],
      ["API Key", "apiKey"]
    ]),
    Review: DatadogApiReview
  },
  [SecretRotation.DatadogApplicationKeySecret]: {
    Parameters: DatadogApplicationParameters,
    Mappings: mappings(SecretRotation.DatadogApplicationKeySecret, [
      ["Application Key ID", "applicationKeyId"],
      ["Application Key", "applicationKey"]
    ]),
    Review: DatadogApplicationReview
  },
  [SecretRotation.ConvexAccessKey]: {
    Parameters: ConvexParameters,
    Mappings: mappings(SecretRotation.ConvexAccessKey, [["Access Key", "accessKey"]]),
    Review: ConvexReview
  },
  [SecretRotation.FireworksApiKey]: {
    Parameters: FireworksParameters,
    Mappings: mappings(SecretRotation.FireworksApiKey, [["API Key", "apiKey"]]),
    Review: FireworksReview
  },
  [SecretRotation.RedisCredentials]: {
    Parameters: RedisParameters,
    Mappings: mappings(SecretRotation.RedisCredentials, [
      ["Username", "username"],
      ["Password", "password"]
    ]),
    Review: RedisReview
  }
} satisfies Partial<Record<SecretRotation, RotationViews>>;

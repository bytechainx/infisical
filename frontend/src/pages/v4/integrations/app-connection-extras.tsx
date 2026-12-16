import { useMemo, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { Field, FieldDescription, FieldLegend, FieldSet } from "@infisical/cipher/ui/field";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { Select } from "@infisical/cipher/ui/select";
import { Snippet } from "@infisical/cipher/ui/snippet";

import { AppConnection } from "@app/hooks/api/appConnections/enums";
import type { TAppConnection } from "@app/hooks/api/appConnections/types";
import { DatabricksConnectionScope } from "@app/hooks/api/appConnections/types/databricks-connection";
import { ProjectType } from "@app/hooks/api/projects/types";
import type { AppConnectionPreset } from "@app/pages/v4/components/app-connection-form";

import { useOrgId } from "../access/permissions";
import { useV4Adapter } from "../data/adapters";
import { CONNECTION_PRESETS } from "../data/integrations/connection-presets";
import { gcpPreset, s3CompatiblePreset } from "../data/integrations/presets/cloud";
import { gitHubPreset, withAwsExternalId } from "../data/integrations/presets/core";
import {
  editedWorkloadIdentityProvider,
  parseWorkloadIdentityProvider
} from "../data/integrations/presets/gcp-workload-identity";
import { type FederatedCredential, federatedCredentialOf } from "./app-connection-model";

/**
 * The app's preset with the parts main builds from server data: the organization's GitHub Apps and
 * the S3 Compatible hosts the server allows. Loading stays true until those arrive, because the
 * form reads its defaults and schema once.
 */
export const useConnectionPreset = (
  app: AppConnection | undefined,
  projectId?: string | null,
  projectType?: ProjectType
) => {
  const orgId = useOrgId();
  const gitHub = useV4Adapter("integrations").useGitHubApps(
    app === AppConnection.GitHub ? orgId : undefined,
    projectId
  );
  const config = useV4Adapter("admin").useServerConfig();
  const gitHubApps = gitHub.data;
  const hostnames = config.data?.allowedStorageHostnames;
  const preset = useMemo((): AppConnectionPreset | undefined => {
    if (app === AppConnection.S3Compatible) return s3CompatiblePreset(hostnames ?? []);
    if (app === AppConnection.GitHub) return gitHubPreset(gitHubApps ?? []);
    if (app === AppConnection.GCP) return gcpPreset(orgId);
    const base = app ? CONNECTION_PRESETS[app] : undefined;
    if (base && app === AppConnection.AWS && projectType === ProjectType.AgentVault && projectId)
      return withAwsExternalId(base, projectId);
    return base;
  }, [app, gitHubApps, hostnames, orgId, projectId, projectType]);
  const loading =
    (app === AppConnection.GitHub && gitHub.isPending && !gitHub.error) ||
    (app === AppConnection.S3Compatible && config.isPending && !config.error);
  return { preset, loading };
};

/** Main's RotationConfirmation, asked before a save turns automatic rotation on. */
export const useRotationConfirmation = () => {
  const [resolve, setResolve] = useState<((confirmed: boolean) => void) | null>(null);
  const settle = (confirmed: boolean) => {
    resolve?.(confirmed);
    setResolve(null);
  };
  return {
    confirm: () =>
      new Promise<boolean>((done) => {
        setResolve(() => done);
      }),
    dialog: (
      <AlertDialog open={resolve !== null} onOpenChange={(next) => !next && settle(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要开启自动轮换吗？</AlertDialogTitle>
            <AlertDialogDescription>
              Infisical 将按您设置的计划轮换此凭据并吊销您输入的凭据，因此您将无法再自行管理它。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                settle(true);
              }}
            >
              开启轮换
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  };
};

/** Main's PlatformManagedConfirmationModal, asked before creating a connection Infisical will own. */
export const usePlatformManagedConfirmation = () => {
  const [resolve, setResolve] = useState<((confirmed: boolean) => void) | null>(null);
  const settle = (confirmed: boolean) => {
    resolve?.(confirmed);
    setResolve(null);
  };
  return {
    confirm: () =>
      new Promise<boolean>((done) => {
        setResolve(() => done);
      }),
    dialog: (
      <AlertDialog open={resolve !== null} onOpenChange={(next) => !next && settle(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>平台托管凭据</AlertDialogTitle>
            <AlertDialogDescription>
              创建后，Infisical 将更新此连接的密码，您将无法再直接访问它。确定要让 Infisical 管理此连接的凭据吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                settle(true);
              }}
            >
              授予 Infisical 所有权
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  };
};

/** What to add to the managed identity in Azure. The subject names the connection, so it exists first. */
const FederatedCredentialDetails = ({
  credential
}: {
  credential: FederatedCredential | undefined;
}) => (
  <FieldSet>
    <FieldLegend>联合凭据</FieldLegend>
    <FieldDescription>
      使用这些值在 Azure 的托管身份中添加联合凭据，然后验证连接。
    </FieldDescription>
    {credential ? (
      <>
        {credential.issuerUrl ? (
          <Field label="颁发者">
            <Snippet label="颁发者" copyLabel="Copy issuer" value={credential.issuerUrl} />
          </Field>
        ) : (
          <Alert tone="bad" title="无签发者">
            由于未设置 SITE_URL，颁发者不可用。请将其设置为此实例的公共 URL。
          </Alert>
        )}
        <Field label="主题标识符">
          <Snippet
            label="主题标识符"
            copyLabel="Copy subject identifier"
            value={credential.subjectIdentifier}
          />
        </Field>
        <Field label="受众">
          <Snippet label="受众" copyLabel="Copy audience" value={credential.audience} />
        </Field>
      </>
    ) : (
      <Alert tone="warn">服务器未返回联合凭证。</Alert>
    )}
  </FieldSet>
);

enum BindingScope {
  Connection = "connection",
  Project = "project"
}

const BINDING_SCOPE_OPTIONS = [
  { value: BindingScope.Connection, label: "仅限此连接" },
  { value: BindingScope.Project, label: "此 Infisical 项目中的任意连接" }
];

const PROJECT_ID_PLACEHOLDER = "<GCP_PROJECT_ID>";

/**
 * Main's GCP setup: the federated credential, then gcloud commands for the pool, the provider and
 * the binding. It follows the form's unsaved edits, so GCP can be set up for a new target before
 * the connection is verified with it.
 */
const GcpWorkloadIdentitySetup = ({
  connection,
  editedCredentials
}: {
  connection: TAppConnection;
  editedCredentials?: Record<string, unknown>;
}) => {
  const [bindingScope, setBindingScope] = useState(BindingScope.Connection);
  const credential = federatedCredentialOf(connection);
  const stored = connection.credentials as {
    workloadIdentityProvider: string;
    serviceAccountEmail?: string;
  };
  const savedServiceAccountEmail = stored.serviceAccountEmail || undefined;
  const workloadIdentityProvider =
    editedWorkloadIdentityProvider(editedCredentials) ?? stored.workloadIdentityProvider;
  const editedEmail = editedCredentials?.serviceAccountEmail as string | undefined;
  const serviceAccountEmail =
    editedEmail === undefined ? savedServiceAccountEmail : editedEmail.trim() || undefined;
  const isEdited =
    workloadIdentityProvider !== stored.workloadIdentityProvider ||
    serviceAccountEmail !== savedServiceAccountEmail;
  const provider = parseWorkloadIdentityProvider(workloadIdentityProvider);
  const { projectId } = connection;
  const scope = projectId ? bindingScope : BindingScope.Connection;

  if (!credential)
    return <Alert tone="warn">服务器未返回联合凭证。</Alert>;

  const { issuerUrl, subjectIdentifier } = credential;
  const audience =
    workloadIdentityProvider === stored.workloadIdentityProvider
      ? credential.audience
      : `https://iam.googleapis.com/${workloadIdentityProvider}`;
  const poolPath =
    provider &&
    `projects/${provider.projectNumber}/locations/global/workloadIdentityPools/${provider.poolId}`;
  const member =
    poolPath &&
    (scope === BindingScope.Project
      ? `principalSet://iam.googleapis.com/${poolPath}/attribute.project_id/${projectId}`
      : `principal://iam.googleapis.com/${poolPath}/subject/${subjectIdentifier}`);

  return (
    <FieldSet>
      <FieldLegend>联合凭据</FieldLegend>
      <FieldDescription>
        {isEdited
          ? "这些值使用您输入的凭证，验证成功后将予以保存。请使用它们配置 GCP，然后验证连接。"
          : "使用这些值配置 GCP，然后验证连接。"}
      </FieldDescription>
      {issuerUrl ? (
        <Field label="颁发者">
          <Snippet label="颁发者" copyLabel="Copy issuer" value={issuerUrl} />
        </Field>
      ) : (
        <Alert tone="bad" title="无签发者">
          由于未设置 SITE_URL，颁发者不可用。请将其设置为此实例的公共 HTTPS URL，且 GCP 必须能够访问该地址。
        </Alert>
      )}
      <Field label="主题标识符">
        <Snippet
          label="主题标识符"
          copyLabel="Copy subject identifier"
          value={subjectIdentifier}
        />
      </Field>
      <Field label="受众">
        <Snippet label="受众" copyLabel="Copy audience" value={audience} />
      </Field>
      {provider && member && (
        <FieldSet>
          <FieldLegend>配置命令</FieldLegend>
          <FieldDescription>
            使用 gcloud CLI 运行这些命令。请替换 {PROJECT_ID_PLACEHOLDER} 替换为该编号对应的项目 ID： {provider.projectNumber}.
          </FieldDescription>
          <CodeBlock
            label="如果池不存在，则自动创建"
            language="shell"
            wrap
            code={[
              `gcloud iam workload-identity-pools create ${provider.poolId} \\`,
              `  --project ${PROJECT_ID_PLACEHOLDER} \\`,
              "  --location global \\",
              '  --display-name "Infisical"'
            ].join("\n")}
          />
          {issuerUrl && (
            <CodeBlock
              label="创建提供商"
              language="shell"
              wrap
              code={[
                `gcloud iam workload-identity-pools providers create-oidc ${provider.providerId} \\`,
                `  --project ${PROJECT_ID_PLACEHOLDER} \\`,
                "  --location global \\",
                `  --workload-identity-pool ${provider.poolId} \\`,
                `  --issuer-uri "${issuerUrl}" \\`,
                '  --attribute-mapping "google.subject=assertion.sub,attribute.project_id=assertion.project_id"'
              ].join("\n")}
            />
          )}
          {projectId && (
            <Field
              label="授予访问权限给"
              description={
                scope === BindingScope.Project
                  ? "匹配 project_id 声明，因此该项目中所有 GCP 连接均可使用此授权。"
                  : "匹配此连接的 subject，因此其他连接无法使用此授权。"
              }
            >
              <Select
                label="授予访问权限给"
                options={BINDING_SCOPE_OPTIONS}
                value={bindingScope}
                onValueChange={(next) => setBindingScope(next as BindingScope)}
              />
            </Field>
          )}
          <Field label={scope === BindingScope.Project ? "主体集" : "主体"}>
            <Snippet
              label={scope === BindingScope.Project ? "主体集" : "主体"}
              copyLabel="Copy principal"
              value={member}
            />
          </Field>
          {!serviceAccountEmail && (
            <FieldDescription>
              Infisical 直接使用联合令牌，无需服务账户。请将此连接所需的角色（例如密钥管理角色）授予上述主体。请将 &amp;lt;ROLE&amp;gt; 替换为每个角色。
            </FieldDescription>
          )}
          <CodeBlock
            label={
              serviceAccountEmail
                ? "允许主体模拟该服务账户"
                : "向主体授予角色"
            }
            language="shell"
            wrap
            code={(serviceAccountEmail
              ? [
                  `gcloud iam service-accounts add-iam-policy-binding "${serviceAccountEmail}" \\`,
                  "  --role roles/iam.workloadIdentityUser \\",
                  `  --member "${member}"`
                ]
              : [
                  `gcloud projects add-iam-policy-binding ${PROJECT_ID_PLACEHOLDER} \\`,
                  "  --role <ROLE> \\",
                  `  --member "${member}"`
                ]
            ).join("\n")}
          />
          <Alert tone="warn">
            请勿向整个身份池（principalSet://.../*）授予访问权限。该提供程序会接受此 Infisical 组织签发的所有令牌，因此需要通过绑定来限制访问范围。
          </Alert>
        </FieldSet>
      )}
    </FieldSet>
  );
};

/** What to configure at the provider before a federated connection can be verified. */
export const FederatedSetup = ({
  connection,
  editedCredentials
}: {
  connection: TAppConnection;
  editedCredentials?: Record<string, unknown>;
}) =>
  connection.app === AppConnection.GCP ? (
    <GcpWorkloadIdentitySetup connection={connection} editedCredentials={editedCredentials} />
  ) : (
    <FederatedCredentialDetails credential={federatedCredentialOf(connection)} />
  );

const SCOPE_OPTIONS = [
  {
    value: DatabricksConnectionScope.Secrets,
    label: DatabricksConnectionScope.Secrets,
    description: "将密钥同步至 Databricks 密钥作用域。"
  },
  {
    value: DatabricksConnectionScope.Authentication,
    label: DatabricksConnectionScope.Authentication,
    description: "在轮换期间创建和删除服务主体密钥。"
  },
  {
    value: DatabricksConnectionScope.Scim,
    label: DatabricksConnectionScope.Scim,
    description: "在设置轮换时列出服务主体。"
  }
];

export const DatabricksScopesField = ({
  value,
  onChange,
  disabled
}: {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) => (
  <Field
    label="范围"
    optional
    description="留空以请求 all-apis，从而允许服务主体可访问的所有 API。"
  >
    <MultiSelect
      label="范围"
      placeholder="all-apis"
      options={SCOPE_OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
      quickActions={false}
    />
  </Field>
);

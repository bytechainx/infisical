import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, CopyIcon, Info, TriangleAlertIcon } from "lucide-react";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  CodeBlock,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  SecretInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant, useToggle } from "@app/hooks";
import { GcpConnectionMethod, TGcpConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { gcpConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { useAppConnectionForm } from "./AppConnectionFormContext";
import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";
import {
  FederatedCredentialValue,
  GENERATED_VALUE_BORDER
} from "./shared/FederatedCredentialValue";

type Props = {
  appConnection?: TGcpConnection;
  onSubmit: (formData: SubmitData) => Promise<void>;
};

const WORKLOAD_IDENTITY_PROVIDER_PATTERN =
  /^projects\/([0-9]{1,20})\/locations\/global\/workloadIdentityPools\/([a-z0-9-]{4,32})\/providers\/([a-z0-9-]{4,32})$/;

const parseWorkloadIdentityProvider = (workloadIdentityProvider: string) => {
  const match = WORKLOAD_IDENTITY_PROVIDER_PATTERN.exec(workloadIdentityProvider);
  if (!match) return null;

  const [, projectNumber, poolId, providerId] = match;
  return { projectNumber, poolId, providerId };
};

type TWorkloadIdentityProviderParts = { projectNumber: string; poolId: string; providerId: string };

const toWorkloadIdentityProvider = ({
  projectNumber,
  poolId,
  providerId
}: TWorkloadIdentityProviderParts) =>
  `projects/${projectNumber.trim()}/locations/global/workloadIdentityPools/${poolId.trim()}/providers/${providerId.trim()}`;

// GCP keeps a deleted pool's ID reserved for 30 days, so a fixed default would collide with one deleted earlier.
// getRandomValues rather than randomUUID, which browsers only expose over HTTPS or localhost.
const randomGcpId = () =>
  `infisical-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;

type FormData = z.infer<typeof formSchema>;

// What the API takes: the three provider fields joined into the provider's resource name
type SubmitData =
  | Extract<FormData, { method: GcpConnectionMethod.ServiceAccountImpersonation }>
  | (Omit<
      Extract<FormData, { method: GcpConnectionMethod.WorkloadIdentityFederation }>,
      "credentials"
    > & {
      credentials: { workloadIdentityProvider: string; serviceAccountEmail?: string };
    });

type TWorkloadIdentityFederationConnection = Extract<
  TGcpConnection,
  { method: GcpConnectionMethod.WorkloadIdentityFederation }
>;

const getDefaultValues = (appConnection?: TGcpConnection) => {
  if (!appConnection) {
    return {
      app: AppConnection.GCP,
      method: GcpConnectionMethod.ServiceAccountImpersonation
    } as const;
  }

  if (appConnection.method === GcpConnectionMethod.WorkloadIdentityFederation) {
    const parts = parseWorkloadIdentityProvider(appConnection.credentials.workloadIdentityProvider);
    return {
      name: appConnection.name,
      description: appConnection.description,
      app: appConnection.app,
      method: appConnection.method,
      credentials: {
        projectNumber: parts?.projectNumber ?? "",
        poolId: parts?.poolId ?? "",
        providerId: parts?.providerId ?? "",
        serviceAccountEmail: appConnection.credentials.serviceAccountEmail ?? ""
      }
    };
  }

  return appConnection;
};

enum BindingScope {
  Connection = "connection",
  Project = "project"
}

const WorkloadIdentityFederationSetup = ({
  appConnection,
  editedProvider,
  editedServiceAccountEmail
}: {
  appConnection: TWorkloadIdentityFederationConnection;
  editedProvider?: string;
  editedServiceAccountEmail?: string;
}) => {
  const scopeVariant = useScopeVariant();
  const [bindingScope, setBindingScope] = useState(BindingScope.Connection);

  const { federatedCredential } = appConnection.credentials;
  const savedProvider = appConnection.credentials.workloadIdentityProvider;
  const savedServiceAccountEmail = appConnection.credentials.serviceAccountEmail || undefined;

  // Follows the form's unsaved edits, so GCP can be set up for a new target before verifying it
  const workloadIdentityProvider =
    editedProvider && parseWorkloadIdentityProvider(editedProvider)
      ? editedProvider
      : savedProvider;
  const serviceAccountEmail =
    editedServiceAccountEmail === undefined
      ? savedServiceAccountEmail
      : editedServiceAccountEmail.trim() || undefined;
  const provider = parseWorkloadIdentityProvider(workloadIdentityProvider);
  const isEdited =
    workloadIdentityProvider !== savedProvider || serviceAccountEmail !== savedServiceAccountEmail;

  if (!federatedCredential) return null;

  const { issuerUrl, subjectIdentifier } = federatedCredential;
  const audience =
    workloadIdentityProvider === savedProvider
      ? federatedCredential.audience
      : `https://iam.googleapis.com/${workloadIdentityProvider}`;
  const { projectId } = appConnection;
  const effectiveBindingScope = projectId ? bindingScope : BindingScope.Connection;

  const poolPath =
    provider &&
    `projects/${provider.projectNumber}/locations/global/workloadIdentityPools/${provider.poolId}`;
  const member =
    poolPath &&
    (effectiveBindingScope === BindingScope.Project
      ? `principalSet://iam.googleapis.com/${poolPath}/attribute.project_id/${projectId}`
      : `principal://iam.googleapis.com/${poolPath}/subject/${subjectIdentifier}`);

  const poolCommand =
    provider &&
    [
      `gcloud iam workload-identity-pools create ${provider.poolId} \\`,
      "  --project <GCP_PROJECT_ID> \\",
      "  --location global \\",
      '  --display-name "Infisical"'
    ].join("\n");

  const providerCommand =
    provider &&
    issuerUrl &&
    [
      `gcloud iam workload-identity-pools providers create-oidc ${provider.providerId} \\`,
      "  --project <GCP_PROJECT_ID> \\",
      "  --location global \\",
      `  --workload-identity-pool ${provider.poolId} \\`,
      `  --issuer-uri "${issuerUrl}" \\`,
      '  --attribute-mapping "google.subject=assertion.sub,attribute.project_id=assertion.project_id"'
    ].join("\n");

  const bindingCommand =
    member &&
    (serviceAccountEmail
      ? [
          `gcloud iam service-accounts add-iam-policy-binding "${serviceAccountEmail}" \\`,
          "  --role roles/iam.workloadIdentityUser \\",
          `  --member "${member}"`
        ]
      : [
          "gcloud projects add-iam-policy-binding <GCP_PROJECT_ID> \\",
          "  --role <ROLE> \\",
          `  --member "${member}"`
        ]
    ).join("\n");

  return (
    <>
      <p className="text-xs leading-normal text-accent">
        {isEdited
          ? "这些值使用您输入的凭证，验证成功后将予以保存。请使用它们配置 GCP，然后验证连接。"
          : "使用这些值配置 GCP，然后验证连接。"}
      </p>
      {issuerUrl ? (
        <FederatedCredentialValue label="颁发者" value={issuerUrl} />
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-accent">颁发者</span>
          <p className="text-xs leading-normal text-danger">
            由于未设置 SITE_URL，颁发者不可用。请将其设置为此实例的公共 HTTPS URL，且 GCP 必须能够访问该地址。
          </p>
        </div>
      )}
      <FederatedCredentialValue
        label="主题标识符"
        value={subjectIdentifier}
        className={GENERATED_VALUE_BORDER[scopeVariant]}
      />
      <FederatedCredentialValue label="受众" value={audience} />

      {provider && poolCommand && member && bindingCommand && (
        <div className="mt-2 flex flex-col gap-3">
          <span className="text-sm font-medium">配置命令</span>
          <p className="text-xs leading-normal text-accent">
            使用 gcloud CLI 运行这些命令。请替换{" "}
            <code className="font-mono">&lt;GCP_PROJECT_ID&gt;</code> 替换为该编号对应的项目 ID： {provider.projectNumber}.
          </p>
          <CodeBlock label="如果池不存在，则自动创建" value={poolCommand} />
          {providerCommand && <CodeBlock label="创建提供商" value={providerCommand} />}
          {projectId && (
            <Field>
              <FieldLabel htmlFor="gcp-binding-scope">授予访问权限给</FieldLabel>
              <Select
                value={bindingScope}
                onValueChange={(value) => setBindingScope(value as BindingScope)}
              >
                <SelectTrigger id="gcp-binding-scope" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={BindingScope.Connection}>仅限此连接</SelectItem>
                  <SelectItem value={BindingScope.Project}>
                    此 Infisical 项目中的任意连接
                  </SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                {effectiveBindingScope === BindingScope.Project
                  ? "匹配 project_id 声明，因此该项目中所有 GCP 连接均可使用此授权。"
                  : "匹配此连接的 subject，因此其他连接无法使用此授权。"}
              </FieldDescription>
            </Field>
          )}
          <FederatedCredentialValue
            label={effectiveBindingScope === BindingScope.Project ? "主体集" : "主体"}
            value={member}
          />
          {serviceAccountEmail ? (
            <CodeBlock
              label="允许主体模拟该服务账户"
              value={bindingCommand}
            />
          ) : (
            <>
              <p className="text-xs leading-normal text-accent">
                Infisical 直接使用联合令牌，无需服务账户。请将此连接所需的角色（例如密钥管理角色）授予上述主体。请将 <code className="font-mono">&lt;ROLE&gt;</code> 与每个角色关联。
              </p>
              <CodeBlock label="向主体授予角色" value={bindingCommand} />
            </>
          )}
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              请勿向整个身份池（principalSet://.../*）授予访问权限。该提供程序会接受此 Infisical 组织签发的所有令牌，因此需要通过绑定来限制访问范围。
            </AlertDescription>
          </Alert>
        </div>
      )}
    </>
  );
};

export const GcpConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const { isNewConnection } = useAppConnectionForm();
  const [hasVerifyFailed, setHasVerifyFailed] = useState(false);
  // Suggested for a new connection, so the user only needs to look up the project number; the setup commands
  // create a pool and provider with these IDs
  const [suggestedIds] = useState(() => ({ poolId: randomGcpId(), providerId: randomGcpId() }));

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(appConnection)
  });
  const { currentOrg } = useOrganization();

  const [isCopied, { timedToggle: toggleIsCopied }] = useToggle(false);
  const expectedAccountIdSuffix = currentOrg.id.split("-").slice(0, 2).join("-");

  const { handleSubmit, control, watch } = form;
  // The shared hint gives way to an error under either input, as a field's own hint does
  const credentialErrors = form.formState.errors.credentials as
    | { poolId?: { message?: string }; providerId?: { message?: string } }
    | undefined;
  const hasPoolOrProviderError = Boolean(credentialErrors?.poolId || credentialErrors?.providerId);

  const selectedMethod = watch("method");
  const watchedCredentials = watch("credentials") as
    | (Partial<TWorkloadIdentityProviderParts> & { serviceAccountEmail?: string })
    | undefined;
  const watchedProvider =
    watchedCredentials?.projectNumber && watchedCredentials.poolId && watchedCredentials.providerId
      ? toWorkloadIdentityProvider({
          projectNumber: watchedCredentials.projectNumber,
          poolId: watchedCredentials.poolId,
          providerId: watchedCredentials.providerId
        })
      : undefined;
  const isWorkloadIdentityFederation =
    selectedMethod === GcpConnectionMethod.WorkloadIdentityFederation;

  const onSubmitHandler = async (formData: FormData) => {
    if (formData.method !== GcpConnectionMethod.WorkloadIdentityFederation) {
      await onSubmit(formData);
      return;
    }

    const payload: SubmitData = {
      ...formData,
      credentials: {
        workloadIdentityProvider: toWorkloadIdentityProvider(formData.credentials),
        serviceAccountEmail: formData.credentials.serviceAccountEmail || undefined
      }
    };

    if (!isUpdate) {
      await onSubmit(payload);
      return;
    }

    setHasVerifyFailed(false);
    try {
      await onSubmit(payload);
    } catch {
      // The request's error toast already explains the failure
      setHasVerifyFailed(true);
    }
  };

  let submitLabel = isUpdate ? "Update Credentials" : "Connect to GCP";
  if (isWorkloadIdentityFederation) {
    if (!isUpdate) submitLabel = "Create Connection";
    else submitLabel = hasVerifyFailed ? "Retry Verification" : "Verify Connection";
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmitHandler)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        {appConnection && isWorkloadIdentityFederation && (
          <>
            <Field className="mb-4">
              <FieldLabel htmlFor="app-connection-name">名称</FieldLabel>
              <Input id="app-connection-name" value={appConnection.name} readOnly disabled />
            </Field>
            <Field className="mb-4">
              <FieldLabel htmlFor="app-connection-description">
                描述 <span className="text-muted">（可选）</span>
              </FieldLabel>
              <TextArea
                id="app-connection-description"
                className="resize-none"
                rows={2}
                placeholder="连接描述..."
                value={appConnection.description ?? ""}
                readOnly
                disabled
              />
            </Field>
          </>
        )}
        <Controller
          name="method"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="method">
                方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.GCP].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger id="method" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(GcpConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method).name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {isUpdate && isWorkloadIdentityFederation && (
                <FieldDescription>
                  连接创建后，名称和方式将无法更改。
                </FieldDescription>
              )}
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        {selectedMethod === GcpConnectionMethod.ServiceAccountImpersonation && (
          <Controller
            name="credentials.serviceAccountEmail"
            control={control}
            shouldUnregister
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="group mb-4">
                <FieldLabel htmlFor="service-account-email">服务账户邮箱</FieldLabel>
                <SecretInput
                  aria-describedby={
                    error
                      ? "service-account-email-description service-account-email-error"
                      : "service-account-email-description"
                  }
                  isError={Boolean(error)}
                  id="service-account-email"
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                />
                {!error && (
                  <FieldDescription id="service-account-email-description">
                    <span className="block">
                      {`服务账户 ID 必须以“${expectedAccountIdSuffix}”结尾`}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <IconButton
                            variant="ghost-muted"
                            size="xs"
                            aria-label="复制"
                            onClick={async () => {
                              if (isCopied) {
                                return;
                              }

                              if (!(await copyToClipboardOrNotify(expectedAccountIdSuffix))) return;
                              createNotification({
                                text: "已复制到剪贴板",
                                type: "info"
                              });

                              toggleIsCopied(2000);
                            }}
                            className="ml-1"
                          >
                            {isCopied ? (
                              <CheckIcon className="size-4" />
                            ) : (
                              <CopyIcon className="size-4" />
                            )}
                          </IconButton>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">复制</TooltipContent>
                      </Tooltip>
                    </span>
                    <span className="block">
                      示例：
                      <span className="ml-1">service-account-</span>
                      <span className="font-medium">{expectedAccountIdSuffix}</span>
                      <span>@my-project.iam.gserviceaccount.com</span>
                    </span>
                  </FieldDescription>
                )}
                <FieldError id="service-account-email-error" errors={[error]} />
              </Field>
            )}
          />
        )}
        {isWorkloadIdentityFederation && (
          <>
            <Controller
              name="credentials.projectNumber"
              control={control}
              shouldUnregister
              defaultValue=""
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="gcp-project-number">项目编号</FieldLabel>
                  <Input
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      setHasVerifyFailed(false);
                    }}
                    id="gcp-project-number"
                    disabled={isNewConnection}
                    inputMode="numeric"
                    placeholder="123456789012"
                    isError={Boolean(error)}
                  />
                  {!error && (
                    <FieldDescription>
                      包含该工作负载身份池的 GCP 项目编号。可通过以下命令查找：{" "}
                      <span className="font-mono whitespace-nowrap">
                        gcloud projects describe &lt;PROJECT_ID&gt;
                        --format=&quot;value(projectNumber)&quot;
                      </span>
                      .
                    </FieldDescription>
                  )}
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Field className="mb-4">
              <div className="grid grid-cols-2 gap-3">
                <Controller
                  name="credentials.poolId"
                  control={control}
                  shouldUnregister
                  defaultValue={suggestedIds.poolId}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="gcp-pool-id">资源池 ID</FieldLabel>
                      <Input
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          setHasVerifyFailed(false);
                        }}
                        id="gcp-pool-id"
                        disabled={isNewConnection}
                        isError={Boolean(error)}
                      />
                    </Field>
                  )}
                />
                <Controller
                  name="credentials.providerId"
                  control={control}
                  shouldUnregister
                  defaultValue={suggestedIds.providerId}
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="gcp-provider-id">提供程序 ID</FieldLabel>
                      <Input
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          setHasVerifyFailed(false);
                        }}
                        id="gcp-provider-id"
                        disabled={isNewConnection}
                        isError={Boolean(error)}
                      />
                    </Field>
                  )}
                />
              </div>
              <FieldDescription isOpen={!hasPoolOrProviderError}>
                {isUpdate
                  ? "信任此连接的工作负载身份池及提供商。"
                  : "用于新建池和提供商的建议 ID，创建连接后将通过设置命令创建它们。如需使用现有池和提供商，请输入其对应 ID。"}
              </FieldDescription>
              <FieldError errors={[credentialErrors?.poolId, credentialErrors?.providerId]} />
            </Field>
            <Controller
              name="credentials.serviceAccountEmail"
              control={control}
              shouldUnregister
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="wif-service-account-email">
                    服务账户邮箱 <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) => {
                      field.onChange(e);
                      setHasVerifyFailed(false);
                    }}
                    id="wif-service-account-email"
                    disabled={isNewConnection}
                    placeholder="infisical@my-project.iam.gserviceaccount.com"
                    isError={Boolean(error)}
                  />
                  {!error && (
                    <FieldDescription>
                      Infisical 所模拟的服务账户。留空则直接向该连接的主体授予 GCP 角色。
                    </FieldDescription>
                  )}
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
              <span className="text-sm font-medium">联合凭据</span>
              {appConnection?.method === GcpConnectionMethod.WorkloadIdentityFederation ? (
                <WorkloadIdentityFederationSetup
                  appConnection={appConnection}
                  editedProvider={watchedProvider}
                  editedServiceAccountEmail={watchedCredentials?.serviceAccountEmail}
                />
              ) : (
                <p className="text-xs leading-normal text-accent">
                  主题标识符包含连接 ID，因此 Infisical 会先创建连接。创建连接以获取用于配置 GCP 的值和 gcloud 命令。
                </p>
              )}
            </div>
          </>
        )}
        <AppConnectionFormFooter
          submitLabel={submitLabel}
          allowPristineSubmit={isUpdate && isWorkloadIdentityFederation}
        />
      </form>
    </FormProvider>
  );
};

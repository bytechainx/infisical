import crypto from "crypto";
import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  SecretInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SheetFooter,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { useSubscription } from "@app/context";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import {
  APP_CONNECTION_MAP,
  getAppConnectionMethodDetails,
  useGetAppConnectionOauthReturnUrl
} from "@app/helpers/appConnections";
import { isInfisicalCloud } from "@app/helpers/platform";
import { useScopeVariant } from "@app/hooks";
import { useGetAppConnectionOption } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  AzureKeyVaultConnectionMethod,
  TAzureKeyVaultConnection
} from "@app/hooks/api/appConnections/types/azure-key-vault-connection";
import { azureKeyVaultConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AzureKeyVaultFormData } from "../../../OauthCallbackPage/OauthCallbackPage.types";
import { useAppConnectionForm, useAppConnectionFormDirtyState } from "./AppConnectionFormContext";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";
import {
  AzureManagedIdentityConnectionDetails,
  AzureManagedIdentityFields
} from "./shared/AzureManagedIdentityFields";
import { CredentialRotationForm } from "./shared/CredentialRotationForm";

type ClientSecretForm = Extract<FormData, { method: AzureKeyVaultConnectionMethod.ClientSecret }>;
type CertificateForm = Extract<FormData, { method: AzureKeyVaultConnectionMethod.Certificate }>;
type ManagedIdentityForm = Extract<
  FormData,
  { method: AzureKeyVaultConnectionMethod.ManagedIdentity }
>;

type TInputFormData = ClientSecretForm | CertificateForm | ManagedIdentityForm;

type Props = {
  appConnection?: TAzureKeyVaultConnection;
  onSubmit: (formData: TInputFormData) => Promise<void>;
  projectId: string | undefined | null;
};

type FormData = z.infer<typeof formSchema>;

const getDefaultValues = (appConnection?: TAzureKeyVaultConnection): Partial<FormData> => {
  const defaultRotation = {
    rotationInterval: 30,
    rotateAtUtc: {
      hours: 0,
      minutes: 0
    }
  };

  if (!appConnection) {
    return {
      app: AppConnection.AzureKeyVault,
      method: AzureKeyVaultConnectionMethod.OAuth,
      isAutoRotationEnabled: false,
      rotation: defaultRotation,
      gatewayId: null,
      gatewayPoolId: null
    };
  }

  const base = {
    name: appConnection.name,
    description: appConnection.description,
    app: appConnection.app,
    method: appConnection.method,
    isAutoRotationEnabled: appConnection.isAutoRotationEnabled,
    rotation: appConnection.rotation ?? defaultRotation,
    gatewayId: appConnection.gatewayId,
    gatewayPoolId: appConnection.gatewayPoolId
  };
  const { credentials } = appConnection;

  switch (appConnection.method) {
    case AzureKeyVaultConnectionMethod.OAuth:
      if ("tenantId" in credentials) {
        return {
          ...base,
          method: AzureKeyVaultConnectionMethod.OAuth,
          tenantId: credentials.tenantId
        };
      }
      break;
    case AzureKeyVaultConnectionMethod.ClientSecret:
      if ("clientId" in credentials && "tenantId" in credentials) {
        return {
          ...base,
          method: AzureKeyVaultConnectionMethod.ClientSecret,
          credentials: {
            clientId: credentials.clientId,
            tenantId: credentials.tenantId,
            clientSecret: ""
          }
        };
      }
      break;
    case AzureKeyVaultConnectionMethod.Certificate:
      if ("clientId" in credentials && "tenantId" in credentials) {
        return {
          ...base,
          method: AzureKeyVaultConnectionMethod.Certificate,
          credentials: {
            clientId: credentials.clientId,
            tenantId: credentials.tenantId,
            certificateBody: "",
            privateKey: ""
          }
        };
      }
      break;
    case AzureKeyVaultConnectionMethod.ManagedIdentity:
      if ("clientId" in credentials && "tenantId" in credentials) {
        return {
          ...base,
          method: AzureKeyVaultConnectionMethod.ManagedIdentity,
          credentials: {
            clientId: credentials.clientId,
            tenantId: credentials.tenantId
          }
        };
      }
      break;
    default:
      return base;
  }

  return base;
};

export const AzureKeyVaultConnectionForm = ({ appConnection, onSubmit, projectId }: Props) => {
  const isUpdate = Boolean(appConnection);
  const { onCancel, isNewConnection } = useAppConnectionForm();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [hasVerifyFailed, setHasVerifyFailed] = useState(false);

  const {
    option: { oauthClientId },
    isLoading
  } = useGetAppConnectionOption(AppConnection.AzureKeyVault);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(appConnection)
  });

  const returnUrl = useGetAppConnectionOauthReturnUrl();

  const {
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { isSubmitting, isDirty }
  } = form;

  useAppConnectionFormDirtyState(isDirty);

  const scopeVariant = useScopeVariant();

  const selectedMethod = watch("method");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");

  const { subscription } = useSubscription();

  const federatedCredential =
    appConnection?.method === AzureKeyVaultConnectionMethod.ManagedIdentity
      ? appConnection.credentials.federatedCredential
      : undefined;

  const onSubmitHandler = async (formData: FormData) => {
    const state = crypto.randomBytes(16).toString("hex");

    switch (formData.method) {
      case AzureKeyVaultConnectionMethod.OAuth:
        setIsRedirecting(true);
        localStorage.setItem("latestCSRFToken", state);
        localStorage.setItem(
          "azureKeyVaultConnectionFormData",
          JSON.stringify({
            ...formData,
            connectionId: appConnection?.id,
            projectId,
            returnUrl
          } as AzureKeyVaultFormData)
        );
        window.location.assign(
          `https://login.microsoftonline.com/${formData.tenantId || "common"}/oauth2/v2.0/authorize?client_id=${oauthClientId}&response_type=code&redirect_uri=${window.location.origin}/organization/app-connections/azure/oauth/callback&response_mode=query&scope=https://vault.azure.net/.default%20openid%20offline_access&state=${state}<:>azure-key-vault`
        );
        break;
      case AzureKeyVaultConnectionMethod.ClientSecret:
        await onSubmit(formData);
        break;
      case AzureKeyVaultConnectionMethod.Certificate:
        await onSubmit(formData);
        break;
      case AzureKeyVaultConnectionMethod.ManagedIdentity:
        if (!isUpdate) {
          await onSubmit(formData);
          break;
        }
        setHasVerifyFailed(false);
        try {
          await onSubmit(formData);
        } catch {
          // The request's error toast already explains the failure
          setHasVerifyFailed(true);
        }
        break;
      default:
        throw new Error(`Unhandled Azure Connection method: ${(formData as FormData).method}`);
    }
  };

  let isMissingConfig: boolean;

  switch (selectedMethod) {
    case AzureKeyVaultConnectionMethod.OAuth:
      isMissingConfig = !oauthClientId;
      break;
    case AzureKeyVaultConnectionMethod.ClientSecret:
      isMissingConfig = false;
      break;
    case AzureKeyVaultConnectionMethod.Certificate:
    case AzureKeyVaultConnectionMethod.ManagedIdentity:
      isMissingConfig = false;
      break;
    default:
      throw new Error(`Unhandled Azure Connection method: ${selectedMethod}`);
  }

  const methodDetails = getAppConnectionMethodDetails(selectedMethod);

  const isManagedIdentity = selectedMethod === AzureKeyVaultConnectionMethod.ManagedIdentity;
  // Azure needs the connection ID in the subject, so a new connection is created from the federated credential step
  const isConfiguringManagedIdentity = isManagedIdentity && !isUpdate;

  let submitLabel = isUpdate ? "Reconnect to Azure" : "Connect to Azure";
  if (isManagedIdentity) {
    submitLabel = hasVerifyFailed ? "Retry Verification" : "Verify Connection";
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmitHandler)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        {appConnection && isManagedIdentity && (
          <AzureManagedIdentityConnectionDetails appConnection={appConnection} />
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
                    你想要使用的连接方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.AzureKeyVault].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => {
                  onChange(val);
                  if (val === AzureKeyVaultConnectionMethod.ManagedIdentity) {
                    setValue("isAutoRotationEnabled", false);
                  }
                }}
              >
                <SelectTrigger
                  id="method"
                  className="w-full"
                  isError={Boolean(error) || isMissingConfig}
                >
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AzureKeyVaultConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method).name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {isUpdate && isManagedIdentity && (
                <FieldDescription>
                  连接创建后，名称和方式将无法更改。
                </FieldDescription>
              )}
              <FieldError>
                {!isLoading && isMissingConfig
                  ? `尚未配置环境变量。${isInfisicalCloud()
                        ? "Please contact Infisical."
                        : `See documentation to configure Azure ${methodDetails.name} Connections.`}`
                  : error?.message}
              </FieldError>
            </Field>
          )}
        />

        {subscription.gateway && (
          <OrgPermissionCan
            I={OrgGatewayPermissionActions.AttachGateways}
            a={OrgPermissionSubjects.Gateway}
          >
            {(isAllowed) => (
              <Field className="mb-4">
                <FieldLabel>网关</FieldLabel>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <GatewayPicker
                        isDisabled={!isAllowed || isNewConnection}
                        value={{
                          gatewayId: gatewayId ?? null,
                          gatewayPoolId: gatewayPoolId ?? null
                        }}
                        onChange={({ gatewayId: newGwId, gatewayPoolId: newPoolId }) => {
                          setValue("gatewayId", newGwId, { shouldDirty: true });
                          setValue("gatewayPoolId", newPoolId, { shouldDirty: true });
                        }}
                      />
                    </div>
                  </TooltipTrigger>
                  {!isAllowed && (
                    <TooltipContent>
                      访问受限。你没有权限将网关附加到资源。
                    </TooltipContent>
                  )}
                </Tooltip>
              </Field>
            )}
          </OrgPermissionCan>
        )}

        {selectedMethod === AzureKeyVaultConnectionMethod.OAuth && (
          <Controller
            name="tenantId"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="tenantId">
                  租户 ID
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-sm">
                      Azure Active Directory (Entra ID) 租户 ID。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Input
                  {...field}
                  id="tenantId"
                  placeholder="00000000-0000-0000-0000-000000000000"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        )}

        {/* Client Secret-specific fields */}
        {selectedMethod === AzureKeyVaultConnectionMethod.ClientSecret && (
          <>
            <Controller
              name="credentials.tenantId"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.tenantId">
                    租户 ID
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        Azure Active Directory (Entra ID) 租户 ID。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="credentials.tenantId"
                    placeholder="00000000-0000-0000-0000-000000000000"
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.clientId"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.clientId">客户端 ID</FieldLabel>
                  <Input
                    {...field}
                    id="credentials.clientId"
                    placeholder="00000000-0000-0000-0000-000000000000"
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.clientSecret"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.clientSecret">客户端密钥</FieldLabel>
                  <Input
                    {...field}
                    id="credentials.clientSecret"
                    type="password"
                    placeholder="~JzD8e6S.tH~w8XRaNnKcb7W1fM4rCns7FY"
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <CredentialRotationForm>
              <Controller
                name="credentials.clientSecretKeyId"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="mb-4">
                    <FieldLabel htmlFor="credentials.clientSecretKeyId">
                      客户端密钥 ID
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm">
                          上述客户端密钥的密钥 ID。可在 Azure Portal 的“应用注册 &gt; 证书和密码”下找到。Infisical 需要此 ID 才能在轮换后吊销原密钥。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <Input
                      {...field}
                      id="credentials.clientSecretKeyId"
                      placeholder="00000000-0000-0000-0000-000000000000"
                      isError={Boolean(error)}
                    />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
            </CredentialRotationForm>
          </>
        )}

        {/* Certificate-specific fields */}
        {selectedMethod === AzureKeyVaultConnectionMethod.Certificate && (
          <>
            <Controller
              name="credentials.tenantId"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.tenantId">
                    租户 ID
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        Azure Active Directory (Entra ID) 租户 ID。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input
                    {...field}
                    id="credentials.tenantId"
                    placeholder="00000000-0000-0000-0000-000000000000"
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.clientId"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.clientId">客户端 ID</FieldLabel>
                  <Input
                    {...field}
                    id="credentials.clientId"
                    placeholder="00000000-0000-0000-0000-000000000000"
                    isError={Boolean(error)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.certificateBody"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.certificateBody">
                    证书
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        上传到您的 Azure 应用注册的 PEM 编码公钥证书。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "credentials.certificateBody-error" : undefined}
                    id="credentials.certificateBody"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="-----BEGIN CERTIFICATE-----..."
                  />
                  <FieldError id="credentials.certificateBody-error" errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.privateKey"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials.privateKey">
                    私钥
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        与该证书匹配的 PEM 编码私钥。私钥绝不会传输至 Azure，仅在本地用于签名客户端断言。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "credentials.privateKey-error" : undefined}
                    id="credentials.privateKey"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="-----BEGIN PRIVATE KEY-----..."
                  />
                  <FieldError id="credentials.privateKey-error" errors={[error]} />
                </Field>
              )}
            />
          </>
        )}

        {selectedMethod === AzureKeyVaultConnectionMethod.ManagedIdentity && (
          <AzureManagedIdentityFields
            isUpdate={isUpdate}
            federatedCredential={federatedCredential}
            onCredentialsChange={() => setHasVerifyFailed(false)}
          />
        )}

        <SheetFooter className="sticky bottom-0 -mx-4 items-center border-t bg-popover">
          {isConfiguringManagedIdentity ? (
            <Button variant={scopeVariant} isDisabled>
              创建连接
            </Button>
          ) : (
            <Button
              type="submit"
              variant={scopeVariant}
              isPending={isSubmitting || isRedirecting}
              isDisabled={
                isSubmitting ||
                (!isUpdate && !isDirty && selectedMethod !== AzureKeyVaultConnectionMethod.OAuth) ||
                isMissingConfig ||
                isRedirecting
              }
            >
              {submitLabel}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            isDisabled={isSubmitting || isRedirecting}
          >
            取消
          </Button>
          {isConfiguringManagedIdentity && (
            <span className="text-xs text-muted">请先配置联合凭据。</span>
          )}
        </SheetFooter>
      </form>
    </FormProvider>
  );
};

import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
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
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant } from "@app/hooks";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  AzureEntraIdConnectionMethod,
  TAzureEntraIdConnection
} from "@app/hooks/api/appConnections/types/azure-entra-id-connection";
import { azureEntraIdConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { useAppConnectionForm, useAppConnectionFormDirtyState } from "./AppConnectionFormContext";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";
import {
  AzureManagedIdentityConnectionDetails,
  AzureManagedIdentityFields
} from "./shared/AzureManagedIdentityFields";
import { CredentialRotationForm } from "./shared/CredentialRotationForm";

type FormData = z.infer<typeof formSchema>;

type Props = {
  appConnection?: TAzureEntraIdConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

const defaultRotation = {
  rotationInterval: 30,
  rotateAtUtc: {
    hours: 0,
    minutes: 0
  }
};

const getDefaultValues = (appConnection?: TAzureEntraIdConnection): Partial<FormData> => {
  if (!appConnection) {
    return {
      app: AppConnection.AzureEntraId,
      method: AzureEntraIdConnectionMethod.ClientSecret,
      isAutoRotationEnabled: false,
      rotation: defaultRotation,
      credentials: {
        tenantId: "",
        clientId: "",
        clientSecret: ""
      }
    };
  }

  const base = {
    name: appConnection.name,
    description: appConnection.description,
    app: AppConnection.AzureEntraId as const,
    isAutoRotationEnabled: appConnection.isAutoRotationEnabled,
    rotation: appConnection.rotation ?? defaultRotation
  };

  if (appConnection.method === AzureEntraIdConnectionMethod.ManagedIdentity) {
    return {
      ...base,
      method: AzureEntraIdConnectionMethod.ManagedIdentity,
      credentials: {
        tenantId: appConnection.credentials.tenantId,
        clientId: appConnection.credentials.clientId
      }
    };
  }

  return {
    ...base,
    method: AzureEntraIdConnectionMethod.ClientSecret,
    credentials: {
      tenantId: appConnection.credentials.tenantId,
      clientId: appConnection.credentials.clientId,
      clientSecret: ""
    }
  };
};

export const AzureEntraIdConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const { onCancel } = useAppConnectionForm();
  const [hasVerifyFailed, setHasVerifyFailed] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(appConnection)
  });

  const {
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { isSubmitting, isDirty }
  } = form;

  useAppConnectionFormDirtyState(isDirty);

  const scopeVariant = useScopeVariant();

  const selectedMethod = watch("method");

  const federatedCredential =
    appConnection?.method === AzureEntraIdConnectionMethod.ManagedIdentity
      ? appConnection.credentials.federatedCredential
      : undefined;

  const onSubmitHandler = async (formData: FormData) => {
    if (formData.method !== AzureEntraIdConnectionMethod.ManagedIdentity || !isUpdate) {
      await onSubmit(formData);
      return;
    }
    setHasVerifyFailed(false);
    try {
      await onSubmit(formData);
    } catch {
      // The request's error toast already explains the failure
      setHasVerifyFailed(true);
    }
  };

  const isManagedIdentity = selectedMethod === AzureEntraIdConnectionMethod.ManagedIdentity;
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
                    {APP_CONNECTION_MAP[AppConnection.AzureEntraId].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => {
                  onChange(val);
                  if (val === AzureEntraIdConnectionMethod.ManagedIdentity) {
                    setValue("isAutoRotationEnabled", false);
                  }
                }}
              >
                <SelectTrigger id="method" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AzureEntraIdConnectionMethod).map((method) => {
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
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        {selectedMethod === AzureEntraIdConnectionMethod.ClientSecret && (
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
                  <FieldLabel htmlFor="credentials.clientId">
                    客户端 ID
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        Azure 应用注册的应用程序（客户端）ID。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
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
                  <FieldLabel htmlFor="credentials.clientSecret">
                    客户端密钥
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm">
                        Azure 应用注册的客户端密钥。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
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

        {isManagedIdentity && (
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
              isPending={isSubmitting}
              isDisabled={isSubmitting || (!isUpdate && !isDirty)}
            >
              {submitLabel}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onCancel} isDisabled={isSubmitting}>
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

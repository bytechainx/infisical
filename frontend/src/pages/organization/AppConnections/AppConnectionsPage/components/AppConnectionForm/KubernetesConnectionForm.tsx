import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
  SecretInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { OrgPermissionSubjects } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { KubernetesConnectionMethod, TKubernetesConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  KUBERNETES_CLUSTER_URL_EXAMPLE as CLUSTER_URL_EXAMPLE,
  kubernetesConnectionFormSchema as formSchema
} from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TKubernetesConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

const EMPTY_TOKEN_CREDENTIALS = {
  url: "",
  token: "",
  sslRejectUnauthorized: true,
  sslCertificate: ""
};

export const KubernetesConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection
      ? {
          ...appConnection,
          credentials:
            appConnection.method === KubernetesConnectionMethod.ServiceAccountToken
              ? { ...EMPTY_TOKEN_CREDENTIALS, ...appConnection.credentials, token: "" }
              : {}
        }
      : {
          app: AppConnection.Kubernetes,
          method: KubernetesConnectionMethod.GatewayServiceAccount,
          gatewayId: null,
          gatewayPoolId: null,
          credentials: EMPTY_TOKEN_CREDENTIALS
        }
  });

  const { handleSubmit, control, setValue, watch, clearErrors } = form;

  const method = watch("method");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const usesGatewayServiceAccount = method === KubernetesConnectionMethod.GatewayServiceAccount;

  let submitLabel = "Connect to Kubernetes";
  if (isUpdate) submitLabel = usesGatewayServiceAccount ? "Update Gateway" : "Update Credentials";

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        <Controller
          name="method"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.Kubernetes].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => {
                  onChange(val);
                  // The gateway error names the method it was raised for.
                  clearErrors("gatewayId");
                }}
              >
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(KubernetesConnectionMethod).map((option) => {
                    return (
                      <SelectItem value={option} key={option}>
                        {getAppConnectionMethodDetails(option).name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <FieldDescription>
                {usesGatewayServiceAccount
                  ? "Infisical 作为运行在集群内部的网关服务账户进行身份验证。不会存储任何凭据。"
                  : "Infisical 使用集群 URL 和服务账户的令牌进行身份验证。"}
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <OrgPermissionCan
          I={OrgGatewayPermissionActions.AttachGateways}
          a={OrgPermissionSubjects.Gateway}
        >
          {(isAllowed) => (
            <Controller
              name="gatewayId"
              control={control}
              render={({ fieldState: { error } }) => {
                return (
                  <Field className="mb-4">
                    <FieldLabel>网关</FieldLabel>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <GatewayPicker
                            isError={Boolean(error)}
                            isRequired
                            isDisabled={!isAllowed}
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
                    <FieldDescription>
                      {usesGatewayServiceAccount
                        ? "选择在集群内部运行的网关。您稍后可以更改，但此方式始终需要配置一个网关。"
                        : "选择一个能够访问集群 API 服务器的网关。Infisical 仅通过该网关连接到集群。"}
                    </FieldDescription>
                    <FieldError errors={[error]} />
                  </Field>
                );
              }}
            />
          )}
        </OrgPermissionCan>
        {!usesGatewayServiceAccount && (
          <>
            <Controller
              name="credentials.url"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="cluster-url">集群 URL</FieldLabel>
                  <Input
                    id="cluster-url"
                    {...field}
                    placeholder={CLUSTER_URL_EXAMPLE}
                    isError={Boolean(error?.message)}
                  />
                  <FieldDescription>集群 API 服务器的地址。</FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.token"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="service-account-token">服务账户令牌</FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "service-account-token-error" : undefined}
                    id="service-account-token"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  <FieldError id="service-account-token-error" errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.sslRejectUnauthorized"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mt-2 mb-4">
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="ssl-reject-unauthorized">验证 TLS 证书</Label>
                      <FieldDescription>
                        启用后，仅当 API 服务器提供有效且受信任的证书时，Infisical 才会建立连接。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      aria-invalid={Boolean(error)}
                      id="ssl-reject-unauthorized"
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.sslCertificate"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="ssl-certificate">
                    CA 证书 <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <TextArea
                    id="ssl-certificate"
                    {...field}
                    value={field.value ?? ""}
                    placeholder={"-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"}
                    rows={5}
                    isError={Boolean(error?.message)}
                  />
                  <FieldDescription>
                    如果 API 服务器的证书由私有 CA 签发，请粘贴集群的 CA 证书。留空则使用系统信任存储进行验证。
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </>
        )}
        <AppConnectionFormFooter
          submitLabel={submitLabel}
          allowPristineSubmit={isUpdate && usesGatewayServiceAccount}
        />
      </form>
    </FormProvider>
  );
};

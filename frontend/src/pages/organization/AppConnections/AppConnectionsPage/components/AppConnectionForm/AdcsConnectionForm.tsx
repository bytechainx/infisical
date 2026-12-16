import { Controller, DefaultValues, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Info, TriangleAlertIcon } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { OrgPermissionSubjects } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { AdcsConnectionMethod, TAdcsConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { GatewayCapability } from "@app/hooks/api/gateways-v2/types";
import { gatewaysQueryKeys } from "@app/hooks/api/gateways/queries";
import { adcsConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TAdcsConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

const getDefaultValues = (appConnection?: TAdcsConnection): DefaultValues<FormData> => {
  if (!appConnection) {
    return {
      app: AppConnection.ADCS,
      method: AdcsConnectionMethod.UsernamePassword,
      gatewayId: null,
      gatewayPoolId: null,
      credentials: {
        host: "",
        username: "",
        password: ""
      }
    };
  }

  if (appConnection.method === AdcsConnectionMethod.Kerberos) {
    return {
      ...appConnection,
      credentials: {
        ...appConnection.credentials,
        kdcAddress: appConnection.credentials.kdcAddress ?? "",
        spn: appConnection.credentials.spn ?? ""
      }
    };
  }

  return appConnection;
};

export const AdcsConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(appConnection)
  });

  const { handleSubmit, control, setValue, watch } = form;

  const selectedMethod = watch("method");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const caHost = watch("credentials.host");

  const isKerberos = selectedMethod === AdcsConnectionMethod.Kerberos;
  const defaultSpn = `host/${caHost?.trim().replace(/\.$/, "") || "ca01.corp.example.com"}`;

  const { data: gateways } = useQuery({
    ...gatewaysQueryKeys.list(),
    enabled: isKerberos && Boolean(gatewayId)
  });
  const selectedGateway =
    isKerberos && gatewayId && !gatewayPoolId
      ? gateways?.find((gateway) => gateway.id === gatewayId)
      : undefined;
  const isGatewayTooOldForKerberos = Boolean(
    selectedGateway && selectedGateway.capabilities?.[GatewayCapability.AdcsKerberos] !== true
  );

  const handleMethodChange = (newMethod: AdcsConnectionMethod) => {
    const currentCredentials = form.getValues("credentials");

    if (newMethod === AdcsConnectionMethod.Kerberos) {
      setValue("method", AdcsConnectionMethod.Kerberos);
      setValue("credentials", {
        host: currentCredentials.host,
        username: currentCredentials.username,
        password: currentCredentials.password,
        realm: "",
        kdcAddress: "",
        spn: ""
      });
    } else {
      setValue("method", AdcsConnectionMethod.UsernamePassword);
      setValue("credentials", {
        host: currentCredentials.host,
        username: currentCredentials.username,
        password: currentCredentials.password
      });
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        <Controller
          name="method"
          control={control}
          render={({ field: { value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.ADCS].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => handleMethodChange(val as AdcsConnectionMethod)}
              >
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(AdcsConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method, AppConnection.ADCS).name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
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
              render={({ fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel>网关</FieldLabel>
                  {isAllowed ? (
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
                  ) : (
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
                      <TooltipContent>
                        访问受限。你没有权限将网关附加到资源。
                      </TooltipContent>
                    </Tooltip>
                  )}
                  <FieldError errors={[error]} />
                  {isGatewayTooOldForKerberos && (
                    <Alert variant="warning">
                      <TriangleAlertIcon />
                      <AlertDescription>
                        此网关版本过旧，不支持 Kerberos。请将其更新至最新版本。
                      </AlertDescription>
                    </Alert>
                  )}
                </Field>
              )}
            />
          )}
        </OrgPermissionCan>
        <Controller
          name="credentials.host"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="ca-host">CA 主机</FieldLabel>
              <Input
                id="ca-host"
                {...field}
                placeholder="ca01.corp.example.com"
                isError={Boolean(error?.message)}
              />
              <FieldDescription>
                {isKerberos
                  ? "CA 服务器的 FQDN，例如 ca01.corp.example.com。如果使用 IP 地址或别名，还需设置 SPN。"
                  : "网关用于访问 CA 服务器的地址：FQDN、主机名或 IP。"}
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <div className="grid grid-cols-2 gap-2">
          <Controller
            name="credentials.username"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="username">用户名</FieldLabel>
                <Input
                  id="username"
                  {...field}
                  placeholder={isKerberos ? "svc-pki" : "DOMAIN\\username 或 user@domain.com"}
                  isError={Boolean(error?.message)}
                />
                {isKerberos && (
                  <FieldDescription>
                    账户的 Windows 2000 以前版本登录名，例如 svc-pki。
                  </FieldDescription>
                )}
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            name="credentials.password"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="password">密码</FieldLabel>
                <SecretInput
                  aria-describedby={error ? "password-error" : undefined}
                  id="password"
                  isError={Boolean(error)}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                />
                <FieldError id="password-error" errors={[error]} />
              </Field>
            )}
          />
        </div>
        {isKerberos && (
          <>
            <Controller
              name="credentials.realm"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="realm">域</FieldLabel>
                  <Input
                    id="realm"
                    {...field}
                    value={field.value ?? ""}
                    placeholder="CORP.EXAMPLE.COM"
                    isError={Boolean(error?.message)}
                  />
                  <FieldDescription>
                    您的 Active Directory 域的 DNS 名称，例如 CORP.EXAMPLE.COM，而非 CORP 这样的短名称。
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.kdcAddress"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="kdc-address">
                    KDC 地址 <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <Input
                    id="kdc-address"
                    {...field}
                    value={field.value ?? ""}
                    placeholder="dc01.corp.example.com"
                    isError={Boolean(error?.message)}
                  />
                  <FieldDescription>
                    用于登录的域控制器。留空则通过 DNS 自动查找。
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.spn"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="spn">
                    SPN <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <Input
                    id="spn"
                    {...field}
                    value={field.value ?? ""}
                    placeholder={defaultSpn}
                    isError={Boolean(error?.message)}
                  />
                  <FieldDescription>留空以使用 {defaultSpn}.</FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </>
        )}
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to ADCS"}
        />
      </form>
    </FormProvider>
  );
};

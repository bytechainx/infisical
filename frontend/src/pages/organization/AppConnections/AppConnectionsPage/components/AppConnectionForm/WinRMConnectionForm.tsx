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
import { TWinRMConnection, WinRMConnectionMethod } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { winRMConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TWinRMConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

export const WinRMConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.WinRM,
      method: WinRMConnectionMethod.UsernamePassword,
      gatewayId: null,
      gatewayPoolId: null,
      credentials: {
        host: "",
        port: 5985,
        username: "",
        password: "",
        sslEnabled: false,
        sslRejectUnauthorized: true,
        sslCertificate: ""
      }
    }
  });

  const { handleSubmit, control, setValue, watch } = form;

  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const sslEnabled = watch("credentials.sslEnabled");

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
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.WinRM].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(WinRMConnectionMethod).map((method) => {
                    return (
                      <SelectItem value={method} key={method}>
                        {getAppConnectionMethodDetails(method).name}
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
                    Windows 主机通过您网络内部的网关经由 WinRM 进行访问。
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          )}
        </OrgPermissionCan>
        <div className="grid grid-cols-3 gap-2">
          <Controller
            name="credentials.host"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="col-span-2 mb-4">
                <FieldLabel htmlFor="host">主机</FieldLabel>
                <Input
                  id="host"
                  {...field}
                  placeholder="win01.corp.example.com"
                  isError={Boolean(error?.message)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            name="credentials.port"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="port">端口</FieldLabel>
                <Input
                  id="port"
                  type="number"
                  {...field}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  isError={Boolean(error?.message)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </div>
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
                  placeholder="DOMAIN\\username 或 user@domain.com"
                  isError={Boolean(error?.message)}
                />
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
        <Controller
          name="credentials.sslEnabled"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mt-2 mb-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="ssl-enabled">启用 SSL</Label>
                  <FieldDescription>
                    通过 HTTPS 连接。禁用时，将使用带 NTLM 消息加密的 HTTP，且无需服务器证书。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  aria-invalid={Boolean(error)}
                  id="ssl-enabled"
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
            <Field className={sslEnabled ? "mb-4" : "mb-4 opacity-50"}>
              <FieldLabel htmlFor="ssl-certificate">
                SSL 证书 <span className="text-muted">（可选）</span>
              </FieldLabel>
              <TextArea
                id="ssl-certificate"
                {...field}
                disabled={!sslEnabled}
                placeholder={"-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"}
                rows={5}
                isError={Boolean(error?.message)}
              />
              <FieldDescription>
                留空以使用系统信任库进行验证，或粘贴侦听器证书以验证自签名 WinRM HTTPS 侦听器。
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.sslRejectUnauthorized"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className={sslEnabled ? "mb-4" : "mb-4 opacity-50"}>
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="ssl-reject-unauthorized">拒绝未授权</Label>
                  <FieldDescription>
                    如果启用，Infisical 仅在监听器提供有效且受信任的证书时才进行连接。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  aria-invalid={Boolean(error)}
                  id="ssl-reject-unauthorized"
                  checked={sslEnabled ? value : false}
                  onCheckedChange={onChange}
                  disabled={!sslEnabled}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to Windows (WinRM)"}
        />
      </form>
    </FormProvider>
  );
};

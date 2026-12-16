import { useState } from "react";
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker";
import { OrgPermissionSubjects, useSubscription } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant } from "@app/hooks";
import {
  LdapConnectionMethod,
  LdapConnectionProvider,
  TLdapConnection
} from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { ldapConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";
import { CredentialRotationForm } from "./shared/CredentialRotationForm";

type Props = {
  appConnection?: TLdapConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

export const LdapConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const [selectedTab, setSelectedTab] = useState("configuration");

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection
      ? {
          ...appConnection,
          isAutoRotationEnabled: appConnection.isAutoRotationEnabled ?? false,
          rotation: appConnection.rotation ?? {
            rotationInterval: 30,
            rotateAtUtc: { hours: 0, minutes: 0 }
          }
        }
      : {
          app: AppConnection.LDAP,
          method: LdapConnectionMethod.SimpleBind,
          gatewayId: null,
          gatewayPoolId: null,
          isAutoRotationEnabled: false,
          rotation: {
            rotationInterval: 30,
            rotateAtUtc: { hours: 0, minutes: 0 }
          },
          credentials: {
            provider: LdapConnectionProvider.ActiveDirectory,
            url: "",
            dn: "",
            password: "",
            sslRejectUnauthorized: true,
            sslCertificate: undefined
          }
        }
  });

  const { handleSubmit, control, setValue, watch } = form;
  const scopeVariant = useScopeVariant();

  const selectedProvider = watch("credentials.provider");
  const sslEnabled = watch("credentials.url")?.startsWith("ldaps://") ?? false;
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const { subscription } = useSubscription();

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(e) => {
          setSelectedTab("configuration");
          handleSubmit(onSubmit)(e);
        }}
      >
        {!isUpdate && <GenericAppConnectionsFields />}
        {subscription.gateway && (
          <OrgPermissionCan
            I={OrgGatewayPermissionActions.AttachGateways}
            a={OrgPermissionSubjects.Gateway}
          >
            {(isAllowed) => (
              <Field className="mb-4">
                <FieldLabel>网关</FieldLabel>
                {isAllowed ? (
                  <GatewayPicker
                    isDisabled={!isAllowed}
                    value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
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
              </Field>
            )}
          </OrgPermissionCan>
        )}
        <div className="grid grid-cols-2 items-center gap-2">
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
                      {`用于连接 ${APP_CONNECTION_MAP[AppConnection.LDAP].name} 的方式。此字段在创建后无法更改。`}
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                  <SelectTrigger className="w-full" isError={Boolean(error)}>
                    <SelectValue placeholder="选择连接方式..." />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {Object.values(LdapConnectionMethod).map((method) => {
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
          <Controller
            name="credentials.provider"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel>LDAP 提供商</FieldLabel>
                <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                  <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                    <SelectValue placeholder="选择提供程序..." />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {Object.values(LdapConnectionProvider).map((provider) => {
                      return (
                        <SelectItem value={provider} className="capitalize" key={provider}>
                          {provider.replace("-", " ")}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </div>
        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="mb-4">
          <TabsList variant={scopeVariant}>
            <TabsTrigger value="configuration">配置</TabsTrigger>
            <TabsTrigger value="ssl">SSL ({sslEnabled ? "已启用" : "已禁用"})</TabsTrigger>
          </TabsList>
          <TabsContent value="configuration">
            <Controller
              name="credentials.url"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="credentials-url">LDAP URL</FieldLabel>
                  <Input
                    id="credentials-url"
                    {...field}
                    placeholder="ldap://domain-or-ip:389"
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <div className="grid grid-cols-2 gap-2">
              <Controller
                name="credentials.dn"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="mb-4">
                    <FieldLabel htmlFor="credentials-dn">绑定 DN/UPN</FieldLabel>
                    <Input
                      id="credentials-dn"
                      {...field}
                      placeholder="CN=John,OU=Users,DC=example,DC=com"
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
                    <FieldLabel htmlFor="app-connection-ldap-password">绑定密码</FieldLabel>
                    <SecretInput
                      aria-describedby={error ? "app-connection-ldap-password-error" : undefined}
                      id="app-connection-ldap-password"
                      isError={Boolean(error)}
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                    />
                    <FieldError id="app-connection-ldap-password-error" errors={[error]} />
                  </Field>
                )}
              />
            </div>
            <CredentialRotationForm />
          </TabsContent>
          <TabsContent value="ssl">
            <p className="mb-3 text-xs text-muted">需要 ldaps:// URL</p>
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
                    className="h-[3.6rem] resize-none!"
                    {...field}
                    disabled={!sslEnabled}
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.sslRejectUnauthorized"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className={sslEnabled ? undefined : "opacity-50"}>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="ssl-reject-unauthorized">拒绝未授权</Label>
                      <FieldDescription>
                        启用后，仅当服务器拥有有效且受信任的 SSL 证书时，Infisical 才会连接。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      aria-invalid={Boolean(error)}
                      id="ssl-reject-unauthorized"
                      variant={scopeVariant}
                      checked={sslEnabled ? value : false}
                      onCheckedChange={onChange}
                      disabled={!sslEnabled}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </TabsContent>
        </Tabs>
        <AppConnectionFormFooter
          submitLabel={
            isUpdate
              ? "Update Credentials"
              : `Connect to ${selectedProvider
                  .replace("-", " ")
                  .replace(/\b\w/g, (char) => char.toUpperCase())}`
          }
        />
      </form>
    </FormProvider>
  );
};

import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Field,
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
import { OrgPermissionSubjects, useSubscription } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { SshConnectionMethod, TSshConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { sshConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TSshConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

export const SshConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection
      ? {
          ...appConnection,
          credentials: {
            ...appConnection.credentials,
            ...(appConnection.method === SshConnectionMethod.Password
              ? { password: "" }
              : { privateKey: "", passphrase: "" })
          }
        }
      : {
          app: AppConnection.SSH,
          method: SshConnectionMethod.SshKey,
          gatewayId: null,
          gatewayPoolId: null,
          credentials: {
            host: "",
            port: 22,
            username: "",
            privateKey: ""
          }
        }
  });

  const { handleSubmit, control, watch, setValue } = form;

  const selectedMethod = watch("method");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const { subscription } = useSubscription();

  const handleMethodChange = (newMethod: SshConnectionMethod) => {
    const currentCredentials = form.getValues("credentials");

    if (newMethod === SshConnectionMethod.Password) {
      setValue("method", SshConnectionMethod.Password);
      setValue("credentials", {
        host: currentCredentials.host,
        port: currentCredentials.port,
        username: currentCredentials.username,
        password: ""
      });
    } else {
      setValue("method", SshConnectionMethod.SshKey);
      setValue("credentials", {
        host: currentCredentials.host,
        port: currentCredentials.port,
        username: currentCredentials.username,
        privateKey: "",
        passphrase: ""
      });
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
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
              </Field>
            )}
          </OrgPermissionCan>
        )}
        <Controller
          name="method"
          control={control}
          render={({ field: { value }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                认证方式
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    您希望用于连接的身份验证方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.SSH].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select
                disabled={isUpdate}
                value={value}
                onValueChange={(val) => handleMethodChange(val as SshConnectionMethod)}
              >
                <SelectTrigger className="w-full" isError={Boolean(error?.message)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(SshConnectionMethod).map((method) => (
                    <SelectItem value={method} key={method}>
                      {getAppConnectionMethodDetails(method).name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <div className="grid grid-cols-2 gap-2">
          <Controller
            name="credentials.host"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="ssh-host">主机</FieldLabel>
                <Input
                  id="ssh-host"
                  {...field}
                  placeholder="主机名或 IP 地址"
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
                <FieldLabel htmlFor="ssh-port">端口</FieldLabel>
                <Input
                  id="ssh-port"
                  {...field}
                  type="number"
                  placeholder="22"
                  isError={Boolean(error?.message)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </div>
        <Controller
          name="credentials.username"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="ssh-username">用户名</FieldLabel>
              <Input
                id="ssh-username"
                {...field}
                placeholder="SSH 用户名"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        {selectedMethod === SshConnectionMethod.Password ? (
          <Controller
            name="credentials.password"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <FieldLabel htmlFor="app-connection-ssh-password">密码</FieldLabel>
                <SecretInput
                  aria-describedby={error ? "app-connection-ssh-password-error" : undefined}
                  id="app-connection-ssh-password"
                  isError={Boolean(error)}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                />
                <FieldError id="app-connection-ssh-password-error" errors={[error]} />
              </Field>
            )}
          />
        ) : (
          <>
            <Controller
              name="credentials.privateKey"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="app-connection-ssh-private-key">私钥</FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "app-connection-ssh-private-key-error" : undefined}
                    id="app-connection-ssh-private-key"
                    isError={Boolean(error)}
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                    placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  />
                  <FieldError id="app-connection-ssh-private-key-error" errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.passphrase"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="app-connection-ssh-passphrase">
                    密码短语 <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <SecretInput
                    aria-describedby={error ? "app-connection-ssh-passphrase-error" : undefined}
                    id="app-connection-ssh-passphrase"
                    isError={Boolean(error)}
                    value={value ?? ""}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  <FieldError id="app-connection-ssh-passphrase-error" errors={[error]} />
                </Field>
              )}
            />
          </>
        )}
        <Controller
          name="configuration.blockedUsers"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                已阻止的用户 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    以逗号分隔的用户名列表，禁止将这些用户名用于密钥轮换等操作（例如 root,admin,ubuntu）。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder="root,admin,ubuntu"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <AppConnectionFormFooter submitLabel={isUpdate ? "Update Credentials" : "Connect to SSH"} />
      </form>
    </FormProvider>
  );
};

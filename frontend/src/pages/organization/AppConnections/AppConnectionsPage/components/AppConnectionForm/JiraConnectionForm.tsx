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
import { OrgPermissionSubjects } from "@app/context";
import { OrgGatewayPermissionActions } from "@app/context/OrgPermissionContext/types";
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant } from "@app/hooks";
import { JiraConnectionMethod, TJiraConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { jiraConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TJiraConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

const DEPLOYMENT_BY_METHOD: Record<
  JiraConnectionMethod,
  { name: string; instanceUrlPlaceholder: string }
> = {
  [JiraConnectionMethod.ApiToken]: {
    name: "Jira Cloud",
    instanceUrlPlaceholder: "https://your-domain.atlassian.net"
  },
  [JiraConnectionMethod.PersonalAccessToken]: {
    name: "Jira Data Center",
    instanceUrlPlaceholder: "https://jira.example.com"
  }
};

type FormData = z.infer<typeof formSchema>;

export const JiraConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const [selectedTab, setSelectedTab] = useState("configuration");

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.Jira,
      method: JiraConnectionMethod.ApiToken,
      gatewayId: null,
      gatewayPoolId: null
    }
  });

  const { handleSubmit, control, setValue, watch } = form;
  const scopeVariant = useScopeVariant();

  const method = watch("method");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");

  const instanceUrlField = (
    <Controller
      name="credentials.instanceUrl"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel htmlFor="instance-url">实例地址</FieldLabel>
          {method === JiraConnectionMethod.PersonalAccessToken && (
            <FieldDescription>
              如果 Jira 运行在上下文路径下，请包含该路径，例如 /jira。
            </FieldDescription>
          )}
          <Input
            id="instance-url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={DEPLOYMENT_BY_METHOD[method].instanceUrlPlaceholder}
            isError={Boolean(error?.message)}
          />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {!isUpdate && <GenericAppConnectionsFields />}
        <OrgPermissionCan
          I={OrgGatewayPermissionActions.AttachGateways}
          a={OrgPermissionSubjects.Gateway}
        >
          {(isAllowed) => {
            const picker = (
              <GatewayPicker
                isDisabled={!isAllowed}
                value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
                onChange={({ gatewayId: newGwId, gatewayPoolId: newPoolId }) => {
                  setValue("gatewayId", newGwId, { shouldDirty: true });
                  setValue("gatewayPoolId", newPoolId, { shouldDirty: true });
                }}
              />
            );

            return (
              <Field className="mb-4">
                <FieldLabel>网关</FieldLabel>
                <FieldDescription>
                  当您的 Jira 实例无法从互联网访问时，通过网关路由请求。
                </FieldDescription>
                {isAllowed ? (
                  picker
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="block w-full cursor-not-allowed">{picker}</span>
                    </TooltipTrigger>
                    <TooltipContent>
                      访问受限。你没有权限将网关附加到资源。
                    </TooltipContent>
                  </Tooltip>
                )}
              </Field>
            );
          }}
        </OrgPermissionCan>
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
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.Jira].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger id="method" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(JiraConnectionMethod).map((m) => (
                    <SelectItem value={m} key={m}>
                      {getAppConnectionMethodDetails(m).name} ({DEPLOYMENT_BY_METHOD[m].name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        {method === JiraConnectionMethod.ApiToken ? (
          <>
            {instanceUrlField}
            <Controller
              name="credentials.email"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="email">邮箱</FieldLabel>
                  <Input
                    id="email"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="user@example.com"
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.apiToken"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <FieldLabel htmlFor="api-token">API 令牌</FieldLabel>
                  <FieldDescription>
                    在您的 Atlassian 账户设置的 Security &amp;gt; API tokens 下创建一个。
                  </FieldDescription>
                  <SecretInput
                    aria-describedby={error ? "api-token-error" : undefined}
                    isError={Boolean(error)}
                    id="api-token"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                  />
                  <FieldError id="api-token-error" errors={[error]} />
                </Field>
              )}
            />
          </>
        ) : (
          <Tabs value={selectedTab} onValueChange={setSelectedTab} className="mb-4">
            <TabsList variant={scopeVariant}>
              <TabsTrigger value="configuration">配置</TabsTrigger>
              <TabsTrigger value="ssl">SSL</TabsTrigger>
            </TabsList>
            <TabsContent value="configuration">
              {instanceUrlField}
              <Controller
                name="credentials.personalAccessToken"
                control={control}
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <Field className="mb-4">
                    <FieldLabel htmlFor="personal-access-token">个人访问令牌</FieldLabel>
                    <FieldDescription>
                      在 Jira 的 Profile &amp;gt; Personal Access Tokens 下创建一个。
                    </FieldDescription>
                    <SecretInput
                      aria-describedby={error ? "personal-access-token-error" : undefined}
                      isError={Boolean(error)}
                      id="personal-access-token"
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                    />
                    <FieldError id="personal-access-token-error" errors={[error]} />
                  </Field>
                )}
              />
            </TabsContent>
            <TabsContent value="ssl">
              <Controller
                name="credentials.sslCertificate"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="mb-4">
                    <FieldLabel htmlFor="ssl-certificate">
                      SSL 证书 <span className="text-muted">（可选）</span>
                    </FieldLabel>
                    <TextArea
                      id="ssl-certificate"
                      {...field}
                      placeholder="-----BEGIN CERTIFICATE----- ... -----END CERTIFICATE-----"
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
                  <Field>
                    <Field orientation="horizontal">
                      <FieldContent>
                        <Label htmlFor="ssl-reject-unauthorized">拒绝未授权</Label>
                        <FieldDescription>
                          启用后，仅当 Jira 提供有效且受信任的 SSL 证书时，Infisical 才会建立连接。若使用自签名证书，请禁用此选项或在上方提供 CA 证书。
                        </FieldDescription>
                      </FieldContent>
                      <Toggle
                        aria-invalid={Boolean(error)}
                        id="ssl-reject-unauthorized"
                        variant={scopeVariant}
                        checked={value ?? true}
                        onCheckedChange={onChange}
                      />
                    </Field>
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
            </TabsContent>
          </Tabs>
        )}
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to Jira"}
        />
      </form>
    </FormProvider>
  );
};

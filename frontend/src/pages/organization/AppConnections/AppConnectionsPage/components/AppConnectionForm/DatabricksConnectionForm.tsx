import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
  Combobox,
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
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  DatabricksConnectionMethod,
  DatabricksConnectionScope,
  TDatabricksConnection
} from "@app/hooks/api/appConnections/types/databricks-connection";
import { databricksConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TDatabricksConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

const SCOPE_DESCRIPTIONS: Record<DatabricksConnectionScope, string> = {
  [DatabricksConnectionScope.Secrets]: "Syncs secrets to Databricks secret scopes.",
  [DatabricksConnectionScope.Authentication]:
    "Creates and deletes service principal secrets during rotation.",
  [DatabricksConnectionScope.Scim]: "Lists service principals when setting up a rotation."
};

export const DatabricksConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.Databricks,
      method: DatabricksConnectionMethod.ServicePrincipal,
      gatewayId: null,
      gatewayPoolId: null
    }
  });

  const { handleSubmit, control, setValue, watch } = form;

  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");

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
                value={{
                  gatewayId: gatewayId ?? null,
                  gatewayPoolId: gatewayPoolId ?? null
                }}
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
                  当您的 Databricks 工作空间无法从互联网访问时，通过网关路由请求。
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
                    你想要使用的连接方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.Databricks].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(DatabricksConnectionMethod).map((method) => {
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
          name="credentials.workspaceUrl"
          control={control}
          shouldUnregister
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="workspace-url">工作空间 URL</FieldLabel>
              <Input
                id="workspace-url"
                {...field}
                placeholder="https://xxx-xxxxxxxx-xxx.cloud.databricks.com"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.clientId"
          control={control}
          shouldUnregister
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="client-id">客户端 ID</FieldLabel>
              <Input
                id="client-id"
                {...field}
                placeholder="05810c8f-c44d-4bd0-a327-aab6dd77719b"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.clientSecret"
          control={control}
          shouldUnregister
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="client-secret">客户端密钥</FieldLabel>
              <SecretInput
                aria-describedby={error ? "client-secret-error" : undefined}
                id="client-secret"
                isError={Boolean(error)}
                value={value}
                onChange={(e) => onChange(e.target.value)}
              />
              <FieldError id="client-secret-error" errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.scopes"
          control={control}
          shouldUnregister
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="scopes">
                范围 <span className="text-muted">（可选）</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    分配给客户端密钥的 OAuth 作用域。密钥同步需要 'secrets'，密钥轮换需要 'authentication' 和 'scim'。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Combobox
                id="scopes"
                multiple
                value={value ?? []}
                onValueChange={onChange}
                options={Object.values(DatabricksConnectionScope)}
                getOptionValue={(scope) => scope}
                getOptionLabel={(scope) => scope}
                placeholder="all-apis"
                isError={Boolean(error)}
              />
              <FieldDescription>
                {value?.length
                  ? value.map((scope) => (
                      <span key={scope} className="block">
                        {scope}: {SCOPE_DESCRIPTIONS[scope]}
                      </span>
                    ))
                  : "Infisical 将请求 all-apis，这将允许访问该服务主体可访问的所有 API。"}
              </FieldDescription>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to Databricks"}
        />
      </form>
    </FormProvider>
  );
};

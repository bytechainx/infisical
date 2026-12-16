import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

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
import { APP_CONNECTION_MAP, getAppConnectionMethodDetails } from "@app/helpers/appConnections";
import { useScopeVariant } from "@app/hooks";
import { MongoDBConnectionMethod, TMongoDBConnection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { mongoDBConnectionFormSchema as formSchema } from "@app/lib/schemas/app-connections";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import { GenericAppConnectionsFields } from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TMongoDBConnection;
  onSubmit: (formData: FormData) => Promise<void>;
};

type FormData = z.infer<typeof formSchema>;

const CONFIGURATION_TAB = "configuration";
const TLS_TAB = "tls";

export const MongoDBConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection ?? {
      app: AppConnection.MongoDB,
      method: MongoDBConnectionMethod.UsernameAndPassword,
      credentials: {
        host: "",
        port: 27017,
        username: "",
        password: "",
        database: "",
        tlsEnabled: false,
        tlsRejectUnauthorized: true,
        tlsCertificate: undefined
      }
    }
  });

  const { handleSubmit, watch, control } = form;
  const scopeVariant = useScopeVariant();

  const tlsEnabled = watch("credentials.tlsEnabled");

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
                    你想要使用的连接方式{" "}
                    {APP_CONNECTION_MAP[AppConnection.MongoDB].name}。此字段创建后无法更改。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full" isError={Boolean(error?.message)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(MongoDBConnectionMethod).map((method) => (
                    <SelectItem value={method} key={method}>
                      {getAppConnectionMethodDetails(method).name}{" "}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />

        <Tabs
          value={selectedTabIndex === 0 ? CONFIGURATION_TAB : TLS_TAB}
          onValueChange={(val) => setSelectedTabIndex(val === CONFIGURATION_TAB ? 0 : 1)}
          className="mb-4"
        >
          <TabsList variant={scopeVariant}>
            <TabsTrigger value={CONFIGURATION_TAB}>配置</TabsTrigger>
            <TabsTrigger value={TLS_TAB}>TLS ({tlsEnabled ? "已启用" : "已禁用"})</TabsTrigger>
          </TabsList>
          <TabsContent value={CONFIGURATION_TAB}>
            <div className="flex items-start gap-2">
              <Controller
                name="credentials.host"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="flex-1">
                    <FieldLabel htmlFor="mongo-host">主机</FieldLabel>
                    <Input id="mongo-host" {...field} isError={Boolean(error?.message)} />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              <Controller
                name="credentials.database"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="flex-1">
                    <FieldLabel htmlFor="mongo-database">数据库</FieldLabel>
                    <Input id="mongo-database" {...field} isError={Boolean(error?.message)} />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              <Controller
                name="credentials.port"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="w-28">
                    <FieldLabel htmlFor="mongo-port">端口</FieldLabel>
                    <Input
                      id="mongo-port"
                      type="number"
                      {...field}
                      isError={Boolean(error?.message)}
                    />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
            </div>
            <div className="mt-4 flex items-start gap-2">
              <Controller
                name="credentials.username"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <Field className="flex-1">
                    <FieldLabel htmlFor="mongo-username">用户名</FieldLabel>
                    <Input id="mongo-username" {...field} isError={Boolean(error?.message)} />
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              <Controller
                name="credentials.password"
                control={control}
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <Field className="flex-1">
                    <FieldLabel htmlFor="app-connection-mongo-db-password">密码</FieldLabel>
                    <SecretInput
                      aria-describedby={
                        error ? "app-connection-mongo-db-password-error" : undefined
                      }
                      id="app-connection-mongo-db-password"
                      isError={Boolean(error)}
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                    />
                    <FieldError id="app-connection-mongo-db-password-error" errors={[error]} />
                  </Field>
                )}
              />
            </div>
          </TabsContent>
          <TabsContent value={TLS_TAB}>
            <Controller
              name="credentials.tlsEnabled"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className="mb-4">
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="tls-enabled">启用 TLS</Label>
                    </FieldContent>
                    <Toggle
                      aria-invalid={Boolean(error)}
                      id="tls-enabled"
                      variant={scopeVariant}
                      checked={value}
                      onCheckedChange={onChange}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.tlsCertificate"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className={tlsEnabled ? "mb-4" : "mb-4 opacity-50"}>
                  <FieldLabel htmlFor="tls-certificate">
                    TLS 证书 <span className="text-muted">（可选）</span>
                  </FieldLabel>
                  <TextArea
                    id="tls-certificate"
                    className="h-14 resize-none"
                    {...field}
                    disabled={!tlsEnabled}
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.tlsRejectUnauthorized"
              control={control}
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field className={tlsEnabled ? undefined : "opacity-50"}>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <Label htmlFor="tls-reject-unauthorized">拒绝未授权</Label>
                      <FieldDescription>
                        启用后，仅当服务器具有有效且受信任的 TLS 证书时，Infisical 才会建立连接。
                      </FieldDescription>
                    </FieldContent>
                    <Toggle
                      aria-invalid={Boolean(error)}
                      id="tls-reject-unauthorized"
                      variant={scopeVariant}
                      checked={tlsEnabled ? value : false}
                      onCheckedChange={onChange}
                      disabled={!tlsEnabled}
                    />
                  </Field>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </TabsContent>
        </Tabs>

        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to Database"}
        />
      </form>
    </FormProvider>
  );
};

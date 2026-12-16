import { Dispatch, SetStateAction } from "react";
import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
  SecretInput,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextArea,
  Toggle
} from "@app/components/v3";
import { useScopeVariant } from "@app/hooks";

type Props = {
  isPlatformManagedCredentials: boolean;
  supportsPlatformManagedCredentials?: boolean;
  selectedTabIndex: number;
  setSelectedTabIndex: Dispatch<SetStateAction<number>>;
};

const CONFIGURATION_TAB = "configuration";
const SSL_TAB = "ssl";

export const SqlConnectionFields = ({
  isPlatformManagedCredentials,
  supportsPlatformManagedCredentials = true,
  setSelectedTabIndex,
  selectedTabIndex
}: Props) => {
  const { control, watch } = useFormContext();
  const scopeVariant = useScopeVariant();

  const sslEnabled = watch("credentials.sslEnabled");
  return (
    <>
      <Tabs
        value={selectedTabIndex === 0 ? CONFIGURATION_TAB : SSL_TAB}
        onValueChange={(value) => setSelectedTabIndex(value === CONFIGURATION_TAB ? 0 : 1)}
        className="mb-4"
      >
        <TabsList variant={scopeVariant}>
          <TabsTrigger value={CONFIGURATION_TAB}>配置</TabsTrigger>
          <TabsTrigger value={SSL_TAB}>SSL ({sslEnabled ? "已启用" : "已禁用"})</TabsTrigger>
        </TabsList>
        <TabsContent value={CONFIGURATION_TAB}>
          <div className="flex items-start gap-2">
            <Controller
              name="credentials.host"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="flex-1">
                  <FieldLabel htmlFor="sql-host">主机</FieldLabel>
                  <Input
                    id="sql-host"
                    {...field}
                    disabled={isPlatformManagedCredentials}
                    isError={Boolean(error?.message)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
            <Controller
              name="credentials.database"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <Field className="flex-1">
                  <FieldLabel htmlFor="sql-database">数据库名称</FieldLabel>
                  <Input
                    id="sql-database"
                    {...field}
                    disabled={isPlatformManagedCredentials}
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
                <Field className="w-28">
                  <FieldLabel htmlFor="sql-port">端口</FieldLabel>
                  <Input
                    id="sql-port"
                    type="number"
                    {...field}
                    disabled={isPlatformManagedCredentials}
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
                  <FieldLabel htmlFor="sql-username">用户名</FieldLabel>
                  <Input
                    id="sql-username"
                    {...field}
                    disabled={isPlatformManagedCredentials}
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
                <Field className="flex-1">
                  <FieldLabel htmlFor="app-connection-sql-connection-fields-password">
                    密码
                  </FieldLabel>
                  <SecretInput
                    aria-describedby={
                      error ? "app-connection-sql-connection-fields-password-error" : undefined
                    }
                    id="app-connection-sql-connection-fields-password"
                    isError={Boolean(error)}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    isDisabled={isPlatformManagedCredentials}
                  />
                  <FieldError
                    id="app-connection-sql-connection-fields-password-error"
                    errors={[error]}
                  />
                </Field>
              )}
            />
          </div>
        </TabsContent>
        <TabsContent value={SSL_TAB}>
          <Controller
            name="credentials.sslEnabled"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field className="mb-4">
                <Field orientation="horizontal">
                  <FieldContent>
                    <Label htmlFor="ssl-enabled">启用 SSL</Label>
                  </FieldContent>
                  <Toggle
                    aria-invalid={Boolean(error)}
                    id="ssl-enabled"
                    variant={scopeVariant}
                    checked={value}
                    onCheckedChange={onChange}
                    disabled={isPlatformManagedCredentials}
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
                  className="h-14 resize-none"
                  {...field}
                  disabled={isPlatformManagedCredentials || !sslEnabled}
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
                    disabled={isPlatformManagedCredentials || !sslEnabled}
                  />
                </Field>
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </TabsContent>
      </Tabs>
      {supportsPlatformManagedCredentials && !isPlatformManagedCredentials && (
        <Controller
          name="isPlatformManagedCredentials"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <Field orientation="horizontal">
                <FieldContent>
                  <Label htmlFor="platform-managed">平台托管凭据</Label>
                  <FieldDescription>
                    启用后，Infisical 将在创建时更新密码，从而管理此应用连接的凭据。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  aria-invalid={Boolean(error)}
                  id="platform-managed"
                  variant={scopeVariant}
                  checked={value}
                  onCheckedChange={onChange}
                  disabled={isPlatformManagedCredentials}
                />
              </Field>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    </>
  );
};

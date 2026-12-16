import { useId } from "react";
import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Input,
  TextArea,
  Toggle
} from "@app/components/v3";
import { AgentVaultServiceType } from "@app/hooks/api/agentVault";

import { DescriptionField } from "./DescriptionField";
import { hasDatabase, MAX_NATIVE_SERVICE_NAME_LENGTH, TServiceForm } from "./serviceSchema";

const NAME_PLACEHOLDERS: Partial<Record<AgentVaultServiceType, string>> = {
  [AgentVaultServiceType.Postgres]: "orders-db",
  [AgentVaultServiceType.Mysql]: "orders-db",
  [AgentVaultServiceType.Ssh]: "build-server"
};

const DESCRIPTION_PLACEHOLDERS: Record<string, string> = {
  [AgentVaultServiceType.Postgres]: "Read orders and refunds for support questions",
  [AgentVaultServiceType.Mysql]: "Read orders and refunds for support questions",
  [AgentVaultServiceType.Ssh]: "Run builds and read their logs"
};

export const NativeDetailsFields = () => {
  const { control, watch } = useFormContext<TServiceForm>();
  const baseId = useId();
  const serviceType = watch("serviceType");
  const tlsEnabled = watch("tlsEnabled");
  const tlsVerify = watch("tlsVerify");
  const showsDatabase = hasDatabase(serviceType);

  return (
    <div className="flex flex-col gap-5">
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Field>
            <FieldLabel htmlFor={`${baseId}-name`}>名称</FieldLabel>
            <FieldContent>
              <Input
                {...field}
                id={`${baseId}-name`}
                placeholder={NAME_PLACEHOLDERS[serviceType]}
                maxLength={MAX_NATIVE_SERVICE_NAME_LENGTH}
                isError={Boolean(fieldState.error)}
              />
              <FieldDescription>Agent 通过此名称进行连接。</FieldDescription>
              <FieldError>{fieldState.error?.message}</FieldError>
            </FieldContent>
          </Field>
        )}
      />

      <DescriptionField placeholder={DESCRIPTION_PLACEHOLDERS[serviceType]} />

      <div className="flex items-start gap-3">
        <Controller
          control={control}
          name="host"
          render={({ field, fieldState }) => (
            <Field className="flex-1">
              <FieldLabel htmlFor={`${baseId}-host`}>主机</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  id={`${baseId}-host`}
                  placeholder={
                    serviceType === AgentVaultServiceType.Ssh
                      ? "server.internal.example.com"
                      : "db.internal.example.com"
                  }
                  autoComplete="off"
                  spellCheck={false}
                  isError={Boolean(fieldState.error)}
                />
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
        <Controller
          control={control}
          name="port"
          render={({ field, fieldState }) => (
            <Field className="w-32">
              <FieldLabel htmlFor={`${baseId}-port`}>端口</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  id={`${baseId}-port`}
                  inputMode="numeric"
                  autoComplete="off"
                  isError={Boolean(fieldState.error)}
                />
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
      </div>

      {showsDatabase && (
        <Controller
          control={control}
          name="database"
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel htmlFor={`${baseId}-database`}>数据库</FieldLabel>
              <FieldContent>
                <Input
                  {...field}
                  id={`${baseId}-database`}
                  placeholder="订单"
                  autoComplete="off"
                  spellCheck={false}
                  isError={Boolean(fieldState.error)}
                />
                <FieldDescription>
                  {serviceType === AgentVaultServiceType.Mysql
                    ? "Agent 启动时所在的数据库。"
                    : "Agent 通过此服务唯一可连接的数据库。"}
                </FieldDescription>
                <FieldError>{fieldState.error?.message}</FieldError>
              </FieldContent>
            </Field>
          )}
        />
      )}

      {showsDatabase && (
        <div className="flex flex-col gap-4">
          <Controller
            control={control}
            name="tlsEnabled"
            render={({ field }) => (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>使用 TLS</FieldTitle>
                  <FieldDescription>
                    加密从代理到数据库的连接。
                  </FieldDescription>
                </FieldContent>
                <Toggle
                  id={`${baseId}-tls-enabled`}
                  aria-label="使用 TLS"
                  variant="av"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </Field>
            )}
          />
          {tlsEnabled && (
            <Controller
              control={control}
              name="tlsVerify"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>验证证书</FieldTitle>
                    <FieldDescription>
                      检查数据库证书是否受信任且与主机匹配。
                    </FieldDescription>
                  </FieldContent>
                  <Toggle
                    id={`${baseId}-tls-verify`}
                    aria-label="验证证书"
                    variant="av"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </Field>
              )}
            />
          )}
          {/* The proxy only reads the CA certificate while it verifies the server, so it is offered only then. */}
          {tlsEnabled && tlsVerify && (
            <Controller
              control={control}
              name="tlsCa"
              render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel htmlFor={`${baseId}-tls-ca`}>CA 证书（可选）</FieldLabel>
                  <FieldContent>
                    <TextArea
                      {...field}
                      id={`${baseId}-tls-ca`}
                      rows={3}
                      className="font-mono"
                      placeholder="-----BEGIN CERTIFICATE-----"
                      spellCheck={false}
                      isError={Boolean(fieldState.error)}
                    />
                    <FieldDescription>
                      仅当您的数据库证书不受公共信任时（例如 AWS RDS 或 Cloud SQL）才需要此项。
                    </FieldDescription>
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </FieldContent>
                </Field>
              )}
            />
          )}
        </div>
      )}
    </div>
  );
};

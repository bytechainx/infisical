import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { z } from "zod";

import { OrgPermissionCan } from "@app/components/permissions";
import {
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
import { isIPv4, isIPv6 } from "@app/helpers/ip";
import { TRfc2136Connection } from "@app/hooks/api/appConnections";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  Rfc2136ConnectionMethod,
  TsigAlgorithm
} from "@app/hooks/api/appConnections/types/rfc2136-connection";

import { AppConnectionFormFooter } from "./AppConnectionFormFooter";
import {
  genericAppConnectionFieldsSchema,
  GenericAppConnectionsFields
} from "./GenericAppConnectionFields";

type Props = {
  appConnection?: TRfc2136Connection;
  onSubmit: (formData: FormData) => Promise<void>;
};

const TSIG_ALGORITHM_LABELS: Record<TsigAlgorithm, string> = {
  [TsigAlgorithm.HmacSha256]: "HMAC-SHA256 (recommended)",
  [TsigAlgorithm.HmacSha384]: "HMAC-SHA384",
  [TsigAlgorithm.HmacSha512]: "HMAC-SHA512",
  [TsigAlgorithm.HmacSha224]: "HMAC-SHA224",
  [TsigAlgorithm.HmacSha1]: "HMAC-SHA1"
};

const BASE64_REGEX =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
const HOSTNAME_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const KEY_NAME_REGEX = /^(?:[A-Za-z0-9_-]{1,63}\.)*[A-Za-z0-9_-]{1,63}\.?$/;

const rootSchema = genericAppConnectionFieldsSchema.extend({
  app: z.literal(AppConnection.Rfc2136)
});

const formSchema = z.discriminatedUnion("method", [
  rootSchema.extend({
    method: z.literal(Rfc2136ConnectionMethod.TsigKey),
    credentials: z.object({
      host: z
        .string()
        .trim()
        .min(1, "主机为必填项")
        .max(253, "主机不能超过 253 个字符")
        .refine(
          (value) =>
            HOSTNAME_REGEX.test(value) || isIPv4(value) || (isIPv6(value) && !value.includes("%")),
          { message: "输入主机名或 IP 地址，不含协议头和端口" }
        ),
      port: z.coerce
        .number()
        .int()
        .min(1, "端口必须在 1 到 65535 之间")
        .max(65535, "端口必须在 1 到 65535 之间"),
      tsigKeyName: z
        .string()
        .trim()
        .min(1, "必须填写密钥名称")
        .max(253, "密钥名称不能超过 253 个字符")
        .refine((value) => KEY_NAME_REGEX.test(value), {
          message: "密钥名称必须是有效的 DNS 名称（例如 infisical-acme）"
        }),
      tsigAlgorithm: z.nativeEnum(TsigAlgorithm),
      tsigSecret: z
        .string()
        .trim()
        .min(1, "需要密钥")
        .max(1024, "密钥长度不能超过 1024 个字符")
        .refine((value) => BASE64_REGEX.test(value), {
          message: "密钥必须为 base64 编码。仅复制密钥文件中引号之间的值。"
        })
    })
  })
]);

type FormData = z.infer<typeof formSchema>;

export const Rfc2136ConnectionForm = ({ appConnection, onSubmit }: Props) => {
  const isUpdate = Boolean(appConnection);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: appConnection
      ? { ...appConnection, credentials: { ...appConnection.credentials, tsigSecret: "" } }
      : {
          app: AppConnection.Rfc2136,
          method: Rfc2136ConnectionMethod.TsigKey,
          gatewayId: null,
          gatewayPoolId: null,
          credentials: {
            host: "",
            port: 53,
            tsigKeyName: "",
            tsigAlgorithm: TsigAlgorithm.HmacSha256,
            tsigSecret: ""
          }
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
                  当您的 DNS 服务器无法从互联网访问时，通过网关路由更新。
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
                    {`用于连接 ${APP_CONNECTION_MAP[AppConnection.Rfc2136].name} 的方式。此字段在创建后无法更改。`}
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Select disabled={isUpdate} value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger id="method" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择连接方式..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(Rfc2136ConnectionMethod).map((m) => (
                    <SelectItem value={m} key={m}>
                      {getAppConnectionMethodDetails(m).name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <div className="flex items-start gap-2">
          <Controller
            name="credentials.host"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Field className="mb-4 flex-1">
                <FieldLabel htmlFor="rfc2136-host">主机</FieldLabel>
                <FieldDescription>您所在区域的主 DNS 服务器。</FieldDescription>
                <Input
                  id="rfc2136-host"
                  {...field}
                  placeholder="ns1.example.com"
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
              <Field className="mb-4 w-28">
                <FieldLabel htmlFor="rfc2136-port">端口</FieldLabel>
                <FieldDescription>TCP</FieldDescription>
                <Input
                  id="rfc2136-port"
                  {...field}
                  type="number"
                  placeholder="53"
                  isError={Boolean(error?.message)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </div>
        <Controller
          name="credentials.tsigKeyName"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="rfc2136-key-name">密钥名称</FieldLabel>
              <FieldDescription>DNS 服务器上 TSIG 密钥的名称。</FieldDescription>
              <Input
                id="rfc2136-key-name"
                {...field}
                placeholder="infisical-acme"
                isError={Boolean(error?.message)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.tsigAlgorithm"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="rfc2136-algorithm">算法</FieldLabel>
              <Select value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger id="rfc2136-algorithm" className="w-full" isError={Boolean(error)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(TsigAlgorithm).map((algorithm) => (
                    <SelectItem value={algorithm} key={algorithm}>
                      {TSIG_ALGORITHM_LABELS[algorithm]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </Field>
          )}
        />
        <Controller
          name="credentials.tsigSecret"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel htmlFor="rfc2136-secret">密钥</FieldLabel>
              <FieldDescription>密钥文件中的 base64 密钥。</FieldDescription>
              <SecretInput
                aria-describedby={error ? "rfc2136-secret-error" : undefined}
                isError={Boolean(error)}
                id="rfc2136-secret"
                value={value}
                onChange={(e) => onChange(e.target.value)}
              />
              <FieldError id="rfc2136-secret-error" errors={[error]} />
            </Field>
          )}
        />
        <AppConnectionFormFooter
          submitLabel={isUpdate ? "Update Credentials" : "Connect to DNS Server"}
        />
      </form>
    </FormProvider>
  );
};

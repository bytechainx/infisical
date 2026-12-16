import { Control, Controller, UseFormSetValue } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Combobox,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { APP_CONNECTION_MAP } from "@app/helpers/appConnections";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";
import { AcmeDnsProvider } from "@app/hooks/api/ca";
import {
  ACME_DNS_PROVIDER_APP_CONNECTION_MAP,
  ACME_DNS_PROVIDER_NAME_MAP
} from "@app/hooks/api/ca/constants";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { REQUIRED_EAB_DIRECTORIES } from "./constants";
import { GcpCloudDnsZoneFields } from "./GcpCloudDnsZoneFields";
import { FormData } from "./schema";

export type TAcmeDnsZone = { id: string; name: string };

type Props = {
  control: Control<FormData>;
  isExistingCa: boolean;
  dnsProvider?: AcmeDnsProvider;
  directoryUrl?: string;
  dnsAppConnection: { id: string; name: string };
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
  zones: TAcmeDnsZone[];
  isZonesPending: boolean;
  setValue: UseFormSetValue<FormData>;
  onDnsSelectionChange: () => void;
};

export const AcmeFields = ({
  control,
  isExistingCa,
  dnsProvider,
  directoryUrl,
  dnsAppConnection,
  availableConnections,
  isPending,
  zones,
  isZonesPending,
  setValue,
  onDnsSelectionChange
}: Props) => (
  <>
    <Controller
      control={control}
      name="configuration.dnsProviderConfig.provider"
      defaultValue={AcmeDnsProvider.ROUTE53}
      render={({ field: { onChange, value }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>DNS 提供商</FieldLabel>
          <Select
            value={value}
            onValueChange={(val) => {
              onChange(val);
              setValue("configuration.dnsAppConnection", { id: "", name: "" });
              onDnsSelectionChange();
            }}
            disabled={isExistingCa}
          >
            <SelectTrigger className="w-full" isError={Boolean(error)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {Object.values(AcmeDnsProvider).map((provider) => (
                <SelectItem value={String(provider)} key={provider}>
                  {ACME_DNS_PROVIDER_NAME_MAP[provider]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <AppConnectionSelectField
      control={control}
      name="configuration.dnsAppConnection"
      label="DNS 应用连接"
      onAfterChange={onDnsSelectionChange}
      options={availableConnections}
      createApp={dnsProvider ? ACME_DNS_PROVIDER_APP_CONNECTION_MAP[dnsProvider] : undefined}
      isLoading={isPending}
      tooltip={
        dnsProvider
          ? `${ACME_DNS_PROVIDER_NAME_MAP[dnsProvider]} 使用 ${APP_CONNECTION_MAP[ACME_DNS_PROVIDER_APP_CONNECTION_MAP[dnsProvider]].name} 应用连接。您可以在“组织设置”页面中创建一个。`
          : "请先选择一个 DNS 提供方"
      }
    />
    {dnsProvider === AcmeDnsProvider.ROUTE53 && (
      <Controller
        control={control}
        defaultValue=""
        name="configuration.dnsProviderConfig.hostedZoneId"
        render={({ field, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              托管区域 ID <span className="text-danger">*</span>
            </FieldLabel>
            <Input {...field} placeholder="Z040441124N1GOOMCQYX1" isError={Boolean(error)} />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    )}
    {dnsProvider === AcmeDnsProvider.Rfc2136 && (
      <Controller
        control={control}
        defaultValue=""
        name="configuration.dnsProviderConfig.hostedZoneId"
        render={({ field, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>
              区域 <span className="text-muted">（可选）</span>
            </FieldLabel>
            <FieldDescription>留空将从 DNS 服务器自动检测区域。</FieldDescription>
            <Input {...field} placeholder="example.com" isError={Boolean(error)} />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    )}
    {dnsProvider &&
      dnsProvider !== AcmeDnsProvider.ROUTE53 &&
      dnsProvider !== AcmeDnsProvider.GcpCloudDns &&
      dnsProvider !== AcmeDnsProvider.Rfc2136 && (
        <Controller
          name="configuration.dnsProviderConfig.hostedZoneId"
          control={control}
          render={({ field: { value, onChange, ref }, fieldState: { error } }) => (
            <Field className="mb-4">
              <FieldLabel>
                区域 <span className="text-danger">*</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-md">
                    Infisical 用于创建质询 TXT 记录的 DNS 区域。该区域必须包含您申请证书的域名。
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <Combobox
                isClearable={false}
                includeMissingSelectedOptions={false}
                ref={ref}
                isLoading={isZonesPending && !!dnsAppConnection.id}
                isDisabled={!dnsAppConnection.id}
                value={
                  zones.find((zone) => zone.id === value) ||
                  (value ? { id: value, name: value } : null)
                }
                onValueChange={(option) => {
                  onChange(option.id);
                }}
                options={zones}
                placeholder="选择区域..."
                getOptionLabel={(option) => option.name.replace(/\.$/, "")}
                getOptionValue={(option) => option.id}
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </Field>
          )}
        />
      )}
    {dnsProvider === AcmeDnsProvider.GcpCloudDns && (
      <GcpCloudDnsZoneFields
        key={dnsAppConnection.id}
        control={control}
        connectionId={dnsAppConnection.id}
      />
    )}
    <Controller
      control={control}
      defaultValue=""
      name="configuration.directoryUrl"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            目录 URL <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                颁发您证书的 CA 的 ACME 目录，例如 Let's Encrypt 或 ZeroSSL。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input
            {...field}
            placeholder="https://acme-v02.api.letsencrypt.org/directory"
            isError={Boolean(error)}
          />
          {field.value?.startsWith("http://") && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-warning">
              <Info className="size-3.5" />
              此目录通过明文 HTTP 提供服务。账户凭据和 EAB 密钥将以未加密方式发送。除非这是本地测试目录，否则请使用 HTTPS。
            </p>
          )}
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.accountEmail"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            账户邮箱 <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                在 CA 中为此 ACME 账户注册的电子邮件地址。Let's Encrypt 等 CA 将使用该地址发送过期和账户通知。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input {...field} placeholder="user@infisical.com" isError={Boolean(error)} />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.eabKid"
      render={({ field, fieldState: { error } }) => {
        const eabRequired = REQUIRED_EAB_DIRECTORIES.includes(directoryUrl || "");
        return (
          <Field className="mb-4">
            <FieldLabel>
              EAB 密钥标识符 (KID){" "}
              {eabRequired ? (
                <span className="text-danger">*</span>
              ) : (
                <span className="text-muted">（可选）</span>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  您的 CA 为外部账户绑定颁发的密钥标识符。它将此 ACME 账户与您在 CA 的现有账户关联。DigiCert、ZeroSSL 和 Google Trust Services 等 CA 需要此项。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Input
              {...field}
              placeholder="abc123def456ghi789jkl012mno345pqr678stu901vwx234yz"
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        );
      }}
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.eabHmacKey"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            EAB HMAC 密钥 <span className="text-muted">（可选）</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                随 EAB 密钥标识符一起颁发的 base64 编码 HMAC 密钥。两者需同时提供或同时留空。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input
            type="password"
            autoComplete="new-password"
            {...field}
            isError={Boolean(error)}
            placeholder={
              isExistingCa
                ? undefined
                : "dGhpc2lzYW5leGFtcGxlaG1hY2tleWZvcmRpZ2ljZXJ0YWNtZXRlc3RpbmcxMjM0NTY3ODkw"
            }
          />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.dnsResolver"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            DNS 解析器 IP <span className="text-muted">（可选）</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-md">
                用于在 ACME 验证期间检查 DNS 解析传播的自定义 DNS 解析器 IP 地址。必须为有效的 IP（例如 8.8.8.8）。留空则使用系统默认值。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input {...field} placeholder="8.8.8.8" isError={Boolean(error)} />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  </>
);

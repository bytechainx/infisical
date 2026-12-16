import { Control, Controller, UseFormSetValue } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Combobox,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";
import { TDigiCertOrganization, TDigiCertProduct } from "@app/hooks/api/appConnections/digicert";
import { DigiCertCaPurpose } from "@app/hooks/api/ca/types";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { DigiCertProductType } from "./constants";
import { FormData } from "./schema";

const PURPOSE_OPTIONS = [
  { value: DigiCertCaPurpose.Ssl, label: "SSL / TLS" },
  { value: DigiCertCaPurpose.CodeSigning, label: "代码签名" }
];

type Props = {
  control: Control<FormData>;
  setValue: UseFormSetValue<FormData>;
  configuration: FormData["configuration"] | undefined;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
  digicertConnectionId: string;
  digicertOrganizations: TDigiCertOrganization[];
  isDigiCertOrgsPending: boolean;
  digicertProducts: TDigiCertProduct[];
  isDigiCertProductsPending: boolean;
  csRequiresContact: boolean;
};

export const DigiCertFields = ({
  control,
  setValue,
  configuration,
  availableConnections,
  isPending,
  digicertConnectionId,
  digicertOrganizations,
  isDigiCertOrgsPending,
  digicertProducts,
  isDigiCertProductsPending,
  csRequiresContact
}: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.digicertConnection"
      label="DigiCert 连接"
      required
      options={availableConnections}
      isLoading={isPending}
      tooltip="DigiCert 应用连接提供用于下订单的 CertCentral API 密钥。"
    />
    <Controller
      control={control}
      name="configuration.organizationId"
      render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            组织 <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                已通过验证并将显示在所颁发证书上的 CertCentral 组织。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Combobox
            isClearable={false}
            isLoading={isDigiCertOrgsPending && !!digicertConnectionId}
            isDisabled={!digicertConnectionId}
            value={digicertOrganizations.find((org) => org.id === value) ?? null}
            onValueChange={(option) => {
              onChange(option.id);
            }}
            onBlur={onBlur}
            ref={ref}
            options={digicertOrganizations}
            placeholder="选择组织..."
            getOptionLabel={(option) => option.displayName || option.name}
            getOptionValue={(option) => String(option.id)}
            isError={Boolean(error)}
          />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      name="configuration.purpose"
      render={({ field: { value, onChange, ref }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            用途 <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                此 CA 签发的证书类型。选择代码签名会将产品列表筛选为 DigiCert 的代码签名产品。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Combobox
            isClearable={false}
            value={
              PURPOSE_OPTIONS.find((o) => o.value === (value ?? DigiCertCaPurpose.Ssl)) ??
              PURPOSE_OPTIONS[0]
            }
            onValueChange={(option) => {
              const next = option.value;
              if (next) {
                onChange(next);
                setValue("configuration.productNameId", "");
                if (
                  next === DigiCertCaPurpose.CodeSigning &&
                  configuration &&
                  "dnsZones" in configuration
                ) {
                  setValue(
                    "configuration.dnsZones",
                    configuration.dnsZones?.filter(
                      (zone) => zone.appConnection.id && zone.hostedZoneId.trim()
                    )
                  );
                }
              }
            }}
            ref={ref}
            options={PURPOSE_OPTIONS}
            getOptionLabel={(option) => option.label}
            getOptionValue={(option) => option.value}
            isError={Boolean(error)}
          />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      name="configuration.productNameId"
      render={({ field: { value, onChange, ref }, fieldState: { error } }) => {
        const purpose =
          configuration && "purpose" in configuration
            ? (configuration.purpose ?? DigiCertCaPurpose.Ssl)
            : DigiCertCaPurpose.Ssl;
        const filteredProducts = digicertProducts.filter((p) => {
          if (purpose === DigiCertCaPurpose.CodeSigning)
            return p.type === DigiCertProductType.CodeSigning;
          return p.type === DigiCertProductType.Ssl || !p.type;
        });
        return (
          <Field className="mb-4">
            <FieldLabel>
              产品 <span className="text-danger">*</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  可用产品是从 CertCentral 获取的账户专属权益。每个 Infisical CA 仅能在一个产品下签发证书。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Combobox
              isClearable={false}
              isLoading={isDigiCertProductsPending && !!digicertConnectionId}
              isDisabled={!digicertConnectionId}
              value={filteredProducts.find((product) => product.nameId === value) ?? null}
              onValueChange={(option) => {
                onChange(option.nameId);
              }}
              ref={ref}
              options={filteredProducts}
              placeholder="选择产品..."
              getOptionLabel={(option) => `${option.name} (${option.nameId})`}
              getOptionValue={(option) => option.nameId}
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        );
      }}
    />
    {csRequiresContact && (
      <div className="mt-3 mb-2 rounded-md border border-border bg-surface-raised p-4">
        <div className="mb-1 text-sm font-medium text-foreground">已验证联系人</div>
        <div className="mb-4 text-xs text-muted">
          此组织尚未完成 DigiCert 代码签名验证，因此需要提供已验证的联系人。DigiCert 将向该联系人发送一封包含审批链接的邮件，其必须点击该链接以启动组织验证。
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <Controller
            control={control}
            name="configuration.verifiedContact.firstName"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>
                  名 <span className="text-danger">*</span>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="John"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="configuration.verifiedContact.lastName"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>
                  姓 <span className="text-danger">*</span>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="Doe"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="configuration.verifiedContact.email"
            render={({ field, fieldState: { error } }) => (
              <Field className="col-span-2">
                <FieldLabel>
                  邮箱 <span className="text-danger">*</span>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="john.doe@example.com"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="configuration.verifiedContact.jobTitle"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>
                  职位 <span className="text-danger">*</span>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="安全工程师"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="configuration.verifiedContact.telephone"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>
                  电话 <span className="text-danger">*</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-sm">
                      请包含国家/地区代码，例如 +15551234567。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder="+15551234567"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </div>
      </div>
    )}
  </>
);

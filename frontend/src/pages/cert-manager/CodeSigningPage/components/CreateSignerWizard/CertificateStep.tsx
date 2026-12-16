import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useParams } from "@tanstack/react-router";

import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { getCaIssuanceCapabilities } from "@app/hooks/api/ca";
import { CaType } from "@app/hooks/api/ca/enums";

import { AdcsTemplateField } from "../../../components/AdcsTemplateField";
import { DigiCertExistingOrderField } from "../../../components/DigiCertExistingOrderField";
import { CertificateForm } from "./schemas";
import { CaOption } from "./types";

type CertificateStepProps = {
  form: ReturnType<typeof useForm<CertificateForm>>;
  caOptions: CaOption[];
  isCasLoading: boolean;
};

export const CertificateStep = ({ form, caOptions, isCasLoading }: CertificateStepProps) => {
  const { orgId } = useParams({ strict: false }) as { orgId?: string };

  const selectedCaId = form.watch("caId");
  const selectedCa = caOptions.find((o) => o.id === selectedCaId) ?? null;
  const caps = getCaIssuanceCapabilities(selectedCa?.caType);

  const digicertCfg = selectedCa?.digicert;
  const canReuseOrder = caps.supportsExistingOrderReuse && Boolean(digicertCfg);
  const externalOrderId = form.watch("externalOrderId");
  const hasExternalOrder = Boolean(externalOrderId);

  const isAdcs = selectedCa?.caType === CaType.ADCS;
  const adcsConnectionId = selectedCa?.adcs?.appConnectionId;

  useEffect(() => {
    if (!canReuseOrder && externalOrderId) {
      form.setValue("externalOrderId", null);
    }
  }, [canReuseOrder, externalOrderId, form]);

  return (
    <FieldGroup>
      <Controller
        name="caId"
        control={form.control}
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              证书颁发机构 <span className="text-danger">*</span>
            </FieldLabel>
            <FieldContent>
              <Combobox<CaOption>
                isClearable={false}
                isLoading={isCasLoading}
                options={caOptions}
                value={caOptions.find((o) => o.id === field.value) ?? null}
                onValueChange={(opt) => field.onChange(opt.id)}
                getOptionLabel={(opt) => opt.name}
                getOptionValue={(opt) => opt.id}
                getOptionGroup={(opt) =>
                  opt.groupType === "internal" ? "Internal CAs" : "External CAs"
                }
                placeholder="选择证书颁发机构..."
                searchPlaceholder="搜索证书颁发机构..."
                searchAriaLabel="Search Certificate Authorities"
                emptyMessage="无可用的活跃 CA。"
                isError={Boolean(error)}
              />
              <FieldDescription>
                颁发该证书的 CA。
                {!isCasLoading && caOptions.length === 0 && orgId && (
                  <>
                    {" "}
                    <Link
                      to={ROUTE_PATHS.CertManager.CertificateAuthoritiesPage.path}
                      params={{ orgId }}
                      className="text-project underline hover:text-project/80"
                    >
                      请先创建一个。
                    </Link>
                  </>
                )}
              </FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      {isAdcs && (
        <AdcsTemplateField
          control={form.control}
          name="adcsTemplate"
          connectionId={adcsConnectionId}
          description="选择在您的 CA 上发布的代码签名模板。"
        />
      )}

      {canReuseOrder && digicertCfg && (
        <DigiCertExistingOrderField form={form} digicert={digicertCfg} />
      )}

      {!hasExternalOrder && (
        <Controller
          name="commonName"
          control={form.control}
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                通用名称 <span className="text-danger">*</span>
              </FieldLabel>
              <FieldContent>
                <Input {...field} placeholder="Acme Mobile, Inc." isError={Boolean(error)} />
                <FieldDescription>证书上显示的法定名称。</FieldDescription>
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
      )}

      {!hasExternalOrder && (
        <Controller
          name="certificateTtlDays"
          control={form.control}
          render={({ field, fieldState: { error } }) => (
            <Field>
              <FieldLabel>
                有效期（天） <span className="text-danger">*</span>
              </FieldLabel>
              <FieldContent>
                <Input
                  type="number"
                  min={1}
                  max={3650}
                  value={field.value ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    field.onChange(val === "" ? "" : Number(val));
                  }}
                  placeholder="365"
                  isError={Boolean(error)}
                />
                <FieldError errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
      )}

      <Controller
        name="certificateRenewBeforeDays"
        control={form.control}
        render={({ field, fieldState: { error } }) => (
          <Field>
            <FieldLabel>提前续期（天）</FieldLabel>
            <FieldContent>
              <Input
                type="number"
                min={1}
                max={30}
                value={field.value ?? ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  field.onChange(raw === "" ? null : Number(raw));
                }}
                placeholder="留空表示禁用自动续期"
                isError={Boolean(error)}
              />
              <FieldDescription>
                在证书过期前提前这么多天续期。
              </FieldDescription>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

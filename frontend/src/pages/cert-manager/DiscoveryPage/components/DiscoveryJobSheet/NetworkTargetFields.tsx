import { Controller, useFormContext } from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  GatewayPicker,
  Input,
  TextArea
} from "@app/components/v3";
import { isInfisicalCloud } from "@app/helpers/platform";

import {
  DEFAULT_TLS_PORTS,
  MAX_DOMAINS,
  MAX_IPS,
  MAX_PORTS,
  MIN_CIDR_PREFIX,
  TNetworkDiscoveryJobForm
} from "./discovery-job-form-schema";

export const NetworkTargetFields = () => {
  const { control, watch, setValue } = useFormContext<TNetworkDiscoveryJobForm>();
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");

  return (
    <>
      <Controller
        control={control}
        name="targets"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>目标</FieldLabel>
            <TextArea
              value={value ?? ""}
              onChange={onChange}
              placeholder={"example.com\napi.example.com\n192.168.1.0/24"}
              className="resize-none font-mono"
              rows={5}
              isError={Boolean(error)}
            />
            {!error?.message && (
              <FieldDescription>
                域名、IP 地址或 CIDR 网段，每行一个。最多 {MAX_DOMAINS} 域名或{" "}
                {MAX_IPS} IP 及 CIDR 范围，最大支持 /{MIN_CIDR_PREFIX}.
              </FieldDescription>
            )}
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="ports"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel>端口</FieldLabel>
            <Input
              value={value ?? ""}
              onChange={onChange}
              placeholder={DEFAULT_TLS_PORTS}
              isError={Boolean(error)}
              autoComplete="off"
            />
            {!error?.message && (
              <FieldDescription>
                最多 {MAX_PORTS} 端口，以逗号分隔。支持 8000-8004 等范围。
              </FieldDescription>
            )}
            <FieldError errors={[error]} />
          </Field>
        )}
      />
      <Field className="mb-4">
        <FieldLabel>
          网关 <span className="text-muted">（可选）</span>
        </FieldLabel>
        <GatewayPicker
          value={{ gatewayId: gatewayId ?? null, gatewayPoolId: gatewayPoolId ?? null }}
          onChange={(next) => {
            setValue("gatewayId", next.gatewayId, { shouldDirty: true });
            setValue("gatewayPoolId", next.gatewayPoolId, { shouldDirty: true });
          }}
          className="w-full"
        />
        <FieldDescription>
          使用网关访问专用网络上的目标。
          {!isInfisicalCloud() &&
            "自托管实例也可设置 ALLOW_INTERNAL_IP_CONNECTIONS=true，从而无需网关即可扫描私有网络。"}
        </FieldDescription>
      </Field>
    </>
  );
};

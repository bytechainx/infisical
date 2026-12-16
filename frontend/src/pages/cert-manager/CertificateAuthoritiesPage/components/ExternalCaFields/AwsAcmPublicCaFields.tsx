import { Control, Controller } from "react-hook-form";
import { Info } from "lucide-react";

import { AwsRegionSelect } from "@app/components/secret-syncs/forms/SecretSyncDestinationFields/shared/AwsRegionSelect";
import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
};

export const AwsAcmPublicCaFields = ({ control, availableConnections, isPending }: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.awsConnection"
      label="AWS 连接"
      required
      options={availableConnections}
      isLoading={isPending}
      tooltip="用于通过 AWS Certificate Manager (ACM) 签发、导出、续订和吊销证书的 AWS 应用连接。"
    />
    <AppConnectionSelectField
      control={control}
      name="configuration.dnsConnection"
      label="Route 53 连接"
      required
      options={availableConnections}
      isLoading={isPending}
      tooltip="用于将 ACM CNAME 验证记录写入 Route 53 的 AWS 应用连接。"
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.hostedZoneId"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            Route 53 托管区域 ID <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                拥有您要颁发证书的域名的 Route 53 托管区域。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input {...field} placeholder="Z040441124N1GOOMCQYX1" isError={Boolean(error)} />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.region"
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel id="aws-acm-public-ca-region-label" htmlFor="aws-acm-public-ca-region">
            区域 <span className="text-danger">*</span>
          </FieldLabel>
          <AwsRegionSelect
            id="aws-acm-public-ca-region"
            value={value}
            onChange={(v) => onChange(v || "")}
            isError={Boolean(error)}
            aria-labelledby="aws-acm-public-ca-region-label"
            aria-describedby={error ? "aws-acm-public-ca-region-error" : undefined}
          />
          <FieldError id="aws-acm-public-ca-region-error" errors={[error]} />
        </Field>
      )}
    />
  </>
);

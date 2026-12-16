import { Control, Controller } from "react-hook-form";

import { AwsRegionSelect } from "@app/components/secret-syncs/forms/SecretSyncDestinationFields/shared/AwsRegionSelect";
import { Field, FieldError, FieldLabel, Input } from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
};

export const AwsPcaFields = ({ control, availableConnections, isPending }: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.awsConnection"
      label="AWS 连接"
      options={availableConnections}
      isLoading={isPending}
      tooltip="AWS 应用连接提供用于与 AWS 私有证书颁发机构通信的凭据。"
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.certificateAuthorityArn"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            证书颁发机构 ARN <span className="text-danger">*</span>
          </FieldLabel>
          <Input
            {...field}
            placeholder="arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/abc-123"
            isError={Boolean(error)}
          />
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
          <FieldLabel id="aws-private-ca-region-label" htmlFor="aws-private-ca-region">
            区域 <span className="text-danger">*</span>
          </FieldLabel>
          <AwsRegionSelect
            id="aws-private-ca-region"
            value={value}
            onChange={(v) => onChange(v || "")}
            isError={Boolean(error)}
            aria-labelledby="aws-private-ca-region-label"
            aria-describedby={error ? "aws-private-ca-region-error" : undefined}
          />
          <FieldError id="aws-private-ca-region-error" errors={[error]} />
        </Field>
      )}
    />
  </>
);

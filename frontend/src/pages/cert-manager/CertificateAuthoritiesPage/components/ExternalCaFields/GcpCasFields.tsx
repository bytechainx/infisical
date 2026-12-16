import { Control, Controller } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel, Input } from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";
import { GcpCasTier } from "@app/hooks/api/ca";
import {
  GCP_CAS_CA_POOL_NAME_FORMAT,
  GCP_CAS_CA_POOL_NAME_PLACEHOLDER,
  GCP_CAS_TIER_NAME_MAP
} from "@app/hooks/api/ca/constants";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
  tier?: GcpCasTier;
};

export const GcpCasFields = ({ control, availableConnections, isPending, tier }: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.gcpConnection"
      label="GCP 连接"
      options={availableConnections}
      isLoading={isPending}
      tooltip="GCP 应用连接提供用于与 Google Cloud Certificate Authority Service 通信的凭据。"
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.caPoolName"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            CA 池名称 <span className="text-danger">*</span>
          </FieldLabel>
          <Input
            {...field}
            placeholder={GCP_CAS_CA_POOL_NAME_PLACEHOLDER}
            isError={Boolean(error)}
            autoComplete="off"
          />
          {!error && (
            <FieldDescription>
              {`CA 池的完整资源名称：${GCP_CAS_CA_POOL_NAME_FORMAT}`}
            </FieldDescription>
          )}
          <FieldError errors={[error]} />
        </Field>
      )}
    />
    {tier && (
      <Field className="mb-4">
        <FieldLabel>层级</FieldLabel>
        <Input value={GCP_CAS_TIER_NAME_MAP[tier]} disabled />
        <FieldDescription>
          创建此 CA 时从 CA 池设置。您只能将此 CA 移动到同一层级的池中。
        </FieldDescription>
      </Field>
    )}
  </>
);

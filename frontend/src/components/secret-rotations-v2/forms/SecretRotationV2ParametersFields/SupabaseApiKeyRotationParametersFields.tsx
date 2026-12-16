import { Controller, useFormContext, useWatch } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Combobox, Field, FieldError } from "@app/components/v3";
import {
  TSupabaseProject,
  useSupabaseConnectionListProjects
} from "@app/hooks/api/appConnections/supabase";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { SupabaseApiKeyType } from "@app/hooks/api/secretRotationsV2/types/supabase-api-key-rotation";

const KEY_TYPE_OPTIONS = [
  { label: "可发布", value: SupabaseApiKeyType.Publishable },
  { label: "密钥", value: SupabaseApiKeyType.Secret }
];

const formatProjectOptionLabel = (option: TSupabaseProject) => (
  <span>
    {option.name} <span className="text-muted">（ID： {option.id})</span>
  </span>
);

export const SupabaseApiKeyRotationParametersFields = () => {
  const { control } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.SupabaseApiKey;
    }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: projects = [], isPending: isProjectsLoading } = useSupabaseConnectionListProjects(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  return (
    <>
      <Controller
        name="parameters.projectRef"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="supabase-project"
              tooltip="要为其轮换 API 密钥的 Supabase 项目"
            >
              项目
            </FieldLabelWithTooltip>
            <Combobox
              id="supabase-project"
              isLoading={isProjectsLoading && Boolean(connectionId)}
              isDisabled={!connectionId}
              value={projects.find((p) => p.id === value) ?? null}
              onBlur={onBlur}
              onValueChange={(option) => onChange(option.id)}
              isClearable={false}
              options={projects}
              placeholder="选择项目..."
              getOptionLabel={(option) => `${option.name} (id: ${option.id})`}
              getOptionValue={(option) => option.id}
              renderOption={formatProjectOptionLabel}
              renderValue={formatProjectOptionLabel}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.keyType"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="supabase-key-type"
              tooltip="可发布密钥可安全用于浏览器和客户端代码。密钥授予对项目 API 的特权访问权限，切勿公开暴露。"
            >
              密钥类型
            </FieldLabelWithTooltip>
            <Combobox
              id="supabase-key-type"
              value={KEY_TYPE_OPTIONS.find((o) => o.value === value) ?? null}
              onBlur={onBlur}
              onValueChange={(option) => onChange(option.value)}
              isClearable={false}
              options={KEY_TYPE_OPTIONS}
              getOptionLabel={(option) => option.label}
              getOptionValue={(option) => option.value}
              placeholder="选择密钥类型..."
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
    </>
  );
};

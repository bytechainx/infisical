import { Controller, useFormContext } from "react-hook-form";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH } from "@app/components/secret-rotations-v2/forms/schemas/openai-service-account-rotation-schema";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import { Combobox, Field, FieldError, Input } from "@app/components/v3";
import { useListOpenAIConnectionProjects } from "@app/hooks/api/appConnections/openai";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const OpenAIServiceAccountRotationParametersFields = () => {
  const { control, watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.OpenAIServiceAccount;
    }
  >();

  const connectionId = watch("connection.id");

  const { data: projects, isPending: isProjectsPending } = useListOpenAIConnectionProjects(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  return (
    <>
      <Controller
        name="parameters.projectId"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="openai-project"
              tooltip="要在其中创建服务账户的 OpenAI 项目。创建轮换后不可更改。"
            >
              项目
            </FieldLabelWithTooltip>
            <Combobox
              id="openai-project"
              isLoading={isProjectsPending && Boolean(connectionId)}
              isDisabled={!connectionId}
              value={projects?.find((project) => project.id === value) ?? null}
              onBlur={onBlur}
              onValueChange={(option) => onChange(option.id)}
              isClearable={false}
              options={projects}
              placeholder="选择项目..."
              getOptionLabel={(option) => option.name}
              getOptionValue={(option) => option.id}
              getOptionKeywords={(option) => [option.id]}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.name"
        control={control}
        render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="openai-service-account-name"
              tooltip="生成的服务账户的描述性名称。此名称将连同服务账户创建时间戳后缀一并保存在 OpenAI 控制台以供参考。"
            >
              服务账户名称
            </FieldLabelWithTooltip>
            <Input
              ref={ref}
              id="openai-service-account-name"
              value={value}
              onBlur={onBlur}
              onChange={onChange}
              placeholder="OpenAI 服务账户名称"
              maxLength={OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
    </>
  );
};

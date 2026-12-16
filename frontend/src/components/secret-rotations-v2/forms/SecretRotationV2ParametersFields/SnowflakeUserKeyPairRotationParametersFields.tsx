import { Controller, useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Combobox,
  Field,
  FieldError,
  FieldFeedback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useSnowflakeConnectionListUsers } from "@app/hooks/api/appConnections/snowflake";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

const RSA_MODULUS_LENGTHS = [2048, 4096] as const;

export const SnowflakeUserKeyPairRotationParametersFields = () => {
  const { control, watch } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.SnowflakeUserKeyPair;
    }
  >();

  const connectionId = watch("connection.id");
  const isUpdate = Boolean(watch("id"));

  const { data: users, isPending: isUsersPending } = useSnowflakeConnectionListUsers(connectionId, {
    enabled: Boolean(connectionId) && !isUpdate
  });

  return (
    <>
      <Controller
        name="parameters.username"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip htmlFor="snowflake-user">用户</FieldLabelWithTooltip>
            <Combobox
              id="snowflake-user"
              isLoading={isUsersPending && Boolean(connectionId) && !isUpdate}
              isDisabled={!connectionId || isUpdate}
              value={users?.find((user) => user.name === value) ?? (value ? { name: value } : null)}
              onBlur={onBlur}
              onValueChange={(selectedUser) => onChange(selectedUser?.name ?? null)}
              creation={{
                mode: "inline",
                onCreate: (inputValue) => onChange(inputValue),
                formatLabel: (inputValue) => `Add user "${inputValue}"`,
                emptyLabel: "Add user"
              }}
              options={users}
              placeholder="选择或添加新用户..."
              getOptionLabel={(option) => option.name}
              getOptionValue={(option) => option.name}
              isError={Boolean(error)}
              aria-describedby="snowflake-user-feedback"
            />
            <FieldFeedback
              id="snowflake-user-feedback"
              description={
                isUpdate ? (
                  "无法更新。"
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="inline-flex items-center gap-1 text-left">
                        <span>找不到您要找的用户？</span>
                        <InfoIcon className="size-3 shrink-0 text-muted" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      选择一个现有的 Snowflake 用户，或输入新用户名以创建用户。新用户将创建为仅使用密钥对的 SERVICE 用户。请确保您连接的角色拥有列出用户、修改用户 RSA 公钥以及（针对新用户）创建用户的权限。即使轮换密钥，该用户仍会继续存在。
                    </TooltipContent>
                  </Tooltip>
                )
              }
              error={error?.message}
            />
          </Field>
        )}
      />
      <Controller
        name="parameters.modulusLength"
        control={control}
        defaultValue={2048}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              tooltip="生成的 RSA 密钥对的位数大小。2048 位密钥生成和使用更快；4096 位密钥提供更高的安全余量。"
              tooltipClassName="max-w-sm"
            >
              RSA 模数长度
            </FieldLabelWithTooltip>
            <Select value={String(value)} onValueChange={(val) => onChange(Number(val))}>
              <SelectTrigger className="w-full" isError={Boolean(error)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {RSA_MODULUS_LENGTHS.map((length) => (
                  <SelectItem value={String(length)} key={length}>
                    {length}-bit
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
    </>
  );
};

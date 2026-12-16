import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Info } from "lucide-react";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Combobox,
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOnePassConnectionListVaults } from "@app/hooks/api/appConnections/1password";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const OnePassSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.OnePass }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: vaults, isLoading: isVaultsLoading } = useOnePassConnectionListVaults(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.vaultId", "");
          setValue("destinationConfig.valueLabel", "");
        }}
      />

      <Controller
        name="destinationConfig.vaultId"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-1-password-vault-id-label"
              htmlFor="secret-sync-1-password-vault-id"
            >
              Vault
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  请确保该保管库存在于连接的 OnePass 实例 URL 中。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-1-password-vault-id-label"
                aria-describedby={error ? "secret-sync-1-password-vault-id-error" : undefined}
                id="secret-sync-1-password-vault-id"
                isError={Boolean(error)}
                isLoading={isVaultsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={vaults?.find((v) => v.id === value) || null}
                onValueChange={(option) => onChange(option?.id ?? null)}
                options={vaults}
                placeholder="选择保管库..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id]}
                modal
              />
              <FieldError id="secret-sync-1-password-vault-id-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              值标签（可选）
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  这是将保存您密钥值的 1Password 条目字段标签。例如，如果您要同步 Infisical 密钥 'foo: bar'，对应的 1Password 条目将具有标题 'foo'，以及该条目上的字段 'value: bar'。此选项更改的正是字段标签 'value'。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Input
                value={value}
                onChange={onChange}
                placeholder="值"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
        control={control}
        name="destinationConfig.valueLabel"
      />
    </FieldGroup>
  );
};

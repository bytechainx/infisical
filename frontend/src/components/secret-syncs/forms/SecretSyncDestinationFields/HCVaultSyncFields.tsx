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
import { useHCVaultConnectionListMounts } from "@app/hooks/api/appConnections/hc-vault";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const HCVaultSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.HCVault }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: mounts, isLoading: isMountsLoading } = useHCVaultConnectionListMounts(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.mount", "");
          setValue("destinationConfig.path", "");
        }}
      />

      <Controller
        name="destinationConfig.mount"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel id="secret-sync-hcvault-mount-label" htmlFor="secret-sync-hcvault-mount">
              密钥引擎挂载点
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  请确保 Secrets Engine 挂载点存在，且您的 App Role / 访问令牌具有访问权限。Infisical 目前支持 KV 引擎 v1 和 v2。如果您使用的是 Hashicorp Cloud Platform，请确保在创建应用连接时正确定义了您的 'namespace'。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-hcvault-mount-label"
                aria-describedby={error ? "secret-sync-hcvault-mount-error" : undefined}
                id="secret-sync-hcvault-mount"
                isError={Boolean(error)}
                isLoading={isMountsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={value ? { label: value, value } : null}
                onValueChange={(option) => onChange(option?.value ?? "")}
                options={mounts?.map((mount) => ({ label: mount, value: mount })) ?? []}
                placeholder="选择密钥引擎挂载点..."
                getOptionLabel={(option) => option.label}
                getOptionValue={(option) => option.value}
                modal
              />
              <FieldError id="secret-sync-hcvault-mount-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.path"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              路径
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  要将密钥同步至其中的 Secrets Engine 挂载路径。如果该路径不存在，将会自动创建。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Input
                value={value}
                onChange={onChange}
                placeholder="dev/example"
                isError={Boolean(error)}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

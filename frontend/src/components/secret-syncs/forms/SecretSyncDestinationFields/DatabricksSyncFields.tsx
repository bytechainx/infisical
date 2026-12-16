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
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useDatabricksConnectionListSecretScopes } from "@app/hooks/api/appConnections/databricks";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const DatabricksSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Databricks }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: secretScopes = [], isPending: isSecretScopesPending } =
    useDatabricksConnectionListSecretScopes(connectionId, {
      enabled: Boolean(connectionId)
    });

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.scope", "");
        }}
      />
      <Controller
        name="destinationConfig.scope"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-databricks-scope-label"
              htmlFor="secret-sync-databricks-scope"
            >
              密钥作用域
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  Infisical 建议为您的同步创建一个专用的 Databricks 密钥作用域，以防止删除非 Infisical 管理的密钥。请确保您已在所选工作空间中创建该密钥作用域，已将服务主体分配给相应工作空间，并且您的服务主体对指定的密钥作用域拥有写入权限。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-databricks-scope-label"
                aria-describedby={error ? "secret-sync-databricks-scope-error" : undefined}
                id="secret-sync-databricks-scope"
                isError={Boolean(error)}
                isLoading={isSecretScopesPending && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={secretScopes.find((scope) => scope.name === value) ?? null}
                onValueChange={(option) => onChange(option?.name ?? null)}
                options={secretScopes}
                placeholder="选择密钥作用域..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-databricks-scope-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

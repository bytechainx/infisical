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
import {
  useSnowflakeConnectionListDatabases,
  useSnowflakeConnectionListSchemas
} from "@app/hooks/api/appConnections/snowflake";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const SnowflakeSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Snowflake }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const database = useWatch({ name: "destinationConfig.database", control });

  const { data: databases = [], isPending: isDatabasesPending } =
    useSnowflakeConnectionListDatabases(connectionId, {
      enabled: Boolean(connectionId)
    });

  const { data: schemas = [], isPending: isSchemasPending } = useSnowflakeConnectionListSchemas(
    { connectionId, database },
    {
      enabled: Boolean(connectionId) && Boolean(database)
    }
  );

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.database", "");
          setValue("destinationConfig.schema", "");
        }}
      />

      <Controller
        name="destinationConfig.database"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-snowflake-database-label"
              htmlFor="secret-sync-snowflake-database"
            >
              数据库
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  包含目标架构（Schema）的 Snowflake 数据库。该数据库必须已存在。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-snowflake-database-label"
                aria-describedby={error ? "secret-sync-snowflake-database-error" : undefined}
                id="secret-sync-snowflake-database"
                isError={Boolean(error)}
                isLoading={isDatabasesPending && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={databases.find((db) => db.name === value) ?? null}
                onValueChange={(option) => {
                  setValue("destinationConfig.schema", "");
                  onChange(option?.name ?? "");
                }}
                options={databases}
                placeholder="选择数据库..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-snowflake-database-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="destinationConfig.schema"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-snowflake-schema-label"
              htmlFor="secret-sync-snowflake-schema"
            >
              Schema
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  将在其中创建密钥的 Snowflake 架构（位于所选数据库内）。该架构必须已存在。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-snowflake-schema-label"
                aria-describedby={error ? "secret-sync-snowflake-schema-error" : undefined}
                id="secret-sync-snowflake-schema"
                isError={Boolean(error)}
                isLoading={isSchemasPending && Boolean(connectionId) && Boolean(database)}
                isDisabled={!connectionId || !database}
                value={schemas.find((schema) => schema.name === value) ?? null}
                onValueChange={(option) => onChange(option?.name ?? "")}
                options={schemas}
                placeholder="选择 Schema..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-snowflake-schema-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

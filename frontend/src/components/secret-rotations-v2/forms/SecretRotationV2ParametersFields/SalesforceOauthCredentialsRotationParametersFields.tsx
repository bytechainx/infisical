import { Controller, useFormContext } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Combobox,
  Field,
  FieldFeedback,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useSalesforceConnectionListOauthApps } from "@app/hooks/api/appConnections/salesforce";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const SalesforceOauthCredentialsRotationParametersFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretRotationV2Form & {
      type: SecretRotation.SalesforceOauthCredentials;
    }
  >();

  const connectionId = watch("connection.id");

  const { data: apps, isPending: isAppsPending } = useSalesforceConnectionListOauthApps(
    connectionId,
    { enabled: Boolean(connectionId) }
  );

  return (
    <Controller
      name="parameters.appId"
      control={control}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)}>
          <FieldLabelWithTooltip htmlFor="salesforce-external-client-app">
            外部客户端应用
          </FieldLabelWithTooltip>
          <Combobox
            id="salesforce-external-client-app"
            isLoading={isAppsPending && Boolean(connectionId)}
            isDisabled={!connectionId}
            value={apps?.find((app) => app.identifier === value) ?? null}
            onBlur={onBlur}
            onValueChange={(selected) => {
              onChange(selected.identifier);
              setValue("parameters.appName", selected.developerName, {
                shouldDirty: true,
                shouldValidate: true
              });
            }}
            isClearable={false}
            options={apps}
            placeholder="选择外部客户端应用..."
            getOptionLabel={(option) => option.developerName}
            getOptionValue={(option) => option.identifier}
            getOptionKeywords={(option) => [option.identifier]}
            isError={Boolean(error)}
            aria-describedby="salesforce-external-client-app-feedback"
          />
          <FieldFeedback
            id="salesforce-external-client-app-feedback"
            description={
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="inline-flex items-center gap-1 text-left">
                    <span>找不到您要找的应用？</span>
                    <InfoIcon className="size-3 shrink-0 text-muted" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  请确保您的 Salesforce External Client App 已启用 OAuth 客户端凭据，且连接可访问该应用。
                </TooltipContent>
              </Tooltip>
            }
            error={error?.message}
          />
        </Field>
      )}
    />
  );
};

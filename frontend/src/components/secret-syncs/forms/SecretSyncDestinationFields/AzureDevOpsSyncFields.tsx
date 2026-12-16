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
import { useGetAzureDevOpsProjects } from "@app/hooks/api/appConnections/azure";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const AzureDevOpsSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.AzureDevOps }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: { projects } = { projects: [] }, isLoading: isProjectsLoading } =
    useGetAzureDevOpsProjects(connectionId, {
      enabled: Boolean(connectionId)
    });

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.devopsProjectId", "");
        }}
      />

      <Controller
        name="destinationConfig.devopsProjectId"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-azure-dev-ops-devops-project-id-label"
              htmlFor="secret-sync-azure-dev-ops-devops-project-id"
            >
              项目
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  请确保该项目存在于连接的 Azure DevOps 实例 URL 中。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-azure-dev-ops-devops-project-id-label"
                aria-describedby={
                  error ? "secret-sync-azure-dev-ops-devops-project-id-error" : undefined
                }
                id="secret-sync-azure-dev-ops-devops-project-id"
                isError={Boolean(error)}
                isLoading={isProjectsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={projects?.find((v) => v.appId === value) ?? null}
                onValueChange={(option) => {
                  onChange(option?.appId ?? null);
                  setValue("destinationConfig.devopsProjectName", option?.name ?? "");
                }}
                options={projects}
                placeholder="选择项目..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id]}
                modal
              />
              <FieldError id="secret-sync-azure-dev-ops-devops-project-id-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

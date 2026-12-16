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
import { useWindmillConnectionListWorkspaces } from "@app/hooks/api/appConnections/windmill";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const WindmillSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Windmill }
  >();

  const connectionId = useWatch({ name: "connection.id", control });

  const { data: workspaces, isLoading: isWorkspacesLoading } = useWindmillConnectionListWorkspaces(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.workspace", "");
        }}
      />

      <Controller
        name="destinationConfig.workspace"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-windmill-workspace-label"
              htmlFor="secret-sync-windmill-workspace"
            >
              工作区
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  请确保该工作空间存在于连接的 Windmill 实例 URL 中。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-windmill-workspace-label"
                aria-describedby={error ? "secret-sync-windmill-workspace-error" : undefined}
                id="secret-sync-windmill-workspace"
                isError={Boolean(error)}
                isLoading={isWorkspacesLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={workspaces?.find((workspace) => workspace.name === value) ?? null}
                onValueChange={(option) => onChange(option?.name ?? null)}
                options={workspaces}
                placeholder="选择工作区..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-windmill-workspace-error" errors={[error]} />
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
                  要将密钥同步到的工作空间路径。路径必须遵循 Windmill{" "}
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://www.windmill.dev/docs/core_concepts/roles_and_permissions#path"
                  >
                    <span className="cursor-pointer underline decoration-project underline-offset-2 hover:text-foreground-secondary">
                      所有者路径约定
                    </span>
                    .
                  </a>
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Input
                value={value}
                onChange={onChange}
                placeholder="f/folder-name/"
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

import { useMemo } from "react";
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
  SecretPathInput,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  TRemoteInfisicalEnvironmentFolderTree,
  useExternalInfisicalConnectionGetEnvironmentFolderTree,
  useExternalInfisicalConnectionListProjects
} from "@app/hooks/api/appConnections/external-infisical";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const ExternalInfisicalSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.ExternalInfisical }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const projectId = useWatch({ name: "destinationConfig.projectId", control });
  const environmentSlug = useWatch({ name: "destinationConfig.environment", control });
  const currentSecretPath = useWatch({ name: "destinationConfig.secretPath", control });

  const { data: projects = [], isPending: isProjectsLoading } =
    useExternalInfisicalConnectionListProjects(connectionId, {
      enabled: Boolean(connectionId)
    });

  const { data: folderTree = {} } = useExternalInfisicalConnectionGetEnvironmentFolderTree(
    connectionId,
    projectId,
    { enabled: Boolean(connectionId) && Boolean(projectId) }
  );

  const environments = useMemo(() => {
    return projects.find((p) => p.id === projectId)?.environments ?? [];
  }, [projects, projectId]);

  const childFolderNamesAtPath = useMemo(() => {
    if (!environmentSlug) return [];

    const tree = folderTree as TRemoteInfisicalEnvironmentFolderTree;
    const envData =
      tree[environmentSlug] ?? Object.values(tree).find((env) => env.slug === environmentSlug);
    const allFolders = envData?.folders ?? [];

    const browsedPath =
      currentSecretPath && !currentSecretPath.endsWith("/")
        ? `${currentSecretPath}/`
        : (currentSecretPath ?? "/");

    return allFolders
      .filter((f) => {
        if (!f.path.startsWith(browsedPath)) return false;
        const remainder = f.path.slice(browsedPath.length);
        return remainder.length > 0 && !remainder.includes("/");
      })
      .map((f) => f.name);
  }, [folderTree, environmentSlug, currentSecretPath]);

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.environment", "");
          setValue("destinationConfig.secretPath", "/");
        }}
      />
      <Controller
        name="destinationConfig.projectId"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-external-infisical-project-id-label"
              htmlFor="secret-sync-external-infisical-project-id"
            >
              项目
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent>
                  远程 Infisical 实例上用于同步密钥的目标项目。请确保此连接使用的机器身份拥有该项目的访问权限。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-external-infisical-project-id-label"
                aria-describedby={
                  error ? "secret-sync-external-infisical-project-id-error" : undefined
                }
                id="secret-sync-external-infisical-project-id"
                isError={Boolean(error)}
                isLoading={isProjectsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={projects.find((p) => p.id === value) ?? null}
                onValueChange={(option) => {
                  const v = option;
                  onChange(v?.id ?? "");
                  setValue("destinationConfig.environment", "");
                  setValue("destinationConfig.secretPath", "/");
                }}
                options={projects}
                placeholder="选择项目..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id, option.slug]}
                modal
              />
              <FieldError id="secret-sync-external-infisical-project-id-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.environment"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-external-infisical-environment-label"
              htmlFor="secret-sync-external-infisical-environment"
            >
              环境
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent>远程 Infisical 实例上的环境。</TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-external-infisical-environment-label"
                aria-describedby={
                  error ? "secret-sync-external-infisical-environment-error" : undefined
                }
                id="secret-sync-external-infisical-environment"
                isError={Boolean(error)}
                isLoading={isProjectsLoading && Boolean(connectionId)}
                isDisabled={!connectionId || !projectId}
                value={environments.find((e) => e.slug === value) ?? null}
                onValueChange={(option) => {
                  const v = option;
                  onChange(v?.slug ?? "");
                  setValue("destinationConfig.secretPath", "/");
                }}
                options={environments}
                placeholder="选择环境..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.slug}
                getOptionKeywords={(option) => [option.slug]}
                modal
              />
              <FieldError id="secret-sync-external-infisical-environment-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.secretPath"
        control={control}
        defaultValue="/"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              密钥路径
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent>
                  远程 Infisical 实例上用于同步密钥的目标文件夹路径。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <SecretPathInput
                isError={Boolean(error)}
                disabled={!connectionId || !projectId || !environmentSlug}
                value={value}
                onChange={onChange}
                folderNames={childFolderNamesAtPath}
              />
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

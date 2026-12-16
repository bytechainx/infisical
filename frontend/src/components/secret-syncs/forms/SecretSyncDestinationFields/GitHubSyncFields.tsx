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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GITHUB_SYNC_SECRET_TYPES } from "@app/helpers/secretSyncs";
import {
  useGitHubConnectionListEnvironments,
  useGitHubConnectionListOrganizations,
  useGitHubConnectionListRepositories
} from "@app/hooks/api/appConnections/github";
import { SecretSync } from "@app/hooks/api/secretSyncs";
import {
  GitHubSyncScope,
  GitHubSyncSecretType,
  GitHubSyncVisibility
} from "@app/hooks/api/secretSyncs/types/github-sync";

import { TSecretSyncForm } from "../schemas";

export const GitHubSyncFields = () => {
  const { control, watch, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.GitHub }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const currentScope = watch("destinationConfig.scope");
  const currentSecretType = watch("destinationConfig.secretType");
  // Unset until the secret type field registers its default, which is Actions
  const isActionsSecretType =
    !currentSecretType || currentSecretType === GitHubSyncSecretType.Actions;
  const currentVisibility = watch("destinationConfig.visibility");
  const currentOrg = watch("destinationConfig.org");
  const currentRepo = watch("destinationConfig.repo");
  const currentOwner = watch("destinationConfig.owner");

  const { data: repositories = [], isPending: isRepositoriesPending } =
    useGitHubConnectionListRepositories(connectionId, {
      enabled: Boolean(connectionId)
    });

  const { data: organizations = [], isPending: isOrganizationsPending } =
    useGitHubConnectionListOrganizations(connectionId, {
      enabled: Boolean(connectionId && currentScope === GitHubSyncScope.Organization)
    });

  const { data: environments = [], isPending: isEnvironmentsPending } =
    useGitHubConnectionListEnvironments(
      {
        connectionId,
        repo: currentRepo,
        owner: currentOwner
      },
      {
        enabled: Boolean(
          connectionId &&
          currentRepo &&
          currentOwner &&
          currentScope === GitHubSyncScope.RepositoryEnvironment
        )
      }
    );

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.org", "");
          setValue("destinationConfig.repo", "");
          setValue("destinationConfig.owner", "");
          setValue("destinationConfig.selectedRepositoryIds", []);
        }}
      />
      <Controller
        name="destinationConfig.secretType"
        control={control}
        defaultValue={GitHubSyncSecretType.Actions}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>
              密钥类型
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-lg">
                  <div className="flex flex-col gap-3">
                    <p>选择 Infisical 应同步到哪种类型的 GitHub 密钥：</p>
                    <ul className="flex list-disc flex-col gap-3 pl-4">
                      {Object.values(GITHUB_SYNC_SECRET_TYPES).map(({ name, description }) => (
                        <li key={name}>
                          <p className="text-label">
                            <span className="font-medium text-foreground-soft">{name}</span>:{" "}
                            {description}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <FieldContent>
              <Select
                value={value}
                onValueChange={(val) => {
                  onChange(val);
                  if (
                    val !== GitHubSyncSecretType.Actions &&
                    currentScope === GitHubSyncScope.RepositoryEnvironment
                  ) {
                    setValue("destinationConfig.scope", GitHubSyncScope.Repository);
                    setValue("destinationConfig.env", "");
                  }
                }}
              >
                <SelectTrigger className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="选择密钥类型..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(GitHubSyncSecretType).map((secretType) => (
                    <SelectItem value={secretType} key={secretType}>
                      {GITHUB_SYNC_SECRET_TYPES[secretType].name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.scope"
        control={control}
        defaultValue={GitHubSyncScope.Repository}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel>范围</FieldLabel>
            <FieldContent>
              <Select value={value} onValueChange={(val) => onChange(val)}>
                <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                  <SelectValue placeholder="选择范围..." />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.values(GitHubSyncScope)
                    .filter(
                      (scope) =>
                        scope !== GitHubSyncScope.RepositoryEnvironment || isActionsSecretType
                    )
                    .map((scope) => (
                      <SelectItem className="capitalize" value={scope} key={scope}>
                        {scope.replace("-", " ")}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <FieldError errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      {currentScope === GitHubSyncScope.Organization && (
        <>
          <Controller
            name="destinationConfig.org"
            control={control}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field>
                <FieldLabel id="secret-sync-git-hub-org-label" htmlFor="secret-sync-git-hub-org">
                  组织
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    aria-labelledby="secret-sync-git-hub-org-label"
                    aria-describedby={error ? "secret-sync-git-hub-org-error" : undefined}
                    id="secret-sync-git-hub-org"
                    isError={Boolean(error)}
                    isLoading={isOrganizationsPending && Boolean(connectionId)}
                    isDisabled={!connectionId}
                    value={organizations.find((org) => org.login === value) ?? null}
                    onValueChange={(option) => {
                      if (option?.login === value) return;

                      onChange(option?.login ?? "");
                      setValue("destinationConfig.selectedRepositoryIds", []);
                    }}
                    options={organizations}
                    placeholder="选择组织..."
                    getOptionLabel={(option) => option.login}
                    getOptionValue={(option) => option.login}
                    modal
                  />
                  <FieldError id="secret-sync-git-hub-org-error" errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            name="destinationConfig.visibility"
            control={control}
            defaultValue={GitHubSyncVisibility.All}
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <Field>
                <FieldLabel>可见性</FieldLabel>
                <FieldContent>
                  <Select
                    value={value}
                    onValueChange={(val) => {
                      onChange(val);
                      setValue("destinationConfig.selectedRepositoryIds", []);
                    }}
                  >
                    <SelectTrigger className="w-full capitalize" isError={Boolean(error)}>
                      <SelectValue placeholder="选择可见性..." />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {Object.values(GitHubSyncVisibility).map((scope) => (
                        <SelectItem className="capitalize" value={scope} key={scope}>
                          {scope.replace("-", " ")} 代码仓库
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          {currentVisibility === GitHubSyncVisibility.Selected && (
            <Controller
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <Field>
                  <FieldLabel
                    id="secret-sync-git-hub-selected-repository-ids-label"
                    htmlFor="secret-sync-git-hub-selected-repository-ids"
                  >
                    已选仓库
                  </FieldLabel>
                  <FieldContent>
                    <Combobox
                      aria-labelledby="secret-sync-git-hub-selected-repository-ids-label"
                      aria-describedby={
                        error ? "secret-sync-git-hub-selected-repository-ids-error" : undefined
                      }
                      id="secret-sync-git-hub-selected-repository-ids"
                      isError={Boolean(error)}
                      isLoading={isRepositoriesPending && Boolean(currentOrg)}
                      isDisabled={!currentOrg || !connectionId}
                      multiple
                      value={repositories.filter((repo) => value?.includes(repo.id))}
                      onValueChange={(option) => {
                        const repos = option;
                        onChange(repos.map((repo) => repo.id));
                      }}
                      options={repositories.filter((repo) => repo.owner.login === currentOrg)}
                      placeholder="选择一个或多个代码仓库..."
                      getOptionLabel={(option) => `${option.owner.login}/${option.name}`}
                      getOptionValue={(option) => option.id.toString()}
                      getOptionKeywords={(option) => [option.id.toString()]}
                      modal
                    />
                    <FieldError
                      id="secret-sync-git-hub-selected-repository-ids-error"
                      errors={[error]}
                    />
                  </FieldContent>
                </Field>
              )}
              control={control}
              name="destinationConfig.selectedRepositoryIds"
            />
          )}
        </>
      )}
      {currentScope !== GitHubSyncScope.Organization && (
        <Controller
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel id="secret-sync-git-hub-repo-label" htmlFor="secret-sync-git-hub-repo">
                仓库
              </FieldLabel>
              <FieldContent>
                <Combobox
                  aria-labelledby="secret-sync-git-hub-repo-label"
                  aria-describedby={error ? "secret-sync-git-hub-repo-error" : undefined}
                  id="secret-sync-git-hub-repo"
                  isError={Boolean(error)}
                  isLoading={isRepositoriesPending && Boolean(connectionId)}
                  isDisabled={!connectionId}
                  value={
                    repositories.find(
                      (repo) => repo.name === value && repo.owner.login === currentOwner
                    ) ?? null
                  }
                  onValueChange={(option) => {
                    const repo = option;

                    onChange(repo?.name);
                    setValue("destinationConfig.owner", repo?.owner.login ?? "");
                    setValue("destinationConfig.env", "");
                  }}
                  options={repositories}
                  placeholder="选择仓库..."
                  getOptionLabel={(option) => `${option.owner.login}/${option.name}`}
                  getOptionValue={(option) => option.id.toString()}
                  getOptionKeywords={(option) => [option.id.toString()]}
                  modal
                />
                <FieldError id="secret-sync-git-hub-repo-error" errors={[error]} />
              </FieldContent>
            </Field>
          )}
          control={control}
          name="destinationConfig.repo"
        />
      )}
      {currentScope === GitHubSyncScope.RepositoryEnvironment && (
        <Controller
          name="destinationConfig.env"
          control={control}
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <Field>
              <FieldLabel id="secret-sync-git-hub-env-label" htmlFor="secret-sync-git-hub-env">
                环境
              </FieldLabel>
              <FieldContent>
                <Combobox
                  aria-labelledby="secret-sync-git-hub-env-label"
                  aria-describedby={error ? "secret-sync-git-hub-env-error" : undefined}
                  id="secret-sync-git-hub-env"
                  isError={Boolean(error)}
                  isLoading={isEnvironmentsPending && Boolean(connectionId) && Boolean(currentRepo)}
                  isDisabled={!connectionId || !currentRepo}
                  value={environments.find((env) => env.name === value) ?? null}
                  onValueChange={(option) => onChange(option?.name ?? null)}
                  options={environments}
                  placeholder="选择环境..."
                  getOptionLabel={(option) => option.name}
                  getOptionValue={(option) => option.id.toString()}
                  getOptionKeywords={(option) => [option.id.toString()]}
                  modal
                />
                <FieldError id="secret-sync-git-hub-env-error" errors={[error]} />
              </FieldContent>
            </Field>
          )}
        />
      )}
    </FieldGroup>
  );
};

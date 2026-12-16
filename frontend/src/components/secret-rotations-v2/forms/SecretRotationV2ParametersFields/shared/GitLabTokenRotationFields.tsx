import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import { TSecretRotationV2Form } from "@app/components/secret-rotations-v2/forms/schemas";
import {
  GITLAB_TOKEN_DESCRIPTION_MAX_LENGTH,
  GITLAB_TOKEN_NAME_MAX_LENGTH
} from "@app/components/secret-rotations-v2/forms/schemas/shared";
import { FieldLabelWithTooltip } from "@app/components/secret-rotations-v2/forms/shared";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Combobox,
  Field,
  FieldError,
  FieldFeedback,
  Input
} from "@app/components/v3";
import { useDebounce } from "@app/hooks";
import { TGitLabGroup, useGitLabConnectionListGroups } from "@app/hooks/api/appConnections/gitlab";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { GitLabTokenScope } from "@app/hooks/api/secretRotationsV2/types/gitlab-service-account-token-rotation";

const GITLAB_GROUP_LIST_LIMIT = 20;
const GITLAB_SEARCH_DEBOUNCE_MS = 500;

type TGitLabTokenRotationForm = TSecretRotationV2Form & {
  type: SecretRotation.GitLabServiceAccountToken | SecretRotation.GitLabGroupAccessToken;
};

const renderGroupOption = (group: TGitLabGroup) => (
  <div className="min-w-0">
    <p className="truncate">{group.name}</p>
    {group.fullPath !== group.name && (
      <p className="truncate text-xs leading-4 text-muted">{group.fullPath}</p>
    )}
  </div>
);

export const GitLabTokenConnectionAlert = () => (
  <Alert variant="info">
    <InfoIcon />
    <AlertTitle>连接要求</AlertTitle>
    <AlertDescription>
      使用包含个人访问令牌或 OAuth 的连接，且对应用户在用户组上拥有所有者角色。
    </AlertDescription>
  </Alert>
);

type GitLabGroupFieldProps = {
  onGroupChange?: () => void;
};

export const GitLabGroupField = ({ onGroupChange }: GitLabGroupFieldProps) => {
  const { control } = useFormContext<TGitLabTokenRotationForm>();

  const isUpdate = Boolean(useWatch({ control, name: "id" }));
  const connectionId = useWatch({ control, name: "connection.id" });

  const [groupSearch, setGroupSearch] = useState("");
  const [debouncedGroupSearch] = useDebounce(groupSearch, GITLAB_SEARCH_DEBOUNCE_MS);

  const {
    data: groups,
    error: groupsError,
    isFetching: isGroupsFetching
  } = useGitLabConnectionListGroups(
    connectionId,
    debouncedGroupSearch || undefined,
    GITLAB_GROUP_LIST_LIMIT,
    { enabled: Boolean(connectionId) }
  );

  const isGroupSearchPending =
    Boolean(connectionId) && (groupSearch !== debouncedGroupSearch || isGroupsFetching);

  return (
    <Controller
      name="parameters.groupId"
      control={control}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Field data-invalid={Boolean(error)}>
          <FieldLabelWithTooltip
            id="gitlab-group-label"
            htmlFor="gitlab-group"
            tooltip="该连接用户拥有 Owner 角色的用户组。按名称搜索以查看更多。"
          >
            组
          </FieldLabelWithTooltip>
          <Combobox
            id="gitlab-group"
            aria-labelledby="gitlab-group-label"
            isError={Boolean(error)}
            isLoading={isGroupSearchPending}
            loadingMessage="Loading GitLab groups..."
            isDisabled={!connectionId || isUpdate}
            value={value || null}
            onValueChange={(option) => {
              if (!option || option === value) return;
              onChange(option);
              onGroupChange?.();
            }}
            onClear={() => {
              onChange("");
              onGroupChange?.();
              setGroupSearch("");
            }}
            clearAriaLabel="Clear group"
            onSearchChange={setGroupSearch}
            options={(groups ?? []).map((group) => group.id)}
            placeholder="搜索用户组..."
            getOptionLabel={(id) => groups?.find((group) => group.id === id)?.fullPath ?? id}
            renderOption={(id) => {
              const group = groups?.find((option) => option.id === id);
              return group ? renderGroupOption(group) : id;
            }}
            getOptionValue={(id) => id}
            emptyMessage={(inputValue) => {
              if (groupsError) return "Unable to load GitLab groups. Try again.";
              return inputValue ? "No groups match your search." : "No groups found.";
            }}
            modal
          />
          {(isUpdate || error?.message) && (
            <FieldFeedback
              description={isUpdate ? "无法更新。" : undefined}
              error={error?.message}
            />
          )}
        </Field>
      )}
    />
  );
};

type GitLabTokenSettingsFieldsProps = {
  scopes: GitLabTokenScope[];
};

export const GitLabTokenSettingsFields = ({ scopes }: GitLabTokenSettingsFieldsProps) => {
  const { control } = useFormContext<TGitLabTokenRotationForm>();

  return (
    <>
      <Controller
        name="parameters.name"
        control={control}
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip
              htmlFor="gitlab-token-name"
              tooltip="会附加时间戳，以确保每次轮换后的令牌各不相同。"
            >
              令牌名称
            </FieldLabelWithTooltip>
            <Input
              {...field}
              id="gitlab-token-name"
              placeholder="infisical-rotated-token"
              maxLength={GITLAB_TOKEN_NAME_MAX_LENGTH}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.description"
        control={control}
        render={({ field: { value, ...field }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip htmlFor="gitlab-token-description">
              令牌描述
            </FieldLabelWithTooltip>
            <Input
              {...field}
              value={value ?? ""}
              id="gitlab-token-description"
              placeholder="可选"
              maxLength={GITLAB_TOKEN_DESCRIPTION_MAX_LENGTH}
              isError={Boolean(error)}
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
      <Controller
        name="parameters.scopes"
        control={control}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <Field data-invalid={Boolean(error)}>
            <FieldLabelWithTooltip id="gitlab-token-scopes-label" htmlFor="gitlab-token-scopes">
              范围
            </FieldLabelWithTooltip>
            <Combobox
              multiple
              id="gitlab-token-scopes"
              aria-labelledby="gitlab-token-scopes-label"
              options={scopes}
              placeholder="选择范围..."
              getOptionLabel={(scope) => scope}
              getOptionValue={(scope) => scope}
              value={value ?? []}
              onBlur={onBlur}
              onValueChange={onChange}
              isError={Boolean(error)}
              modal
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
        )}
      />
    </>
  );
};

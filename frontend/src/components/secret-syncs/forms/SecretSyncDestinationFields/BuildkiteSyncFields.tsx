import { Controller, useFormContext, useWatch } from "react-hook-form";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel
} from "@app/components/v3";
import {
  useBuildkiteConnectionListClusters,
  useBuildkiteConnectionListOrganizations,
  useBuildkiteConnectionListPipelines
} from "@app/hooks/api/appConnections/buildkite";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const BuildkiteSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Buildkite }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const organizationSlug = useWatch({ name: "destinationConfig.organizationSlug", control });
  const clusterId = useWatch({ name: "destinationConfig.clusterId", control });

  const {
    data: organizations = [],
    isPending: isOrganizationsLoading,
    error: organizationsError
  } = useBuildkiteConnectionListOrganizations(connectionId, {
    enabled: Boolean(connectionId)
  });

  const {
    data: clusters = [],
    isPending: isClustersLoading,
    error: clustersError
  } = useBuildkiteConnectionListClusters(connectionId, organizationSlug, {
    enabled: Boolean(connectionId && organizationSlug)
  });

  const {
    data: pipelines = [],
    isPending: isPipelinesLoading,
    error: pipelinesError
  } = useBuildkiteConnectionListPipelines(connectionId, organizationSlug, clusterId, {
    enabled: Boolean(connectionId && organizationSlug && clusterId)
  });

  const resetCluster = () => {
    setValue("destinationConfig.clusterId", "");
    setValue("destinationConfig.clusterName", "");
    setValue("destinationConfig.pipelines", []);
  };

  return (
    <FieldGroup>
      <SecretSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.organizationSlug", "");
          resetCluster();
        }}
      />
      <Controller
        name="destinationConfig.organizationSlug"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-buildkite-organization-label"
              htmlFor="secret-sync-buildkite-organization"
            >
              组织
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-buildkite-organization-label"
                aria-describedby={error ? "secret-sync-buildkite-organization-error" : undefined}
                id="secret-sync-buildkite-organization"
                isError={Boolean(error)}
                isLoading={isOrganizationsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={organizations.find((organization) => organization.slug === value) ?? null}
                onValueChange={(option) => {
                  onChange(option?.slug ?? "");
                  resetCluster();
                }}
                options={organizations}
                placeholder="选择组织..."
                emptyMessage={
                  organizationsError
                    ? "无法加载 Buildkite 组织。请检查该连接的 API 访问令牌。"
                    : undefined
                }
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.slug}
                getOptionKeywords={(option) => [option.slug]}
                modal
              />
              <FieldError id="secret-sync-buildkite-organization-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.clusterId"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-buildkite-cluster-label"
              htmlFor="secret-sync-buildkite-cluster"
            >
              集群
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-buildkite-cluster-label"
                aria-describedby={error ? "secret-sync-buildkite-cluster-error" : undefined}
                id="secret-sync-buildkite-cluster"
                isError={Boolean(error)}
                isLoading={isClustersLoading && Boolean(connectionId && organizationSlug)}
                isDisabled={!connectionId || !organizationSlug}
                value={clusters.find((cluster) => cluster.id === value) ?? null}
                onValueChange={(option) => {
                  onChange(option?.id ?? "");
                  setValue("destinationConfig.clusterName", option?.name ?? "");
                  setValue("destinationConfig.pipelines", []);
                }}
                options={clusters}
                placeholder="选择集群..."
                emptyMessage={
                  clustersError
                    ? "无法加载 Buildkite 集群。请检查该连接的 API 访问令牌是否可以读取此组织的集群。"
                    : undefined
                }
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id]}
                modal
              />
              <FieldError id="secret-sync-buildkite-cluster-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
      <Controller
        name="destinationConfig.pipelines"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-buildkite-pipelines-label"
              htmlFor="secret-sync-buildkite-pipelines"
            >
              流水线（可选）
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-buildkite-pipelines-label"
                aria-describedby="secret-sync-buildkite-pipelines-description"
                id="secret-sync-buildkite-pipelines"
                isError={Boolean(error)}
                isLoading={
                  isPipelinesLoading && Boolean(connectionId && organizationSlug && clusterId)
                }
                isDisabled={!connectionId || !organizationSlug || !clusterId}
                multiple
                value={value ?? []}
                onValueChange={(options) =>
                  onChange(options.map((option) => ({ id: option.id, name: option.name })))
                }
                options={pipelines}
                placeholder="选择流水线..."
                emptyMessage={
                  pipelinesError
                    ? "无法加载 Buildkite 流水线。请检查该连接的 API 访问令牌是否具有 read_pipelines 权限范围。"
                    : undefined
                }
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                getOptionKeywords={(option) => [option.id]}
                modal
              />
              <FieldDescription id="secret-sync-buildkite-pipelines-description">
                仅这些流水线可以读取已同步的密钥。若未选择任何流水线，Infisical 将创建不带访问策略的密钥，且不会更改现有密钥的策略。
              </FieldDescription>
              <FieldError id="secret-sync-buildkite-pipelines-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />
    </FieldGroup>
  );
};

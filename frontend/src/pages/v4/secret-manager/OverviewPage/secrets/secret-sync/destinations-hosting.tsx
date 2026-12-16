import { type ReactNode } from "react";
import { Controller, type FieldValues, useWatch } from "react-hook-form";
import { Alert } from "@infisical/cipher/ui/alert";
import { Combobox, type ComboboxOption } from "@infisical/cipher/ui/combobox";
import { Stack } from "@infisical/cipher/ui/layout";

import { COOLIFY_RESOURCE_TYPE_LABELS, COOLIFY_SYNC_SCOPE_LABELS } from "@app/helpers/secretSyncs";
import { CoolifyResourceType } from "@app/hooks/api/appConnections/coolify/types";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { CoolifySyncScope } from "@app/hooks/api/secretSyncs/types/coolify-sync";
import { RenderSyncScope, RenderSyncType } from "@app/hooks/api/secretSyncs/types/render-sync";

import { useV4Adapter } from "../../../../data/adapters";
import type { V4QueryResult } from "../../../../data/contract";
import {
  ComboField,
  ConnectionField,
  enabledBadge,
  labelFor,
  type ReviewItems,
  SelectField,
  SwitchField,
  SyncField,
  type SyncView,
  useConnectionId,
  useConnectionOptions,
  useSyncForm
} from "./sync-fields";

const NONE = "__none__";

const NETLIFY_CONTEXTS = [
  { value: "deploy-preview", label: "部署预览" },
  { value: "production", label: "生产" },
  { value: "branch-deploy", label: "分支部署" },
  { value: "dev", label: "开发" },
  { value: "branch", label: "分支" }
];

const RENDER_SCOPES = [
  { value: RenderSyncScope.Service, label: "服务" },
  { value: RenderSyncScope.EnvironmentGroup, label: "环境组" }
];

function ClearableComboField({
  name,
  label,
  options,
  placeholder,
  clearLabel,
  tooltip,
  description,
  disabled,
  emptyValue,
  onSelect
}: {
  name: string;
  label: string;
  options: readonly ComboboxOption[];
  placeholder: string;
  clearLabel: string;
  tooltip?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  emptyValue?: null | "";
  onSelect?: (value: string | undefined) => void;
}) {
  const { control } = useSyncForm();
  const connectionId = useConnectionId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <SyncField
          label={label}
          optional
          tooltip={tooltip}
          description={description}
          error={error?.message}
        >
          <Combobox
            label={label}
            value={field.value ? String(field.value) : NONE}
            onValueChange={(value) => {
              const next = value === NONE ? undefined : value;
              field.onChange(next ?? emptyValue);
              onSelect?.(next);
            }}
            options={[{ value: NONE, label: clearLabel }, ...options]}
            placeholder={placeholder}
            disabled={disabled || !connectionId}
            invalid={Boolean(error)}
          />
        </SyncField>
      )}
    />
  );
}

function NameOf({
  lookup,
  id,
  fallback
}: {
  lookup:
    | "useRenderServices"
    | "useRenderEnvironmentGroups"
    | "usePortainerEnvironments"
    | "usePortainerStacks";
  id: string | number;
  fallback: ReactNode;
}) {
  const useList: (
    connectionId: string,
    options?: { enabled?: boolean }
  ) => V4QueryResult<{ id: string | number; name: string }[]> = useV4Adapter("secrets")[lookup];
  return useConnectionOptions(useList).find((item) => item.id === id)?.name ?? fallback;
}

function HerokuDestination() {
  const { setValue } = useSyncForm();
  const apps = useConnectionOptions(useV4Adapter("secrets").useHerokuApps);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.app", "");
          setValue("destinationConfig.appName", "");
        }}
      />
      <ComboField
        name="destinationConfig.app"
        label="应用"
        tooltip="该应用必须存在于连接中设置的 Heroku 实例 URL 中。"
        options={apps.map((app) => ({ value: app.id, label: app.name, meta: app.id }))}
        placeholder="选择应用..."
        onSelect={(id) =>
          setValue("destinationConfig.appName", apps.find((app) => app.id === id)?.name ?? "")
        }
      />
    </Stack>
  );
}

function ConvexDestination() {
  const { setValue } = useSyncForm();
  const deployments = useConnectionOptions(useV4Adapter("secrets").useConvexDeployments);
  return (
    <Stack gap={16}>
      <ConnectionField onChange={() => setValue("destinationConfig.deploymentName", "")} />
      <ComboField
        name="destinationConfig.deploymentName"
        label="部署"
        options={deployments.map((deployment) => ({
          value: deployment.name,
          label: deployment.name,
          meta: deployment.type
        }))}
        placeholder="选择部署..."
      />
    </Stack>
  );
}

function NetlifyDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, accountId] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.accountId"]
  }) as [string | undefined, string | undefined];
  const adapter = useV4Adapter("secrets");
  const accounts = useConnectionOptions(adapter.useNetlifyAccounts);
  const sites =
    adapter.useNetlifySites(
      { connectionId: connectionId ?? "", accountId: accountId ?? "" },
      { enabled: Boolean(connectionId && accountId) }
    ).data ?? [];
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.accountId", "");
          setValue("destinationConfig.accountName", "");
          setValue("destinationConfig.siteId", "");
          setValue("destinationConfig.siteName", undefined);
        }}
      />
      <ComboField
        name="destinationConfig.accountId"
        label="账户"
        options={accounts.map((account) => ({
          value: account.id,
          label: account.name,
          meta: account.id
        }))}
        placeholder="选择账户..."
        onSelect={(id) => {
          setValue(
            "destinationConfig.accountName",
            accounts.find((account) => account.id === id)?.name ?? ""
          );
          setValue("destinationConfig.siteId", "");
          setValue("destinationConfig.siteName", undefined);
        }}
      />
      <ClearableComboField
        name="destinationConfig.siteId"
        label="站点"
        options={sites.map((site) => ({ value: site.id, label: site.name, meta: site.id }))}
        placeholder="选择站点..."
        clearLabel="All sites"
        disabled={!accountId}
        emptyValue=""
        onSelect={(id) =>
          setValue("destinationConfig.siteName", sites.find((site) => site.id === id)?.name)
        }
      />
      <ClearableComboField
        name="destinationConfig.context"
        label="上下文"
        options={NETLIFY_CONTEXTS}
        placeholder="选择上下文..."
        clearLabel="All contexts"
        description="针对同一站点的重叠上下文同步可能会相互删除对方的密钥。“所有上下文”与所有上下文均存在重叠。"
        disabled={!accountId}
        emptyValue={null}
      />
    </Stack>
  );
}

function RenderDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, scope] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.scope"]
  }) as [string | undefined, RenderSyncScope];
  const adapter = useV4Adapter("secrets");
  const services = useConnectionOptions(adapter.useRenderServices);
  const groups =
    adapter.useRenderEnvironmentGroups(connectionId ?? "", {
      enabled: Boolean(connectionId) && scope === RenderSyncScope.EnvironmentGroup
    }).data ?? [];
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.serviceId", "");
          setValue("destinationConfig.serviceName", "");
          setValue("destinationConfig.environmentGroupId", "");
          setValue("destinationConfig.environmentGroupName", "");
          setValue("destinationConfig.type", RenderSyncType.Env);
          setValue("destinationConfig.scope", RenderSyncScope.Service);
        }}
      />
      <SelectField
        name="destinationConfig.scope"
        label="范围"
        options={RENDER_SCOPES}
        placeholder="选择范围..."
        defaultValue={RenderSyncScope.Service}
      />
      {scope === RenderSyncScope.Service && (
        <ComboField
          name="destinationConfig.serviceId"
          label="服务"
          options={services.map((service) => ({
            value: service.id,
            label: service.name,
            meta: service.id
          }))}
          placeholder="选择服务..."
          onSelect={(id) =>
            setValue(
              "destinationConfig.serviceName",
              services.find((service) => service.id === id)?.name ?? ""
            )
          }
        />
      )}
      {scope === RenderSyncScope.EnvironmentGroup && (
        <ComboField
          name="destinationConfig.environmentGroupId"
          label="环境组"
          options={groups.map((group) => ({ value: group.id, label: group.name, meta: group.id }))}
          placeholder="选择环境组..."
          onSelect={(id) =>
            setValue(
              "destinationConfig.environmentGroupName",
              groups.find((group) => group.id === id)?.name ?? ""
            )
          }
        />
      )}
    </Stack>
  );
}

function RenderOptions() {
  return (
    <SwitchField name="syncOptions.autoRedeployServices" label="同步时自动重新部署服务" />
  );
}

function RailwayDestination() {
  const { control, setValue } = useSyncForm();
  const projectId = useWatch({ control, name: "destinationConfig.projectId" }) as
    | string
    | undefined;
  const projects = useConnectionOptions(useV4Adapter("secrets").useRailwayProjects);
  const project = projects.find((entry) => entry.id === projectId);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.projectName", "");
          setValue("destinationConfig.environmentId", "");
          setValue("destinationConfig.environmentName", "");
          setValue("destinationConfig.serviceId", undefined);
          setValue("destinationConfig.serviceName", undefined);
        }}
      />
      <ComboField
        name="destinationConfig.projectId"
        label="项目"
        options={projects.map((entry) => ({
          value: entry.id,
          label: entry.name,
          meta: entry.id
        }))}
        placeholder="选择项目..."
        onSelect={(id) => {
          setValue(
            "destinationConfig.projectName",
            projects.find((entry) => entry.id === id)?.name ?? ""
          );
          setValue("destinationConfig.environmentId", "");
          setValue("destinationConfig.environmentName", "");
          setValue("destinationConfig.serviceId", undefined);
          setValue("destinationConfig.serviceName", undefined);
        }}
      />
      <ComboField
        name="destinationConfig.environmentId"
        label="环境"
        options={(project?.environments ?? []).map((entry) => ({
          value: entry.id,
          label: entry.name
        }))}
        placeholder="选择环境..."
        disabled={!projectId}
        onSelect={(id) =>
          setValue(
            "destinationConfig.environmentName",
            project?.environments.find((entry) => entry.id === id)?.name ?? ""
          )
        }
      />
      <ClearableComboField
        name="destinationConfig.serviceId"
        label="服务"
        tooltip="未指定服务时，密钥将在 Railway 中创建为共享变量。"
        options={(project?.services ?? []).map((entry) => ({ value: entry.id, label: entry.name }))}
        placeholder="选择服务..."
        clearLabel="Shared variables"
        disabled={!projectId}
        onSelect={(id) =>
          setValue(
            "destinationConfig.serviceName",
            project?.services.find((entry) => entry.id === id)?.name
          )
        }
      />
    </Stack>
  );
}

function FlyioDestination() {
  const apps = useConnectionOptions(useV4Adapter("secrets").useFlyioApps);
  return (
    <Stack gap={16}>
      <ConnectionField />
      <ComboField
        name="destinationConfig.appId"
        label="应用"
        options={apps.map((app) => ({ value: app.id, label: app.name, meta: app.id }))}
        placeholder="选择应用..."
      />
    </Stack>
  );
}

function FlyioOptions() {
  return (
    <SwitchField
      name="syncOptions.autoRedeploy"
      label="密钥变更时自动重新部署"
      description="每次同步后重启所有应用机器。Fly.io 控制台仍可能将密钥显示为 Staged。"
    />
  );
}

function Cloud66Destination() {
  const { setValue } = useSyncForm();
  const stacks = useConnectionOptions(useV4Adapter("secrets").useCloud66Stacks);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.stackId", "");
          setValue("destinationConfig.stackName", "");
        }}
      />
      <ComboField
        name="destinationConfig.stackId"
        label="堆栈"
        options={stacks.map((stack) => ({ value: stack.id, label: stack.name, meta: stack.id }))}
        placeholder="选择堆栈..."
        onSelect={(id) =>
          setValue(
            "destinationConfig.stackName",
            stacks.find((stack) => stack.id === id)?.name ?? ""
          )
        }
      />
      <Alert tone="warn" title="键名不支持连字符">
        Cloud 66 不允许环境变量名称包含连字符 (-)。密钥名中包含连字符的密钥将在同步时被跳过。
      </Alert>
    </Stack>
  );
}

function LaravelForgeDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, orgSlug, serverId] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.orgSlug", "destinationConfig.serverId"]
  }) as [string | undefined, string | undefined, string | undefined];
  const adapter = useV4Adapter("secrets");
  const organizations = useConnectionOptions(adapter.useLaravelForgeOrganizations);
  const servers =
    adapter.useLaravelForgeServers(
      { connectionId: connectionId ?? "", organizationSlug: orgSlug ?? "" },
      { enabled: Boolean(connectionId && orgSlug) }
    ).data ?? [];
  const sites =
    adapter.useLaravelForgeSites(
      {
        connectionId: connectionId ?? "",
        organizationSlug: orgSlug ?? "",
        serverId: serverId ?? ""
      },
      { enabled: Boolean(connectionId && orgSlug && serverId) }
    ).data ?? [];
  const resetServer = () => {
    setValue("destinationConfig.serverId", "");
    setValue("destinationConfig.serverName", "");
    setValue("destinationConfig.siteId", "");
    setValue("destinationConfig.siteName", "");
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.orgSlug", "");
          setValue("destinationConfig.orgName", "");
          resetServer();
        }}
      />
      <ComboField
        name="destinationConfig.orgSlug"
        label="组织"
        options={organizations.map((org) => ({ value: org.slug, label: org.name, meta: org.slug }))}
        placeholder="选择组织..."
        onSelect={(slug) => {
          setValue(
            "destinationConfig.orgName",
            organizations.find((org) => org.slug === slug)?.name ?? ""
          );
          resetServer();
        }}
      />
      <ComboField
        name="destinationConfig.serverId"
        label="服务器"
        options={servers.map((server) => ({
          value: server.id,
          label: server.name,
          meta: server.id
        }))}
        placeholder="选择服务器..."
        disabled={!orgSlug}
        onSelect={(id) => {
          setValue(
            "destinationConfig.serverName",
            servers.find((server) => server.id === id)?.name ?? ""
          );
          setValue("destinationConfig.siteId", "");
          setValue("destinationConfig.siteName", "");
        }}
      />
      <ComboField
        name="destinationConfig.siteId"
        label="站点"
        options={sites.map((site) => ({ value: site.id, label: site.name, meta: site.id }))}
        placeholder="选择站点..."
        disabled={!orgSlug || !serverId}
        onSelect={(id) =>
          setValue("destinationConfig.siteName", sites.find((site) => site.id === id)?.name ?? "")
        }
      />
    </Stack>
  );
}

function PortainerDestination() {
  const { control, setValue } = useSyncForm();
  const [environmentId, stackId] = useWatch({
    control,
    name: ["destinationConfig.environmentId", "destinationConfig.stackId"]
  }) as [number | undefined, number | undefined];
  const connectionId = useConnectionId();
  const adapter = useV4Adapter("secrets");
  const environments = useConnectionOptions(adapter.usePortainerEnvironments);
  const stacks = useConnectionOptions(adapter.usePortainerStacks).filter(
    (stack) => stack.environmentId === environmentId
  );
  const selectedStack = stacks.find((stack) => stack.id === stackId);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.environmentId", undefined);
          setValue("destinationConfig.stackId", undefined);
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.environmentId"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="环境" error={error?.message}>
            <Combobox
              label="环境"
              value={field.value === undefined ? "" : String(field.value)}
              onValueChange={(value) => {
                if (Number(value) === field.value) return;
                field.onChange(Number(value));
                setValue("destinationConfig.stackId", undefined);
              }}
              options={environments.map((environment) => ({
                value: String(environment.id),
                label: environment.name
              }))}
              placeholder="选择环境..."
              disabled={!connectionId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
      <Controller
        control={control}
        name="destinationConfig.stackId"
        render={({ field, fieldState: { error } }) => (
          <SyncField
            label="堆栈"
            error={error?.message}
            description={
              selectedStack &&
              (selectedStack.isGitBased
                ? "变量存储在堆栈的 Git 配置中。正在运行的容器保持不变，新值将在堆栈下次部署时生效。"
                : "Portainer 每次更新基于文件的堆栈时都需要提供 Compose 文件，因此每当变量变更时，同步都会重新部署该堆栈。请使用基于 Git 的堆栈，即可在不重新部署的情况下更新变量。")
            }
          >
            <Combobox
              label="堆栈"
              value={field.value === undefined ? "" : String(field.value)}
              onValueChange={(value) => field.onChange(Number(value))}
              options={stacks.map((stack) => ({ value: String(stack.id), label: stack.name }))}
              placeholder="选择堆栈..."
              disabled={!environmentId}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
    </Stack>
  );
}

const COOLIFY_SCOPE_HELP: Record<CoolifySyncScope, string> = {
  [CoolifySyncScope.Production]: "Secrets are written to the application's production variables.",
  [CoolifySyncScope.Preview]:
    "Secrets are written to the variables Coolify gives preview deployments of pull requests. Sync them from a non-production environment."
};

function CoolifyDestination() {
  const { control, setValue } = useSyncForm();
  const connectionId = useConnectionId();
  const [resourceType, scope] = useWatch({
    control,
    name: ["destinationConfig.resourceType", "destinationConfig.scope"]
  }) as [CoolifyResourceType | undefined, CoolifySyncScope | undefined];
  const resources = useV4Adapter("secrets").useCoolifyResources(connectionId ?? "", {
    enabled: Boolean(connectionId)
  });
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.resourceId", "");
          setValue("destinationConfig.resourceName", "");
          setValue("destinationConfig.scope", CoolifySyncScope.Production);
        }}
      />
      <ComboField
        name="destinationConfig.resourceId"
        label="资源"
        options={(resources.data ?? []).map((resource) => ({
          value: resource.id,
          label: resource.name,
          meta: COOLIFY_RESOURCE_TYPE_LABELS[resource.type],
          group: `${resource.projectName} / ${resource.environmentName}`,
          keywords: [resource.id]
        }))}
        placeholder="选择资源..."
        loading={resources.isPending && Boolean(connectionId)}
        emptyText={
          resources.error
            ? "无法加载 Coolify 资源。请检查该连接的实例 URL 和 API 令牌。"
            : undefined
        }
        onSelect={(id) => {
          const resource = resources.data?.find((entry) => entry.id === id);
          setValue("destinationConfig.resourceName", resource?.name ?? "");
          if (resource) setValue("destinationConfig.resourceType", resource.type);
          setValue("destinationConfig.scope", CoolifySyncScope.Production);
        }}
      />
      {resourceType === CoolifyResourceType.Application && (
        <SelectField
          name="destinationConfig.scope"
          label="范围"
          options={Object.values(CoolifySyncScope).map((value) => ({
            value,
            label: COOLIFY_SYNC_SCOPE_LABELS[value]
          }))}
          placeholder="选择范围..."
          description={scope ? COOLIFY_SCOPE_HELP[scope] : undefined}
          defaultValue={CoolifySyncScope.Production}
        />
      )}
    </Stack>
  );
}

const renderReview = (config: FieldValues): ReviewItems =>
  config.scope === RenderSyncScope.EnvironmentGroup
    ? [
        [
          "Environment group",
          <NameOf
            lookup="useRenderEnvironmentGroups"
            id={config.environmentGroupId}
            fallback={config.environmentGroupName ?? config.environmentGroupId}
          />
        ]
      ]
    : [
        [
          "Service",
          <NameOf
            lookup="useRenderServices"
            id={config.serviceId}
            fallback={config.serviceName ?? config.serviceId}
          />
        ]
      ];

const portainerReview = (config: FieldValues): ReviewItems => [
  [
    "Environment",
    <NameOf
      lookup="usePortainerEnvironments"
      id={config.environmentId}
      fallback={config.environmentId}
    />
  ],
  ["Stack", <NameOf lookup="usePortainerStacks" id={config.stackId} fallback={config.stackId} />]
];

export const HOSTING_SYNC_VIEWS: Record<
  | SecretSync.Heroku
  | SecretSync.Netlify
  | SecretSync.Render
  | SecretSync.Railway
  | SecretSync.Flyio
  | SecretSync.Cloud66
  | SecretSync.LaravelForge
  | SecretSync.Portainer
  | SecretSync.Convex
  | SecretSync.Coolify,
  SyncView
> = {
  [SecretSync.Heroku]: {
    Destination: HerokuDestination,
    defaults: { destinationConfig: { app: "", appName: "" } },
    destinationReview: (config) => [
      ["App name", config.appName],
      ["App ID", config.app]
    ]
  },
  [SecretSync.Convex]: {
    Destination: ConvexDestination,
    defaults: { destinationConfig: { deploymentName: "" } },
    destinationReview: (config) => [["Deployment", config.deploymentName]]
  },
  [SecretSync.Netlify]: {
    Destination: NetlifyDestination,
    defaults: { destinationConfig: { accountId: "", accountName: "", siteId: "" } },
    destinationReview: (config) => [
      ["Account", config.accountName || config.accountId],
      ["Site", config.siteName || config.siteId || "All sites"],
      ["Context", labelFor(NETLIFY_CONTEXTS, config.context) || "All contexts"]
    ]
  },
  [SecretSync.Render]: {
    Destination: RenderDestination,
    Options: RenderOptions,
    defaults: {
      destinationConfig: {
        scope: RenderSyncScope.Service,
        type: RenderSyncType.Env,
        serviceId: "",
        environmentGroupId: ""
      },
      syncOptions: { autoRedeployServices: false }
    },
    destinationReview: renderReview,
    optionsReview: (options) => [
      ["Auto-redeploy services on sync", enabledBadge(options.autoRedeployServices)]
    ]
  },
  [SecretSync.Railway]: {
    Destination: RailwayDestination,
    defaults: {
      destinationConfig: {
        projectId: "",
        projectName: "",
        environmentId: "",
        environmentName: ""
      }
    },
    destinationReview: (config) => [
      ["Project", config.projectName],
      ["Environment", config.environmentName],
      ["Service", config.serviceName || "Shared variables"]
    ]
  },
  [SecretSync.Flyio]: {
    Destination: FlyioDestination,
    Options: FlyioOptions,
    defaults: { destinationConfig: { appId: "" }, syncOptions: { autoRedeploy: false } },
    destinationReview: (config) => [["App", config.appId]],
    optionsReview: (options) => [
      ["Auto-redeploy on secret change", enabledBadge(options.autoRedeploy)]
    ]
  },
  [SecretSync.Cloud66]: {
    Destination: Cloud66Destination,
    defaults: { destinationConfig: { stackId: "", stackName: "" } },
    destinationReview: (config) => [
      ["Stack", config.stackName],
      ["Stack ID", config.stackId]
    ]
  },
  [SecretSync.LaravelForge]: {
    Destination: LaravelForgeDestination,
    defaults: {
      destinationConfig: {
        orgSlug: "",
        orgName: "",
        serverId: "",
        serverName: "",
        siteId: "",
        siteName: ""
      }
    },
    destinationReview: (config) => [
      ["Account", config.orgName || config.orgSlug],
      ["Server", config.serverName || config.serverId],
      ["Site", config.siteName || config.siteId]
    ]
  },
  [SecretSync.Portainer]: {
    Destination: PortainerDestination,
    defaults: {},
    destinationReview: portainerReview
  },
  [SecretSync.Coolify]: {
    Destination: CoolifyDestination,
    defaults: {
      destinationConfig: { resourceId: "", resourceName: "", scope: CoolifySyncScope.Production }
    },
    destinationReview: (config) => [
      [
        COOLIFY_RESOURCE_TYPE_LABELS[config.resourceType as CoolifyResourceType] ?? "Resource",
        config.resourceName || config.resourceId
      ],
      ...(config.resourceType === CoolifyResourceType.Application
        ? [["Scope", COOLIFY_SYNC_SCOPE_LABELS[config.scope as CoolifySyncScope]] as const]
        : [])
    ]
  }
};

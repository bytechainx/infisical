import { use, useEffect, useState } from "react";
import { Controller, type FieldValues, useWatch } from "react-hook-form";
import { Alert } from "@infisical/cipher/ui/alert";
import { Combobox, type ComboboxOption } from "@infisical/cipher/ui/combobox";
import { Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";

import {
  CLOUDFLARE_PAGES_VARIABLE_TYPE_LABELS,
  CLOUDFLARE_SECRETS_STORE_SCOPE_LABELS,
  CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS
} from "@app/helpers/secretSyncs";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { CloudflarePagesVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-pages-sync";
import { CloudflareSecretsStoreScope } from "@app/hooks/api/secretSyncs/types/cloudflare-secrets-store-sync";
import { CloudflareWorkersVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";
import { useDebounce } from "@app/hooks/useDebounce";
import { OptionSelect } from "@app/pages/v4/components/option-select";

import { useV4Adapter } from "../../../../data/adapters";
import {
  ComboField,
  ConnectionField,
  enabledBadge,
  labelFor,
  MultiComboField,
  type ReviewItems,
  SelectField,
  SwitchField,
  SyncConnections,
  SyncField,
  type SyncView,
  TextField,
  useConnectionId,
  useConnectionOptions,
  useSyncForm
} from "./sync-fields";

const OCID_TAIL = 6;

const truncatedOcid = (value: unknown, head: number) => {
  const ocid = String(value ?? "");
  if (ocid.length <= head + OCID_TAIL) return ocid;
  return <span title={ocid}>{`${ocid.slice(0, head)}...${ocid.slice(-OCID_TAIL)}`}</span>;
};

function AzureAppConfigurationDestination() {
  const { setValue } = useSyncForm();
  return (
    <Stack gap={16}>
      <ConnectionField onChange={() => setValue("destinationConfig.configurationUrl", "")} />
      <TextField
        name="destinationConfig.configurationUrl"
        label="配置 URL"
        placeholder="https://resource-name-here.azconfig.io"
      />
      <TextField
        name="destinationConfig.label"
        label="标签"
        optional
        placeholder="infisical-secret"
      />
    </Stack>
  );
}

function AzureDevOpsDestination() {
  const { setValue } = useSyncForm();
  const adapter = useV4Adapter("secrets");
  const projects = useConnectionOptions(adapter.useAzureDevOpsProjects);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.devopsProjectId", "");
          setValue("destinationConfig.devopsProjectName", "");
        }}
      />
      <ComboField
        name="destinationConfig.devopsProjectId"
        label="项目"
        tooltip="该项目必须存在于该连接的 Azure DevOps 实例 URL 中。"
        options={projects.map((project) => ({
          value: project.appId,
          label: project.name,
          meta: project.id
        }))}
        placeholder="选择项目..."
        emptyText="未找到项目。"
        onSelect={(appId) =>
          setValue(
            "destinationConfig.devopsProjectName",
            projects.find((project) => project.appId === appId)?.name ?? ""
          )
        }
      />
    </Stack>
  );
}

function AzureEntraIdScimDestination() {
  const { control, setValue } = useSyncForm();
  const connectionId = useConnectionId();
  const displayName = useWatch({
    control,
    name: "destinationConfig.servicePrincipalDisplayName"
  }) as string | undefined;
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);
  const principals = useV4Adapter("secrets").useAzureScimServicePrincipals(
    { connectionId: connectionId ?? "", search: debouncedSearch || undefined },
    { enabled: Boolean(connectionId) }
  );
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.servicePrincipalId", "");
          setValue("destinationConfig.servicePrincipalDisplayName", undefined);
        }}
      />
      <Controller
        control={control}
        name="destinationConfig.servicePrincipalId"
        render={({ field, fieldState: { error } }) => {
          const options: ComboboxOption[] = (principals.data ?? []).map((principal) => ({
            value: principal.id,
            label: principal.displayName
          }));
          if (field.value && !options.some((option) => option.value === field.value))
            options.unshift({ value: field.value, label: displayName || field.value });
          return (
            <SyncField
              label="SCIM 服务主体"
              tooltip="已配置 SCIM 预配的企业应用程序。"
              error={error?.message}
            >
              <Combobox
                label="SCIM 服务主体"
                value={field.value ?? ""}
                onValueChange={(id) => {
                  const selected = principals.data?.find((principal) => principal.id === id);
                  if (!selected || id === field.value) return;
                  field.onChange(id);
                  setValue("destinationConfig.servicePrincipalDisplayName", selected.displayName);
                }}
                onSearch={setSearch}
                options={options}
                loading={principals.isPending && Boolean(connectionId)}
                placeholder="搜索 SCIM 服务主体..."
                emptyText="输入以搜索服务主体。"
                noMatchText="No matching service principals found."
                disabled={!connectionId}
                invalid={Boolean(error)}
              />
            </SyncField>
          );
        }}
      />
    </Stack>
  );
}

function AzureEntraIdScimSource() {
  const { control, setValue } = useSyncForm();
  const { projectId } = use(SyncConnections);
  const [environment, secretPath, secretKey, secretId] = useWatch({
    control,
    name: ["environment", "secretPath", "syncOptions.secretKey", "syncOptions.secretId"]
  }) as [{ slug: string } | undefined, string | undefined, string | undefined, string | undefined];
  const ready = Boolean(environment?.slug && secretPath);
  const secrets =
    useV4Adapter("secrets").useSecretsAt({
      projectId,
      environment: environment?.slug ?? "",
      secretPath: secretPath ?? "/",
      viewSecretValue: false,
      options: { enabled: ready }
    }).data ?? [];

  useEffect(() => {
    if (!secretId || secretKey) return;
    const match = secrets.find((secret) => secret.id === secretId);
    if (match) setValue("syncOptions.secretKey", match.key);
  }, [secretId, secretKey, secrets, setValue]);

  return (
    <ComboField
      name="syncOptions.secretKey"
      label="密钥"
      tooltip="其值用作 SCIM 预配令牌的密钥。"
      options={secrets.map((secret) => ({ value: secret.key, label: secret.key }))}
      placeholder="选择密钥..."
      emptyText="未找到密钥。"
      requiresConnection={false}
      disabled={!ready}
      mono
    />
  );
}

function OciVaultDestination() {
  const { control, setValue } = useSyncForm();
  const connectionId = useConnectionId();
  const [compartmentOcid, vaultOcid] = useWatch({
    control,
    name: ["destinationConfig.compartmentOcid", "destinationConfig.vaultOcid"]
  }) as [string | undefined, string | undefined];
  const adapter = useV4Adapter("secrets");
  const compartments = useConnectionOptions(adapter.useOciCompartments);
  const vaults =
    adapter.useOciVaults(
      { connectionId: connectionId ?? "", compartmentOcid: compartmentOcid ?? "" },
      { enabled: Boolean(connectionId && compartmentOcid) }
    ).data ?? [];
  const keys =
    adapter.useOciVaultKeys(
      {
        connectionId: connectionId ?? "",
        compartmentOcid: compartmentOcid ?? "",
        vaultOcid: vaultOcid ?? ""
      },
      { enabled: Boolean(connectionId && compartmentOcid && vaultOcid) }
    ).data ?? [];
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.compartmentOcid", "");
          setValue("destinationConfig.vaultOcid", "");
          setValue("destinationConfig.keyOcid", "");
        }}
      />
      <ComboField
        name="destinationConfig.compartmentOcid"
        label="区间"
        tooltip="该连接需要拥有查看该区间（Compartment）的权限。"
        options={compartments.map((compartment) => ({
          value: compartment.id,
          label: compartment.name,
          meta: compartment.id
        }))}
        placeholder="选择区间..."
        emptyText="未找到区间。"
        onSelect={() => {
          setValue("destinationConfig.vaultOcid", "");
          setValue("destinationConfig.keyOcid", "");
        }}
      />
      <ComboField
        name="destinationConfig.vaultOcid"
        label="Vault"
        tooltip="必须位于所选区间中，且连接需要具有查看它的权限。"
        options={vaults.map((vault) => ({
          value: vault.id,
          label: vault.displayName,
          meta: vault.id
        }))}
        placeholder="选择保管库..."
        emptyText="未找到保管库。"
        disabled={!compartmentOcid}
        onSelect={() => setValue("destinationConfig.keyOcid", "")}
      />
      <ComboField
        name="destinationConfig.keyOcid"
        label="加密密钥"
        tooltip="必须位于所选保管库中，且连接需要具有查看它的权限。"
        options={keys.map((key) => ({
          value: key.id,
          label: key.displayName,
          meta: key.id
        }))}
        placeholder="选择一个密钥..."
        emptyText="未找到密钥。"
        disabled={!compartmentOcid || !vaultOcid}
      />
    </Stack>
  );
}

function DigitalOceanAppPlatformDestination() {
  const { setValue } = useSyncForm();
  const adapter = useV4Adapter("secrets");
  const apps = useConnectionOptions(adapter.useDigitalOceanApps);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.appId", "");
          setValue("destinationConfig.appName", "");
        }}
      />
      <ComboField
        name="destinationConfig.appId"
        label="应用"
        options={apps.map((app) => ({ value: app.id, label: app.spec.name, meta: app.id }))}
        placeholder="选择应用..."
        emptyText="未找到应用。"
        onSelect={(id) =>
          setValue("destinationConfig.appName", apps.find((app) => app.id === id)?.spec.name ?? "")
        }
      />
    </Stack>
  );
}

const CLOUDFLARE_PAGES_ENVIRONMENTS = [
  { value: "preview", label: "预览" },
  { value: "production", label: "生产" }
];

function CloudflarePagesDestination() {
  const { setValue } = useSyncForm();
  const adapter = useV4Adapter("secrets");
  const projects = useConnectionOptions(adapter.useCloudflarePagesProjects);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.projectName", "");
          setValue("destinationConfig.environment", "preview");
        }}
      />
      <ComboField
        name="destinationConfig.projectName"
        label="项目"
        options={projects.map((project) => ({
          value: project.name,
          label: project.name,
          meta: project.id
        }))}
        placeholder="选择项目..."
        emptyText="未找到项目。"
      />
      <SelectField
        name="destinationConfig.environment"
        label="环境"
        placeholder="选择环境..."
        options={CLOUDFLARE_PAGES_ENVIRONMENTS}
      />
    </Stack>
  );
}

function VariableTypeField({
  options,
  fallback,
  description,
  onSelect
}: {
  options: { value: string; label: string }[];
  fallback: string;
  description: string;
  onSelect?: (value: string) => void;
}) {
  const { control } = useSyncForm();
  return (
    <Controller
      control={control}
      name="destinationConfig.variableType"
      render={({ field, fieldState: { error } }) => (
        <SyncField label="变量类型" description={description} error={error?.message}>
          <OptionSelect
            label="变量类型"
            value={field.value ?? fallback}
            onChange={(value) => {
              field.onChange(value);
              onSelect?.(value);
            }}
            options={options}
            invalid={Boolean(error)}
          />
        </SyncField>
      )}
    />
  );
}

const PAGES_VARIABLE_TYPES = Object.values(CloudflarePagesVariableType).map((value) => ({
  value,
  label: CLOUDFLARE_PAGES_VARIABLE_TYPE_LABELS[value]
}));

const WORKERS_VARIABLE_TYPES = Object.values(CloudflareWorkersVariableType).map((value) => ({
  value,
  label: CLOUDFLARE_WORKERS_VARIABLE_TYPE_LABELS[value]
}));

function CloudflarePagesOptions() {
  return (
    <VariableTypeField
      options={PAGES_VARIABLE_TYPES}
      fallback={CloudflarePagesVariableType.Secret}
      description="密钥在 Cloudflare 中加密，而文本变量保持可读。"
    />
  );
}

function CloudflareWorkersDestination() {
  const { control, getValues, setValue } = useSyncForm();
  const adapter = useV4Adapter("secrets");
  const scripts = useConnectionOptions(adapter.useCloudflareWorkersScripts);
  const connectionId = useConnectionId();
  const scriptId = useWatch({ control, name: "destinationConfig.scriptId" }) as string | undefined;
  const [isPreview, setIsPreview] = useState(
    () => getValues("destinationConfig.previewName") !== undefined
  );
  const previews = adapter.useCloudflareWorkersPreviews(
    { connectionId: connectionId ?? "", scriptId: scriptId ?? "" },
    { enabled: isPreview && Boolean(connectionId && scriptId) }
  );
  const clearPreview = () => {
    if (isPreview) setValue("destinationConfig.previewName", "");
  };
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.scriptId", "");
          clearPreview();
        }}
      />
      <ComboField
        name="destinationConfig.scriptId"
        label="Worker 脚本"
        options={scripts.map((script) => ({ value: script.id, label: script.id }))}
        placeholder="选择 Worker 脚本..."
        emptyText="未找到 Worker 脚本。"
        mono
        onSelect={clearPreview}
      />
      <Switch
        layout="row"
        label="同步到预览环境"
        description="同步到此 Worker 的某个预览版本，而非生产环境。"
        checked={isPreview}
        onCheckedChange={(checked) => {
          setIsPreview(checked);
          setValue("destinationConfig.previewName", checked ? "" : undefined, {
            shouldDirty: true,
            shouldValidate: !checked
          });
        }}
      />
      {isPreview && (
        <ComboField
          name="destinationConfig.previewName"
          label="预览"
          options={(previews.data ?? []).map((preview) => ({
            value: preview.name,
            label: preview.name
          }))}
          placeholder="选择预览..."
          emptyText="未找到预览。"
          loading={previews.isPending && Boolean(connectionId && scriptId)}
          disabled={!scriptId}
          mono
        />
      )}
    </Stack>
  );
}

function CloudflareWorkersOptions() {
  const { control, setValue } = useSyncForm();
  const [variableType, syncNonSecretBindings, disableSecretDeletion] = useWatch({
    control,
    name: [
      "destinationConfig.variableType",
      "syncOptions.syncNonSecretBindings",
      "syncOptions.disableSecretDeletion"
    ]
  }) as [string | undefined, boolean | undefined, boolean | undefined];
  const isSecret =
    (variableType ?? CloudflareWorkersVariableType.Secret) === CloudflareWorkersVariableType.Secret;
  return (
    <Stack gap={16}>
      <VariableTypeField
        options={WORKERS_VARIABLE_TYPES}
        fallback={CloudflareWorkersVariableType.Secret}
        description="密钥在 Cloudflare 中加密，而文本和 JSON 变量保持可读。"
        onSelect={(value) => {
          if (value !== CloudflareWorkersVariableType.Secret)
            setValue("syncOptions.syncNonSecretBindings", false);
        }}
      />
      {isSecret && (
        <>
          <SwitchField
            name="syncOptions.syncNonSecretBindings"
            label="同步纯文本和 JSON 变量"
            description="按原样更新现有的纯文本和 JSON 变量，而非因此导致同步失败。"
          />
          {syncNonSecretBindings && !disableSecretDeletion && (
            <Alert tone="warn" title="明文和 JSON 变量可能会被删除">
              允许删除密钥时，Cloudflare Workers 中不存在于 Infisical 的纯文本和 JSON 变量会在同步期间被移除。开启“防止删除密钥”可保留这些变量。
            </Alert>
          )}
        </>
      )}
    </Stack>
  );
}

function CloudflareSecretsStoreDestination() {
  const { setValue } = useSyncForm();
  const connectionId = useConnectionId();
  const stores = useV4Adapter("secrets").useCloudflareSecretsStores(connectionId ?? "", {
    enabled: Boolean(connectionId)
  });
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.storeId", "");
          setValue("destinationConfig.storeName", "");
        }}
      />
      <ComboField
        name="destinationConfig.storeId"
        label="密钥存储"
        options={(stores.data ?? []).map((store) => ({
          value: store.id,
          label: store.name,
          meta: store.id
        }))}
        placeholder="选择存储..."
        emptyText={
          stores.error
            ? "无法加载 Secrets Stores。请检查该连接的 API 令牌是否具有 Secrets Store 编辑权限。"
            : "未找到任何存储。"
        }
        onSelect={(id) =>
          setValue(
            "destinationConfig.storeName",
            stores.data?.find((store) => store.id === id)?.name ?? ""
          )
        }
      />
      <MultiComboField
        name="destinationConfig.scopes"
        label="范围"
        options={Object.values(CloudflareSecretsStoreScope).map((scope) => ({
          value: scope,
          label: CLOUDFLARE_SECRETS_STORE_SCOPE_LABELS[scope]
        }))}
        placeholder="选择范围..."
        requiresConnection={false}
      />
    </Stack>
  );
}

const variableTypeReview = (
  types: { value: string; label: string }[],
  fallback: string,
  config: FieldValues
) => ["Variable type", labelFor(types, config.variableType ?? fallback)] as const;

const cloudflareWorkersOptionsReview = (options: FieldValues): ReviewItems =>
  options.syncNonSecretBindings ? [["Sync plaintext and JSON variables", enabledBadge(true)]] : [];

export const CLOUD_SYNC_VIEWS: Record<
  | SecretSync.AzureAppConfiguration
  | SecretSync.AzureDevOps
  | SecretSync.AzureEntraIdScim
  | SecretSync.OCIVault
  | SecretSync.DigitalOceanAppPlatform
  | SecretSync.CloudflarePages
  | SecretSync.CloudflareWorkers
  | SecretSync.CloudflareSecretsStore,
  SyncView
> = {
  [SecretSync.AzureAppConfiguration]: {
    Destination: AzureAppConfigurationDestination,
    defaults: { destinationConfig: { configurationUrl: "", label: "" } },
    destinationReview: (config) => [
      ["Configuration URL", config.configurationUrl],
      ["Label", config.label]
    ]
  },
  [SecretSync.AzureDevOps]: {
    Destination: AzureDevOpsDestination,
    defaults: { destinationConfig: { devopsProjectId: "", devopsProjectName: "" } },
    destinationReview: (config) => [
      [
        config.devopsProjectName ? "Project" : "Project ID",
        config.devopsProjectName || config.devopsProjectId
      ]
    ]
  },
  [SecretSync.AzureEntraIdScim]: {
    Destination: AzureEntraIdScimDestination,
    Source: AzureEntraIdScimSource,
    defaults: {
      destinationConfig: { servicePrincipalId: "" },
      syncOptions: { secretKey: "" }
    },
    destinationReview: (config) => [
      ["SCIM service principal", config.servicePrincipalDisplayName || config.servicePrincipalId]
    ]
  },
  [SecretSync.OCIVault]: {
    Destination: OciVaultDestination,
    defaults: { destinationConfig: { compartmentOcid: "", vaultOcid: "", keyOcid: "" } },
    destinationReview: (config) => [
      ["Compartment OCID", truncatedOcid(config.compartmentOcid, 21)],
      ["Vault OCID", truncatedOcid(config.vaultOcid, 15)],
      ["Key OCID", truncatedOcid(config.keyOcid, 13)]
    ]
  },
  [SecretSync.DigitalOceanAppPlatform]: {
    Destination: DigitalOceanAppPlatformDestination,
    defaults: { destinationConfig: { appId: "", appName: "" } },
    destinationReview: (config) => [["App", config.appName]]
  },
  [SecretSync.CloudflarePages]: {
    Destination: CloudflarePagesDestination,
    Options: CloudflarePagesOptions,
    defaults: { destinationConfig: { projectName: "", environment: "preview" } },
    destinationReview: (config) => [
      ["Project", config.projectName],
      ["Environment", labelFor(CLOUDFLARE_PAGES_ENVIRONMENTS, config.environment)],
      variableTypeReview(PAGES_VARIABLE_TYPES, CloudflarePagesVariableType.Secret, config)
    ]
  },
  [SecretSync.CloudflareWorkers]: {
    Destination: CloudflareWorkersDestination,
    Options: CloudflareWorkersOptions,
    defaults: {
      destinationConfig: { scriptId: "" },
      syncOptions: { syncNonSecretBindings: false }
    },
    destinationReview: (config) => [
      ["Script", config.scriptId],
      ...(config.previewName ? [["Preview", config.previewName] as const] : []),
      variableTypeReview(WORKERS_VARIABLE_TYPES, CloudflareWorkersVariableType.Secret, config)
    ],
    optionsReview: cloudflareWorkersOptionsReview
  },
  [SecretSync.CloudflareSecretsStore]: {
    Destination: CloudflareSecretsStoreDestination,
    defaults: {
      destinationConfig: {
        storeId: "",
        storeName: "",
        scopes: [CloudflareSecretsStoreScope.Workers]
      }
    },
    destinationReview: (config) => [
      ["Secrets store", config.storeName || config.storeId],
      [
        "Scopes",
        (config.scopes as CloudflareSecretsStoreScope[] | undefined)
          ?.map((scope) => CLOUDFLARE_SECRETS_STORE_SCOPE_LABELS[scope])
          .join(", ")
      ]
    ]
  }
};

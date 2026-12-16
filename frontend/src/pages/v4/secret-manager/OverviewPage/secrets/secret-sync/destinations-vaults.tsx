import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { Stack } from "@infisical/cipher/ui/layout";
import { SecretPathInput } from "@infisical/cipher/ui/secret-path-input";

import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

import { useV4Adapter } from "../../../../data/adapters";
import {
  ComboField,
  ConnectionField,
  SwitchField,
  SyncField,
  type SyncView,
  TextField,
  useConnectionOptions,
  useSyncForm,
  yesNo
} from "./sync-fields";

function HCVaultDestination() {
  const { setValue } = useSyncForm();
  const mounts = useConnectionOptions(useV4Adapter("secrets").useHCVaultMounts);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.mount", "");
          setValue("destinationConfig.path", "");
        }}
      />
      <ComboField
        name="destinationConfig.mount"
        label="密钥引擎挂载点"
        tooltip="支持 KV 引擎版本 1 和 2。在 HCP Vault 上，请在连接中设置命名空间。"
        options={mounts.map((mount) => ({ value: mount, label: mount }))}
        placeholder="选择密钥引擎挂载点..."
      />
      <TextField
        name="destinationConfig.path"
        label="路径"
        tooltip="若不存在则创建。"
        placeholder="dev/example"
      />
    </Stack>
  );
}

function OnePassDestination() {
  const { setValue } = useSyncForm();
  const vaults = useConnectionOptions(useV4Adapter("secrets").useOnePassVaults);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.vaultId", "");
          setValue("destinationConfig.valueLabel", "");
        }}
      />
      <ComboField
        name="destinationConfig.vaultId"
        label="Vault"
        tooltip="保管库必须存在于该连接的 1Password 实例 URL 中。"
        options={vaults.map((vault) => ({ value: vault.id, label: vault.name, meta: vault.id }))}
        placeholder="选择保管库..."
      />
      <TextField
        name="destinationConfig.valueLabel"
        label="值标签"
        optional
        tooltip="用于存储密钥值的条目字段标签。默认为 value。"
        placeholder="值"
      />
    </Stack>
  );
}

function KeeperDestination() {
  const { setValue } = useSyncForm();
  const folders = useConnectionOptions(useV4Adapter("secrets").useKeeperSharedFolders);
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.folderUid", "");
          setValue("destinationConfig.folderName", "");
        }}
      />
      <ComboField
        name="destinationConfig.folderUid"
        label="共享文件夹"
        tooltip="密钥将作为登录记录同步：记录标题为密钥，密码字段为密钥值。"
        options={folders.map((folder) => ({
          value: folder.uid,
          label: folder.name,
          meta: folder.uid
        }))}
        placeholder="选择共享文件夹..."
        onSelect={(uid) =>
          setValue(
            "destinationConfig.folderName",
            folders.find((folder) => folder.uid === uid)?.name ?? ""
          )
        }
      />
    </Stack>
  );
}

function ExternalInfisicalDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, projectId, environment] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.projectId", "destinationConfig.environment"]
  }) as [string | undefined, string, string];
  const [parentPath, setParentPath] = useState("/");
  const adapter = useV4Adapter("secrets");
  const projects = useConnectionOptions(adapter.useExternalInfisicalProjects);
  const tree =
    adapter.useExternalInfisicalFolderTree(
      { connectionId: connectionId ?? "", projectId: projectId ?? "" },
      { enabled: Boolean(connectionId && projectId) }
    ).data ?? {};
  const environments = projects.find((project) => project.id === projectId)?.environments ?? [];
  const browsedPath = parentPath === "/" ? "/" : `${parentPath}/`;
  const folderNames = environment
    ? (
        (tree[environment] ?? Object.values(tree).find((entry) => entry.slug === environment))
          ?.folders ?? []
      )
        .filter((folder) => {
          if (!folder.path.startsWith(browsedPath)) return false;
          const remainder = folder.path.slice(browsedPath.length);
          return remainder.length > 0 && !remainder.includes("/");
        })
        .map((folder) => folder.name)
    : [];
  const resetPath = () => setValue("destinationConfig.secretPath", "/");
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.projectId", "");
          setValue("destinationConfig.environment", "");
          resetPath();
        }}
      />
      <ComboField
        name="destinationConfig.projectId"
        label="项目"
        tooltip="该连接的机器身份必须拥有该项目的访问权限。"
        options={projects.map((project) => ({
          value: project.id,
          label: project.name,
          meta: project.slug
        }))}
        placeholder="选择项目..."
        onSelect={() => {
          setValue("destinationConfig.environment", "");
          resetPath();
        }}
      />
      <ComboField
        name="destinationConfig.environment"
        label="环境"
        options={environments.map((entry) => ({
          value: entry.slug,
          label: entry.name,
          meta: entry.slug
        }))}
        placeholder="选择环境..."
        disabled={!projectId}
        onSelect={resetPath}
      />
      <Controller
        control={control}
        name="destinationConfig.secretPath"
        render={({ field, fieldState: { error } }) => (
          <SyncField label="密钥路径" error={error?.message}>
            <SecretPathInput
              ref={field.ref}
              value={field.value ?? "/"}
              onChange={field.onChange}
              onBlur={field.onBlur}
              folders={folderNames}
              onParentPathChange={setParentPath}
              placeholder="/"
              disabled={!connectionId || !projectId || !environment}
              invalid={Boolean(error)}
            />
          </SyncField>
        )}
      />
    </Stack>
  );
}

function OvhDestination() {
  const { setValue } = useSyncForm();
  return (
    <Stack gap={16}>
      <ConnectionField onChange={() => setValue("destinationConfig.path", "")} />
      <TextField
        name="destinationConfig.path"
        label="路径"
        tooltip="密钥将以键值对形式存储在 OVHcloud KMS 的此路径下。如果路径不存在，将自动创建。"
        placeholder="app/production"
      />
    </Stack>
  );
}

function ChefDestination() {
  const { control, setValue } = useSyncForm();
  const [connectionId, dataBagName] = useWatch({
    control,
    name: ["connection.id", "destinationConfig.dataBagName"]
  }) as [string | undefined, string];
  const adapter = useV4Adapter("secrets");
  const dataBags = useConnectionOptions(adapter.useChefDataBags);
  const dataBagItems =
    adapter.useChefDataBagItems(
      { connectionId: connectionId ?? "", dataBagName: dataBagName ?? "" },
      { enabled: Boolean(connectionId && dataBagName) }
    ).data ?? [];
  return (
    <Stack gap={16}>
      <ConnectionField
        onChange={() => {
          setValue("destinationConfig.dataBagName", "");
          setValue("destinationConfig.dataBagItemName", "");
        }}
      />
      <ComboField
        name="destinationConfig.dataBagName"
        label="Data Bag"
        options={dataBags.map((bag) => ({ value: bag.name, label: bag.name }))}
        placeholder="选择数据包..."
        onSelect={() => setValue("destinationConfig.dataBagItemName", "")}
      />
      <ComboField
        name="destinationConfig.dataBagItemName"
        label="Data Bag Item"
        options={dataBagItems.map((item) => ({ value: item.name, label: item.name }))}
        placeholder="选择数据包项..."
        disabled={!dataBagName}
      />
      <SwitchField
        name="destinationConfig.shouldEncryptSecrets"
        label="加密密钥"
        description="写入加密的数据包条目。请先将数据包密钥添加到连接中，并将同一密钥复制到读取该条目的每个节点。"
      />
    </Stack>
  );
}

export const VAULTS_SYNC_VIEWS: Record<
  | SecretSync.HCVault
  | SecretSync.OnePass
  | SecretSync.Keeper
  | SecretSync.ExternalInfisical
  | SecretSync.OVH
  | SecretSync.Chef,
  SyncView
> = {
  [SecretSync.HCVault]: {
    Destination: HCVaultDestination,
    defaults: { destinationConfig: { mount: "", path: "" } },
    destinationReview: (config) => [
      ["Secrets engine mount", config.mount],
      ["Path", config.path]
    ]
  },
  [SecretSync.OnePass]: {
    Destination: OnePassDestination,
    defaults: { destinationConfig: { vaultId: "", valueLabel: "" } },
    destinationReview: (config) => [
      ["Vault ID", config.vaultId],
      ["Value key", config.valueLabel || "value"]
    ]
  },
  [SecretSync.Keeper]: {
    Destination: KeeperDestination,
    defaults: { destinationConfig: { folderUid: "", folderName: "" } },
    destinationReview: (config) => [
      ...(config.folderName ? [["Shared folder", config.folderName] as const] : []),
      ["Shared folder UID", config.folderUid]
    ]
  },
  [SecretSync.ExternalInfisical]: {
    Destination: ExternalInfisicalDestination,
    defaults: { destinationConfig: { projectId: "", environment: "", secretPath: "/" } },
    destinationReview: (config) => [
      ["Project ID", config.projectId],
      ["Environment", config.environment],
      ["Secret path", config.secretPath]
    ]
  },
  [SecretSync.OVH]: {
    Destination: OvhDestination,
    defaults: { destinationConfig: { path: "" } },
    destinationReview: (config) => [["Path", config.path]]
  },
  [SecretSync.Chef]: {
    Destination: ChefDestination,
    defaults: {
      destinationConfig: { dataBagName: "", dataBagItemName: "", shouldEncryptSecrets: false }
    },
    destinationReview: (config) => [
      ["Data bag", config.dataBagName],
      ["Data bag item", config.dataBagItemName],
      ["Encrypt secrets", yesNo(config.shouldEncryptSecrets)]
    ]
  }
};

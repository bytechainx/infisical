import { SyncSwitchField } from "./SyncSwitchField";

export const AzureKeyVaultSyncOptions = () => (
  <SyncSwitchField
    name="syncOptions.enableVersioning"
    id="preserve-version"
    label="续期时启用版本控制"
    description="启用时，续期会在 Azure Key Vault 中同一名称下为现有证书添加新版本，使使用方自动使用最新版本。禁用时，将创建新证书并移除旧证书。"
    defaultChecked
  />
);

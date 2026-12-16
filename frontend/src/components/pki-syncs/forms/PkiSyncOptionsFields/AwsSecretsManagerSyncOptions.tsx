import { SyncSwitchField } from "./SyncSwitchField";

export const AwsSecretsManagerSyncOptions = () => (
  <SyncSwitchField
    name="syncOptions.preserveSecretOnRenewal"
    id="preserve-secret-on-renewal"
    label="续期时保留密钥"
    description="仅适用于证书续订。启用后，续订的证书将更新现有密钥，保留相同名称和 ARN，因此消费端无需更新。禁用后，将创建新密钥并移除旧密钥。"
    defaultChecked
  />
);

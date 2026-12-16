import { SyncSwitchField } from "./SyncSwitchField";

export const PreserveArnField = () => (
  <SyncSwitchField
    name="syncOptions.preserveArn"
    id="preserve-arn"
    label="续期时保留 ARN"
    description={
      <>
        启用时，续期会替换现有证书的内容并保持相同 ARN，从而使负载均衡器等使用方无需手动更新。禁用时，将创建新 ARN 并移除旧证书。
      </>
    }
    defaultChecked
  />
);

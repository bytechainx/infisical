import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

export const ChefSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续期时保留 Data Bag 项"
    description="仅适用于证书续订。启用后，续订的证书将更新现有的数据袋条目并保留相同名称，因此 Chef cookbook 和 recipe 无需更新。禁用后，将创建新条目并移除旧条目。"
  />
);

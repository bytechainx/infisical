import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

export const NetScalerSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于证书续订。启用后，续订的证书将更新现有的 certkey 对象，保留其名称和 vServer 绑定。禁用后，将创建新的 certkey 对象，旧证书将保留在 NetScaler 上。"
  />
);

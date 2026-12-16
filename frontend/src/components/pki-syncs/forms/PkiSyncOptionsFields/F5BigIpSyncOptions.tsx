import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

export const F5BigIpSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于证书续订。启用后，续订的证书将以相同名称替换现有证书，所有使用该证书的配置文件均可继续正常使用。禁用后，将以新名称上传，原证书将保留在 BIG-IP 上。"
  />
);

import { PreserveItemOnRenewalField } from "./PreserveItemOnRenewalField";

export const PaloAltoNetworksSyncOptions = () => (
  <PreserveItemOnRenewalField
    label="续订时保留证书"
    description="仅适用于续订。开启后，续订的证书将以相同名称替换现有证书对象，所有引用它的配置都将使用新证书。关闭后，同步将创建一个新的证书对象，并在同步配置了 SSL/TLS 服务配置文件时将其切换至新对象。如果允许删除证书，旧对象将被删除。"
  />
);

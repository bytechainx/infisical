import { DestinationPathField } from "./DestinationPathField";

export const LinuxServerPkiSyncFields = () => (
  <DestinationPathField
    label="目标目录"
    tooltip="服务器上写入证书文件的目录的绝对路径。该目录必须已存在。"
    placeholder="/etc/ssl/certs"
  />
);

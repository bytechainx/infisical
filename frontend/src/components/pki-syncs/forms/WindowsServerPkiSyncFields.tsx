import { DestinationPathField } from "./DestinationPathField";

export const WindowsServerPkiSyncFields = () => (
  <DestinationPathField
    label="目标目录"
    tooltip="写入证书文件的目录的 Windows 绝对路径（例如 C:\certs）。如果该目录不存在，将会自动创建。"
    placeholder="C:\certs"
  />
);

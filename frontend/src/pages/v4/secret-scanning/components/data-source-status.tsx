import type { ComponentPropsWithRef } from "react";
import { Badge } from "@infisical/cipher/ui/badge";
import { StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import { RESOURCE_DESCRIPTION_HELPER } from "@app/helpers/secretScanningV2";
import type { TSecretScanningDataSource } from "@app/hooks/api/secretScanningV2/types";

type StatusSize = "md" | "control-sm";

const StatusLabel = ({
  tone,
  icon,
  size,
  ...props
}: ComponentPropsWithRef<"span"> & {
  tone?: "ok" | "bad";
  icon: "alert" | "clock" | "check-c";
  size?: StatusSize;
}) =>
  size ? (
    <Badge
      {...props}
      tone={tone ?? "outline"}
      icon={icon}
      size={size}
      collapse={size === "control-sm"}
    />
  ) : (
    <StatusText {...props} tone={tone} icon={icon} />
  );

export const DataSourceStatus = ({
  dataSource,
  size
}: {
  dataSource: Pick<
    TSecretScanningDataSource,
    "type" | "isDisconnected" | "isScanNewCommitsEnabled"
  >;
  size?: StatusSize;
}) => {
  const resource = RESOURCE_DESCRIPTION_HELPER[dataSource.type];
  if (dataSource.isDisconnected)
    return (
      <Tooltip content="外部数据源已被移除，无法再进行扫描。请删除此数据源并重新连接。">
        <StatusLabel tone="bad" icon="alert" size={size} tabIndex={0}>
          已断开连接
        </StatusLabel>
      </Tooltip>
    );
  if (!dataSource.isScanNewCommitsEnabled)
    return (
      <Tooltip
        content={`自动扫描已禁用。当此数据源中的 ${resource.pluralNoun} 发生 ${resource.verb} 时，不会触发扫描。`}
      >
        <StatusLabel icon="clock" size={size} tabIndex={0}>
          已暂停
        </StatusLabel>
      </Tooltip>
    );
  return (
    <StatusLabel tone="ok" icon="check-c" size={size}>
      启用
    </StatusLabel>
  );
};

import { CircleCheckIcon, PauseIcon, UnplugIcon } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { RESOURCE_DESCRIPTION_HELPER } from "@app/helpers/secretScanningV2";
import { TSecretScanningDataSource } from "@app/hooks/api/secretScanningV2";

type Props = {
  dataSource: Pick<
    TSecretScanningDataSource,
    "type" | "isDisconnected" | "isScanNewCommitsEnabled"
  >;
};

export const DataSourceStatusBadge = ({ dataSource }: Props) => {
  const resourceDetails = RESOURCE_DESCRIPTION_HELPER[dataSource.type];

  if (dataSource.isDisconnected) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="danger">
            <UnplugIcon />
            已断开连接
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-sm">
          外部数据源已被移除，无法再进行扫描。请删除此数据源并重新连接。
        </TooltipContent>
      </Tooltip>
    );
  }

  if (!dataSource.isScanNewCommitsEnabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="neutral">
            <PauseIcon />
            已暂停
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-sm">
          自动扫描已禁用。以下情况下不会触发扫描： {resourceDetails.verb} 发生在{" "}
          {resourceDetails.pluralNoun} 在此数据源中。
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Badge variant="success">
      <CircleCheckIcon />
      启用
    </Badge>
  );
};

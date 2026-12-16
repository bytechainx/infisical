import { AlertTriangleIcon } from "lucide-react";

import {
  Badge,
  Detail,
  DetailGroupHeader,
  DetailLabel,
  DetailValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { SecretSync, TSecretSync } from "@app/hooks/api/secretSyncs";

import { AzureEntraIdScimSyncSourceSection } from "./AzureEntraIdScimSyncSourceSection";

type Props = {
  secretSync: TSecretSync;
};

const DefaultSecretSyncSourceSection = ({ secretSync }: Props) => {
  const { folder, environment, includeAllSubFolders } = secretSync;

  return (
    <>
      <DetailGroupHeader>
        来源
        {(!folder || !environment) && (
          <div className="ml-auto">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-block">
                  <Badge variant="danger">
                    <AlertTriangleIcon />
                    文件夹已删除
                  </Badge>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                此同步的源位置已被删除。请配置新的源或移除此同步。
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </DetailGroupHeader>
      <Detail>
        <DetailLabel>环境</DetailLabel>
        <DetailValue>{environment?.name}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>路径</DetailLabel>
        <DetailValue>{folder?.path}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>包含所有子文件夹</DetailLabel>
        <DetailValue>
          <Badge variant={includeAllSubFolders ? "success" : "neutral"}>
            {includeAllSubFolders ? "已启用" : "已禁用"}
          </Badge>
        </DetailValue>
      </Detail>
    </>
  );
};

export const SecretSyncSourceSection = ({ secretSync }: Props) => {
  switch (secretSync.destination) {
    case SecretSync.AzureEntraIdScim:
      return <AzureEntraIdScimSyncSourceSection secretSync={secretSync} />;
    default:
      return <DefaultSecretSyncSourceSection secretSync={secretSync} />;
  }
};

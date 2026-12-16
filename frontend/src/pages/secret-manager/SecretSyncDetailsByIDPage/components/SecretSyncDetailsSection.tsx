import { useMemo } from "react";
import { format } from "date-fns";
import { BanIcon, RefreshCwIcon } from "lucide-react";

import { SecretSyncStatusBadge } from "@app/components/secret-syncs";
import { Badge, Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { SecretSyncStatus, TSecretSync } from "@app/hooks/api/secretSyncs";

type Props = {
  secretSync: TSecretSync;
};

export const SecretSyncDetailsSection = ({ secretSync }: Props) => {
  const { syncStatus, lastSyncMessage, lastSyncedAt, isAutoSyncEnabled } = secretSync;

  const failureMessage = useMemo(() => {
    if (syncStatus === SecretSyncStatus.Failed) {
      if (lastSyncMessage)
        try {
          return JSON.stringify(JSON.parse(lastSyncMessage), null, 2);
        } catch {
          return lastSyncMessage;
        }

      return "An Unknown Error Occurred.";
    }
    return null;
  }, [syncStatus, lastSyncMessage]);

  return (
    <>
      {syncStatus && (
        <Detail>
          <DetailLabel>状态</DetailLabel>
          <DetailValue>
            <SecretSyncStatusBadge status={syncStatus} />
          </DetailValue>
        </Detail>
      )}
      <Detail>
        <DetailLabel>自动同步</DetailLabel>
        <DetailValue>
          {isAutoSyncEnabled ? (
            <Badge variant="info">
              <RefreshCwIcon />
              已启用
            </Badge>
          ) : (
            <Badge variant="neutral">
              <BanIcon />
              已禁用
            </Badge>
          )}
        </DetailValue>
      </Detail>
      {lastSyncedAt && (
        <Detail>
          <DetailLabel>上次同步</DetailLabel>
          <DetailValue>{format(new Date(lastSyncedAt), "yyyy-MM-dd, hh:mm aaa")}</DetailValue>
        </Detail>
      )}
      {syncStatus === SecretSyncStatus.Failed && failureMessage && (
        <Detail>
          <DetailLabel className="text-danger">上次同步错误</DetailLabel>
          <DetailValue>
            <p className="rounded-sm bg-surface-active p-2 text-xs break-words">{failureMessage}</p>
          </DetailValue>
        </Detail>
      )}
      {syncStatus === SecretSyncStatus.Succeeded && lastSyncMessage && (
        <Detail>
          <DetailLabel className="text-info">上次同步备注</DetailLabel>
          <DetailValue>
            <p className="rounded-sm bg-surface-active p-2 text-xs break-words">
              {lastSyncMessage}
            </p>
          </DetailValue>
        </Detail>
      )}
    </>
  );
};

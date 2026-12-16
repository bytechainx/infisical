import { useFetchServerStatus, useListAuditLogStreams } from "@app/hooks/api";

import { OrgAlertBanner } from "../OrgAlertBanner";

export const AuditLogBanner = () => {
  const { data: status, isLoading: isLoadingStatus } = useFetchServerStatus();
  const { data: streams, isLoading: isLoadingStreams } = useListAuditLogStreams();

  if (isLoadingStreams || isLoadingStatus || !streams) return null;

  if (status?.auditLogStorageDisabled && !streams.length) {
    return (
      <OrgAlertBanner
        text="注意：审计日志存储已禁用，但尚未配置任何审计日志流。"
        link="https://infisical.com/docs/documentation/platform/audit-log-streams/audit-log-streams"
      />
    );
  }

  return null;
};

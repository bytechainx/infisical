import { useFormContext } from "react-hook-form";

import { TSecretSyncForm } from "@app/components/secret-syncs/forms/schemas";
import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { ZabbixSyncScope } from "@app/hooks/api/appConnections/zabbix";
import { SecretSync } from "@app/hooks/api/secretSyncs";

const isTextMacro = (macroType: number) => macroType === 0;

export const ZabbixSyncReviewFields = () => {
  const { watch } = useFormContext<TSecretSyncForm & { destination: SecretSync.Zabbix }>();
  const scope = watch("destinationConfig.scope");
  const hostId = watch("destinationConfig.hostId");
  const hostName = watch("destinationConfig.hostName");
  const macroType = watch("destinationConfig.macroType");

  return (
    <>
      <Detail>
        <DetailLabel>范围</DetailLabel>
        <DetailValue>{scope}</DetailValue>
      </Detail>
      {scope === ZabbixSyncScope.Host && (
        <>
          <Detail>
            <DetailLabel>主机 ID</DetailLabel>
            <DetailValue>{hostId}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>主机名</DetailLabel>
            <DetailValue>{hostName}</DetailValue>
          </Detail>
        </>
      )}
      <Detail>
        <DetailLabel>宏类型</DetailLabel>
        <DetailValue>{isTextMacro(macroType) ? "文本" : "密钥"}</DetailValue>
      </Detail>
    </>
  );
};

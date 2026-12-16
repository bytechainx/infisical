import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { ZabbixSyncScope } from "@app/hooks/api/appConnections/zabbix";
import { TZabbixSync } from "@app/hooks/api/secretSyncs/types/zabbix-sync";

type Props = {
  secretSync: TZabbixSync;
};

const isTextMacro = (macroType: number) => macroType === 0;

export const ZabbixSyncDestinationSection = ({ secretSync }: Props) => {
  const {
    destinationConfig: { macroType }
  } = secretSync;

  return (
    <>
      {secretSync.destinationConfig.scope === ZabbixSyncScope.Host && (
        <>
          <Detail>
            <DetailLabel>主机名</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.hostName}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>主机 ID</DetailLabel>
            <DetailValue>{secretSync.destinationConfig.hostId}</DetailValue>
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

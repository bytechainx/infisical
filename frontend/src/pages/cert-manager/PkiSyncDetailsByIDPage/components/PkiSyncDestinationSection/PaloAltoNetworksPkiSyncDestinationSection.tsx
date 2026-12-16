import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { getPaloAltoNetworksProfileLabel } from "@app/helpers/pkiSyncs";
import { PkiSync } from "@app/hooks/api/pkiSyncs";
import {
  TPaloAltoNetworksPkiSync,
  TPaloAltoNetworksSslTlsProfilePkiSync
} from "@app/hooks/api/pkiSyncs/types/palo-alto-networks-sync";

type Props = {
  pkiSync: TPaloAltoNetworksPkiSync | TPaloAltoNetworksSslTlsProfilePkiSync;
};

export const PaloAltoNetworksPkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const { template, pushToDevices } = pkiSync.destinationConfig;
  const { sslTlsServiceProfileName, sslTlsServiceProfileVsys } =
    pkiSync.destination === PkiSync.PaloAltoNetworksSslTlsProfile ? pkiSync.destinationConfig : {};

  return (
    <>
      <Detail>
        <DetailLabel>设备类型</DetailLabel>
        <DetailValue>{template ? "Panorama" : "防火墙"}</DetailValue>
      </Detail>
      {template && (
        <>
          <Detail>
            <DetailLabel>模板</DetailLabel>
            <DetailValue>{template}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>推送至设备</DetailLabel>
            <DetailValue>{pushToDevices ? "已启用" : "已禁用"}</DetailValue>
          </Detail>
        </>
      )}
      {sslTlsServiceProfileName && (
        <Detail>
          <DetailLabel>SSL/TLS 服务配置文件</DetailLabel>
          <DetailValue>
            {getPaloAltoNetworksProfileLabel({
              name: sslTlsServiceProfileName,
              vsys: sslTlsServiceProfileVsys
            })}
          </DetailValue>
        </Detail>
      )}
    </>
  );
};

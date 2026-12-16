import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { F5BigIpProfileType, TF5BigIpPkiSync } from "@app/hooks/api/pkiSyncs/types/f5-big-ip-sync";

const PROFILE_TYPE_LABELS: Record<F5BigIpProfileType, string> = {
  [F5BigIpProfileType.None]: "None",
  [F5BigIpProfileType.ClientSsl]: "Client SSL Profile",
  [F5BigIpProfileType.ServerSsl]: "Server SSL Profile"
};

type Props = {
  pkiSync: TF5BigIpPkiSync;
};

export const F5BigIpPkiSyncDestinationSection = ({ pkiSync }: Props) => {
  const { partition, profileType, profileName, createProfileIfMissing, parentProfile } =
    pkiSync.destinationConfig;
  const resolvedProfileType = profileType ?? F5BigIpProfileType.None;
  const hasProfileBinding = resolvedProfileType !== F5BigIpProfileType.None;

  return (
    <>
      <Detail>
        <DetailLabel>分区</DetailLabel>
        <DetailValue>{partition || "通用"}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>配置文件绑定</DetailLabel>
        <DetailValue>{PROFILE_TYPE_LABELS[resolvedProfileType]}</DetailValue>
      </Detail>
      {hasProfileBinding && profileName ? (
        <Detail>
          <DetailLabel>
            {resolvedProfileType === F5BigIpProfileType.ServerSsl
              ? "服务器 SSL 配置文件名称"
              : "客户端 SSL 配置文件名称"}
          </DetailLabel>
          <DetailValue>{profileName}</DetailValue>
        </Detail>
      ) : null}
      {hasProfileBinding && createProfileIfMissing ? (
        <Detail>
          <DetailLabel>如果不存在则创建配置文件</DetailLabel>
          <DetailValue>是</DetailValue>
        </Detail>
      ) : null}
      {hasProfileBinding && createProfileIfMissing && parentProfile ? (
        <Detail>
          <DetailLabel>父级配置文件</DetailLabel>
          <DetailValue>{parentProfile}</DetailValue>
        </Detail>
      ) : null}
    </>
  );
};

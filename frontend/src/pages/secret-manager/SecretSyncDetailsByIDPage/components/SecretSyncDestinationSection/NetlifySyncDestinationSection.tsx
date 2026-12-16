import { Detail, DetailLabel, DetailValue } from "@app/components/v3";
import { TNetlifySync } from "@app/hooks/api/secretSyncs/types/netlify-sync";

type Props = {
  secretSync: TNetlifySync;
};

export const NetlifySyncDestinationSection = ({ secretSync }: Props) => {
  const { destinationConfig } = secretSync;

  return (
    <>
      <Detail>
        <DetailLabel>账户</DetailLabel>
        <DetailValue>{destinationConfig.accountName || destinationConfig.accountId}</DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>站点</DetailLabel>
        <DetailValue>
          {destinationConfig.siteName || destinationConfig.siteId || "无"}
        </DetailValue>
      </Detail>
      <Detail>
        <DetailLabel>上下文</DetailLabel>
        <DetailValue>{destinationConfig.context || "无"}</DetailValue>
      </Detail>
    </>
  );
};

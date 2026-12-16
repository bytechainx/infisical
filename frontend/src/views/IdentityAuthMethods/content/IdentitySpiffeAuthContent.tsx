import { BanIcon, EyeIcon } from "lucide-react";

import {
  Badge,
  DetailGroup,
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageLoader,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useGetIdentitySpiffeAuth } from "@app/hooks/api";
import { SpiffeTrustBundleProfile } from "@app/hooks/api/identities/enums";

import { IdentityAuthAccessTokenFields, IdentityAuthFieldDisplay } from "../helpers";
import { ViewAuthMethodProps } from "../types";

const PROFILE_DISPLAY_MAP: Record<string, string> = {
  [SpiffeTrustBundleProfile.STATIC]: "Static",
  [SpiffeTrustBundleProfile.HTTPS_WEB_BUNDLE]: "HTTPS Web Bundle"
};

export const IdentitySpiffeAuthContent = ({ identityId }: ViewAuthMethodProps) => {
  const { data, isPending } = useGetIdentitySpiffeAuth(identityId);

  if (isPending) {
    return <PageLoader />;
  }

  if (!data) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BanIcon />
          </EmptyMedia>
          <EmptyTitle>未找到与此身份关联的 SPIFFE Auth。</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  const { trustBundleDistribution: dist } = data;

  return (
    <DetailGroup className="grid grid-cols-2 gap-x-6 gap-y-5">
      <IdentityAuthFieldDisplay className="col-span-2" label="信任域">
        {data.trustDomain}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="允许的 SPIFFE ID">
        {data.allowedSpiffeIds
          ?.split(",")
          .map((id) => id.trim())
          .join(", ")}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay className="col-span-2" label="允许的受众">
        {data.allowedAudiences
          ?.split(",")
          .map((aud) => aud.trim())
          .join(", ")}
      </IdentityAuthFieldDisplay>
      <IdentityAuthFieldDisplay label="信任包配置文件">
        {PROFILE_DISPLAY_MAP[dist.profile] || dist.profile}
      </IdentityAuthFieldDisplay>
      {dist.profile === SpiffeTrustBundleProfile.STATIC ? (
        <IdentityAuthFieldDisplay className="col-span-2" label="CA Bundle JWKS">
          {dist.bundle && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="neutral">
                  <EyeIcon />
                  显示
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xl p-2">
                <pre className="rounded-sm bg-container p-2 break-words whitespace-pre-wrap">
                  {dist.bundle}
                </pre>
              </TooltipContent>
            </Tooltip>
          )}
        </IdentityAuthFieldDisplay>
      ) : (
        <>
          <IdentityAuthFieldDisplay className="col-span-2" label="Bundle 端点 URL">
            {dist.endpointUrl}
          </IdentityAuthFieldDisplay>
          <IdentityAuthFieldDisplay className="col-span-2" label="根 CA 证书">
            {dist.caCert && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="neutral">
                    <EyeIcon />
                    显示
                  </Badge>
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-xl p-2">
                  <p className="rounded-sm bg-container p-2 break-words">{dist.caCert}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </IdentityAuthFieldDisplay>
          <IdentityAuthFieldDisplay label="上次刷新时间">
            {dist.cachedBundleLastRefreshedAt
              ? new Date(dist.cachedBundleLastRefreshedAt).toLocaleString()
              : null}
          </IdentityAuthFieldDisplay>
          <IdentityAuthFieldDisplay label="Bundle 刷新提示（秒）">
            {dist.refreshHintSeconds}
          </IdentityAuthFieldDisplay>
        </>
      )}
      <IdentityAuthAccessTokenFields
        accessTokenTTL={data.accessTokenTTL}
        accessTokenMaxTTL={data.accessTokenMaxTTL}
        accessTokenNumUsesLimit={data.accessTokenNumUsesLimit}
        accessTokenTrustedIps={data.accessTokenTrustedIps}
      />
    </DetailGroup>
  );
};

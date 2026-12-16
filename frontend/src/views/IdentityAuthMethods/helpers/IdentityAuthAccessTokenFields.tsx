import { describeDurationSeconds } from "@app/helpers/datetime";

import { IdentityAuthFieldDisplay } from "./IdentityAuthFieldDisplay";

// A TTL of 0 falls back to the max TTL, or to the instance's token age limit when there is no max.
const ttlLabel = (ttl: number, maxTtl: number) => {
  if (ttl > 0) return describeDurationSeconds(ttl).label;
  return maxTtl > 0 ? "Uses max TTL" : "Instance maximum";
};

type Props = {
  accessTokenTTL: number;
  accessTokenMaxTTL: number;
  accessTokenNumUsesLimit: number;
  accessTokenTrustedIps: { ipAddress: string }[];
  /** Universal Auth only — when > 0, the TTL / Max TTL fields are replaced by the period. */
  accessTokenPeriod?: number;
};

/**
 * Shared read-only display for the access-token fields every identity auth method exposes:
 * TTL, Max TTL, Max Number of Uses, and Trusted IPs. Universal Auth passes `accessTokenPeriod`
 * so the TTL / Max TTL pair is swapped for the period when one is set.
 */
export const IdentityAuthAccessTokenFields = ({
  accessTokenTTL,
  accessTokenMaxTTL,
  accessTokenNumUsesLimit,
  accessTokenTrustedIps,
  accessTokenPeriod
}: Props) => (
  <>
    {accessTokenPeriod !== undefined && Number(accessTokenPeriod) > 0 ? (
      <IdentityAuthFieldDisplay label="访问令牌有效期">
        {describeDurationSeconds(Number(accessTokenPeriod)).label}
      </IdentityAuthFieldDisplay>
    ) : (
      <>
        <IdentityAuthFieldDisplay label="访问令牌有效期">
          {ttlLabel(accessTokenTTL, accessTokenMaxTTL)}
        </IdentityAuthFieldDisplay>
        <IdentityAuthFieldDisplay label="访问令牌最长有效期">
          {accessTokenMaxTTL > 0 ? describeDurationSeconds(accessTokenMaxTTL).label : "无上限"}
        </IdentityAuthFieldDisplay>
      </>
    )}
    <IdentityAuthFieldDisplay label="访问令牌最大使用次数">
      {accessTokenNumUsesLimit}
    </IdentityAuthFieldDisplay>
    <IdentityAuthFieldDisplay label="访问令牌可信 IP">
      {accessTokenTrustedIps.map((ip) => ip.ipAddress).join(", ")}
    </IdentityAuthFieldDisplay>
  </>
);

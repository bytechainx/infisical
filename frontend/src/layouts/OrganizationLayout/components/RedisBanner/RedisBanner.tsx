import { OrgAlertBanner } from "../OrgAlertBanner";

export const RedisBanner = () => {
  return (
    <OrgAlertBanner
      text="注意：新版 Infisical 现在需要 Redis 才能使用完整功能。"
      link="https://infisical.com/docs/self-hosting/configuration/requirements#redis"
    />
  );
};

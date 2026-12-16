import { OrgAlertBanner } from "../OrgAlertBanner";

export const SmtpBanner = () => {
  return (
    <OrgAlertBanner
      text="注意：此实例尚未配置 SMTP。"
      link="https://infisical.com/docs/self-hosting/configuration/envars#email-service"
    />
  );
};

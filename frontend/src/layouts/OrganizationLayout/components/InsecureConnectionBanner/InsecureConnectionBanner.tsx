import { OrgAlertBanner } from "../OrgAlertBanner";

export const InsecureConnectionBanner = () => {
  return (
    <OrgAlertBanner
      text="您与此 Infisical 实例的连接未通过 HTTPS 加密保护。部分功能可能无法正常运行。"
    />
  );
};

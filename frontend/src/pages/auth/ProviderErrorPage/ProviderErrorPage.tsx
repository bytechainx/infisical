import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, LogInIcon, UserXIcon } from "lucide-react";

import { Button } from "@app/components/v3";
import { ErrorPageFrame, useErrorPageTimestamp } from "@app/pages/public/ErrorPage/components";

export const LoginProviderErrorPage = () => {
  const occurredAt = useErrorPageTimestamp();

  return (
    <ErrorPageFrame
      pageTitle="Login Failed"
      badgeIcon={<UserXIcon />}
      badgeText="登录失败"
      heading="无法为您登录。"
      description="您的登录提供商未完成登录流程。请返回登录页面重试。"
      actions={
        <Button variant="project" asChild>
          <Link to="/login">
            <ArrowLeftIcon />
            返回登录
          </Link>
        </Button>
      }
      statusRows={[
        {
          icon: <LogInIcon />,
          label: "登录提供商",
          state: "Not completed",
          tone: "warning"
        }
      ]}
      monoRows={[
        ["route", window.location.pathname],
        ["time", occurredAt]
      ]}
      report={[
        `route: ${window.location.pathname}`,
        "error: Sign-in provider did not complete the login",
        `time: ${occurredAt}`
      ].join("\n")}
    />
  );
};

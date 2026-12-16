import { Link } from "@tanstack/react-router";
import { AxiosError } from "axios";
import { ArrowLeftIcon, HouseIcon, LockIcon, ShieldXIcon } from "lucide-react";

import { Button } from "@app/components/v3";

import { ErrorPageFrame, useErrorPageTimestamp } from "../ErrorPage/components";

type Props = {
  // The 403 originates from an Axios request, so forward the error to preserve the backend
  // request ID and response detail for support/log correlation. Optional so the page still
  // renders when no error is supplied.
  error?: unknown;
};

export const ForbiddenPage = ({ error }: Props = {}) => {
  const occurredAt = useErrorPageTimestamp();

  const isAxios = error instanceof AxiosError;

  const reqId =
    isAxios && typeof error.response?.data?.reqId === "string"
      ? error.response.data.reqId
      : undefined;

  const responseData =
    isAxios && error.response?.data ? JSON.stringify(error.response.data, null, 2) : null;

  const monoRows: [string, string][] = [
    ...(reqId ? ([["request", reqId]] as [string, string][]) : []),
    ["route", window.location.pathname],
    ["time", occurredAt]
  ];

  const report = [
    `route: ${window.location.pathname}`,
    "error: 403 Access Denied",
    reqId ? `request: ${reqId}` : null,
    `time: ${occurredAt}`,
    responseData ? `response: ${responseData}` : null
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <ErrorPageFrame
      pageTitle="Access Denied"
      badgeIcon={<LockIcon />}
      badgeText="403 · 拒绝访问"
      heading={
        <>
          您遇到了一堵墙。
          <br />
          <span className="text-2xl">您的密钥就在墙后。</span>
        </>
      }
      description={
        <>
          您没有权限查看此页面。请联系您的管理员，或返回首页。
        </>
      }
      actions={
        <>
          <Button variant="project" asChild>
            <Link to="/">
              <HouseIcon />
              返回首页
            </Link>
          </Button>
          <Button variant="outline" onClick={() => window.history.back()}>
            <ArrowLeftIcon />
            返回
          </Button>
        </>
      }
      statusRows={[
        {
          icon: <ShieldXIcon />,
          label: "访问",
          state: "Denied (403)",
          tone: "warning"
        }
      ]}
      monoRows={monoRows}
      report={report}
    />
  );
};

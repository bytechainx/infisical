import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, CompassIcon, HouseIcon, MapPinOffIcon } from "lucide-react";

import { Button } from "@app/components/v3";

import { ErrorPageFrame, useErrorPageTimestamp } from "../ErrorPage/components";

export const NotFoundPage = () => {
  const occurredAt = useErrorPageTimestamp();

  const monoRows: [string, string][] = [
    ["route", window.location.pathname],
    ["time", occurredAt]
  ];

  const report = [
    `route: ${window.location.pathname}`,
    "error: 404 Not Found",
    `time: ${occurredAt}`
  ].join("\n");

  return (
    <ErrorPageFrame
      pageTitle="Page Not Found"
      badgeIcon={<CompassIcon />}
      badgeText="404 · 未找到"
      heading={
        <>
          有些内容是刻意隐藏的。
          <br />
          <span className="text-2xl">此页面不在其中。</span>
        </>
      }
      description={
        <>
          找不到您要访问的页面。该页面可能已移动，或链接已失效。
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
          icon: <MapPinOffIcon />,
          label: "此页面",
          state: "Not found",
          tone: "warning"
        }
      ]}
      monoRows={monoRows}
      report={report}
    />
  );
};

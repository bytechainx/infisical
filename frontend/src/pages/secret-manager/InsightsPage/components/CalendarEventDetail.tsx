import { Link, useParams } from "@tanstack/react-router";
import { format, formatDistanceToNow } from "date-fns";
import { BanIcon, BellIcon, ExternalLink, RefreshCwIcon, XIcon } from "lucide-react";

import {
  Badge,
  Button,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Separator
} from "@app/components/v3";

import { CalendarEvent } from "./types";

const RotationStatusBadge = ({
  status,
  nextRotationAt,
  isAutoRotationEnabled
}: {
  status: string | null;
  nextRotationAt: string | null;
  isAutoRotationEnabled: boolean;
}) => {
  if (status === "failed") {
    return (
      <Badge variant="danger">
        <XIcon />
        轮换失败
      </Badge>
    );
  }

  if (!isAutoRotationEnabled) {
    return (
      <Badge variant="neutral">
        <BanIcon />
        已禁用自动轮换
      </Badge>
    );
  }

  if (!nextRotationAt) {
    return <Badge variant="info">启用</Badge>;
  }

  const daysToRotation = (new Date(nextRotationAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24);

  return (
    <Badge variant={daysToRotation >= 7 ? "info" : "warning"} className="capitalize">
      <RefreshCwIcon />
      {daysToRotation < 0
        ? "轮换中"
        : `轮换 ${formatDistanceToNow(new Date(nextRotationAt), { addSuffix: true })}`}
    </Badge>
  );
};

const getDateString = (event: CalendarEvent): string => {
  if (event.type === "rotation") {
    if (!event.data.nextRotationAt) return "N/A";
    return format(new Date(event.data.nextRotationAt), "MMM d, yyyy 'at' h:mm a");
  }
  return format(new Date(event.data.nextReminderDate), "MMM d, yyyy");
};

export const CalendarEventDetail = ({ event }: { event: CalendarEvent }) => {
  const { orgId, projectId } = useParams({
    strict: false,
    select: (p) => ({
      orgId: (p as Record<string, string>).orgId,
      projectId: (p as Record<string, string>).projectId
    })
  });

  const isRotation = event.type === "rotation";
  const title = isRotation ? event.data.name : event.data.secretKey;
  const dateStr = getDateString(event);
  const { environment, secretPath } = event.data;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="truncate text-sm font-normal">{title}</h3>
        <Badge variant={isRotation ? "info" : "warning"}>
          {isRotation ? <RefreshCwIcon /> : <BellIcon />}
          {isRotation ? "轮换" : "提醒"}
        </Badge>
      </div>
      <Separator />
      <DetailGroup>
        <Detail>
          <DetailLabel>日期</DetailLabel>
          <DetailValue>{dateStr}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>环境</DetailLabel>
          <DetailValue>{environment}</DetailValue>
        </Detail>
        <Detail>
          <DetailLabel>路径</DetailLabel>
          <DetailValue>{secretPath}</DetailValue>
        </Detail>

        {isRotation && (
          <>
            <Detail>
              <DetailLabel>间隔</DetailLabel>
              <DetailValue>
                每 {event.data.rotationInterval} 天
                {event.data.rotationInterval !== 1 ? "s" : ""}
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>状态</DetailLabel>
              <DetailValue>
                <RotationStatusBadge
                  status={event.data.rotationStatus}
                  nextRotationAt={event.data.nextRotationAt}
                  isAutoRotationEnabled={event.data.isAutoRotationEnabled}
                />
              </DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>密钥</DetailLabel>
              <DetailValue>
                {event.data.secretKeys.map((key) => <p key={key}>{key}</p>) || "—"}
              </DetailValue>
            </Detail>
          </>
        )}

        {!isRotation && (
          <>
            {event.data.message && (
              <Detail>
                <DetailLabel>消息</DetailLabel>
                <DetailValue>{event.data.message}</DetailValue>
              </Detail>
            )}
            {event.data.repeatDays && (
              <Detail>
                <DetailLabel>重复</DetailLabel>
                <DetailValue>
                  每 {event.data.repeatDays} 天
                  {event.data.repeatDays !== 1 ? "s" : ""}
                </DetailValue>
              </Detail>
            )}
          </>
        )}
      </DetailGroup>

      <Button asChild variant="project" size="sm" isFullWidth>
        <Link
          to="/organizations/$orgId/projects/secret-management/$projectId/overview"
          params={{ orgId: orgId!, projectId: projectId! }}
          search={{
            secretPath,
            search: title,
            environments: [environment],
            filterBy: isRotation ? "rotation" : "secret"
          }}
        >
          <ExternalLink />
          在概览中查看
        </Link>
      </Button>
    </div>
  );
};

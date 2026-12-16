import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Detail, DetailGroup, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import { EventCalendar, type EventCalendarEvent } from "@infisical/cipher/ui/event-calendar";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Meta } from "@infisical/cipher/ui/text";
import { Link } from "@tanstack/react-router";
import { format, formatDistanceToNow } from "date-fns";

import type { TCalendarReminder, TCalendarRotation } from "@app/hooks/api/secretInsights/types";

import { errorMessage } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { overviewLink } from "./insights.utils";

type CalendarItem =
  | { type: "rotation"; data: TCalendarRotation }
  | { type: "reminder"; data: TCalendarReminder };

const CATEGORIES = [
  { label: "轮换", tone: "info" as const },
  { label: "提醒", tone: "warn" as const }
];

const everyDays = (days: number) => `Every ${days} day${days === 1 ? "" : "s"}`;

const RotationStatus = ({ rotation }: { rotation: TCalendarRotation }) => {
  if (rotation.rotationStatus === "failed")
    return (
      <Badge tone="bad" icon="x">
        轮换失败
      </Badge>
    );
  if (!rotation.isAutoRotationEnabled) return <Badge tone="soft">已禁用自动轮换</Badge>;
  if (!rotation.nextRotationAt) return <Badge tone="info">启用</Badge>;
  const days = (new Date(rotation.nextRotationAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return (
    <Badge tone={days >= 7 ? "info" : "warn"} icon="sync">
      {days < 0
        ? "轮换中"
        : `轮换 ${formatDistanceToNow(new Date(rotation.nextRotationAt), { addSuffix: true })}`}
    </Badge>
  );
};

const eventTitle = (item: CalendarItem) =>
  item.type === "rotation" ? item.data.name : item.data.secretKey;

const eventDate = (item: CalendarItem) => {
  if (item.type === "reminder") return format(new Date(item.data.nextReminderDate), "MMM d, yyyy");
  return item.data.nextRotationAt
    ? format(new Date(item.data.nextRotationAt), "MMM d, yyyy 'at' h:mm a")
    : "Not scheduled";
};

const RotationDetails = ({ rotation }: { rotation: TCalendarRotation }) => (
  <>
    <Detail>
      <DetailLabel>间隔</DetailLabel>
      <DetailValue>{everyDays(rotation.rotationInterval)}</DetailValue>
    </Detail>
    <Detail>
      <DetailLabel>状态</DetailLabel>
      <DetailValue>
        <RotationStatus rotation={rotation} />
      </DetailValue>
    </Detail>
    <Detail>
      <DetailLabel>密钥</DetailLabel>
      <DetailValue>
        <Stack gap={4}>
          {rotation.secretKeys.map((key) => (
            <Meta key={key} mono>
              {key}
            </Meta>
          ))}
        </Stack>
      </DetailValue>
    </Detail>
  </>
);

const ReminderDetails = ({ reminder }: { reminder: TCalendarReminder }) => (
  <>
    {reminder.message && (
      <Detail>
        <DetailLabel>消息</DetailLabel>
        <DetailValue>{reminder.message}</DetailValue>
      </Detail>
    )}
    {reminder.repeatDays && (
      <Detail>
        <DetailLabel>重复</DetailLabel>
        <DetailValue>{everyDays(reminder.repeatDays)}</DetailValue>
      </Detail>
    )}
  </>
);

const EventSheet = ({
  orgId,
  projectId,
  item,
  onClose
}: {
  orgId: string;
  projectId: string;
  item: CalendarItem | null;
  onClose: () => void;
}) => {
  const isRotation = item?.type === "rotation";
  const title = item && eventTitle(item);

  return (
    <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="sm">
        {item && (
          <>
            <SheetHeader>
              <SheetTitle>
                <Inline gap={8} align="center" wrap={false}>
                  <span>{title}</span>
                  <Badge tone={isRotation ? "info" : "warn"} icon={isRotation ? "sync" : "bell"}>
                    {isRotation ? "轮换" : "提醒"}
                  </Badge>
                </Inline>
              </SheetTitle>
            </SheetHeader>
            <SheetBody>
              <DetailGroup>
                <Detail>
                  <DetailLabel>日期</DetailLabel>
                  <DetailValue>{eventDate(item)}</DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>环境</DetailLabel>
                  <DetailValue>{item.data.environment}</DetailValue>
                </Detail>
                <Detail>
                  <DetailLabel>路径</DetailLabel>
                  <DetailValue>
                    <Meta mono>{item.data.secretPath}</Meta>
                  </DetailValue>
                </Detail>
                {item.type === "rotation" ? (
                  <RotationDetails rotation={item.data} />
                ) : (
                  <ReminderDetails reminder={item.data} />
                )}
              </DetailGroup>
            </SheetBody>
            <SheetFooter>
              <Button asChild variant="primary" icon="external">
                <Link
                  {...overviewLink(orgId, projectId, {
                    secretPath: item.data.secretPath,
                    search: title ?? "",
                    environments: [item.data.environment],
                    filterBy: isRotation ? "rotation" : "secret"
                  })}
                >
                  在概览中查看
                </Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

export const CalendarCard = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState<CalendarItem | null>(null);
  const { data, isPending, error } = useV4Adapter("secretInsights").useCalendar({
    projectId,
    month: month.getMonth() + 1,
    year: month.getFullYear()
  });

  const items = new Map<string, CalendarItem>();
  const events: EventCalendarEvent[] = [];
  (data?.rotations ?? []).forEach((rotation) => {
    if (!rotation.nextRotationAt) return;
    const id = `rotation-${rotation.id}`;
    items.set(id, { type: "rotation", data: rotation });
    events.push({
      id,
      date: new Date(rotation.nextRotationAt),
      label: rotation.name,
      tone: "info",
      category: "Rotation"
    });
  });
  (data?.reminders ?? []).forEach((reminder) => {
    const id = `reminder-${reminder.id}`;
    items.set(id, { type: "reminder", data: reminder });
    events.push({
      id,
      date: new Date(reminder.nextReminderDate),
      label: reminder.secretKey,
      tone: "warn",
      category: "Reminder"
    });
  });

  return (
    <Card title="轮换与提醒日历">
      <Stack gap={16}>
        {Boolean(error) && (
          <Alert tone="bad" title="无法加载本月的轮换与提醒">
            {errorMessage(error) ?? "请稍后再试。"}
          </Alert>
        )}
        <EventCalendar
          aria-label="轮换与提醒"
          events={events}
          month={month}
          onMonthChange={setMonth}
          categories={CATEGORIES}
          loading={isPending}
          onEventSelect={(event) => setSelected(items.get(event.id) ?? null)}
        />
      </Stack>
      <EventSheet
        orgId={orgId}
        projectId={projectId}
        item={selected}
        onClose={() => setSelected(null)}
      />
    </Card>
  );
};

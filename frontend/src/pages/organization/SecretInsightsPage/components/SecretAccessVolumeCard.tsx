import { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { ActivityIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from "@app/components/v3";
import { TOrgSecretAccessVolume } from "@app/hooks/api";
import { LineChart } from "@app/pages/secret-manager/InsightsPage/components/LineChart";

export const SecretAccessVolumeCard = ({ data }: { data: TOrgSecretAccessVolume }) => {
  const chartData = useMemo(
    () =>
      data.days.map((day) => ({
        label: format(parseISO(day.date), "EEE"),
        value: day.total
      })),
    [data.days]
  );

  const peak = useMemo(() => {
    if (data.days.length === 0) return null;
    return data.days.reduce((max, day) => (day.total > max.total ? day : max));
  }, [data.days]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>密钥访问量</CardTitle>
        <CardDescription>过去 7 天内所有项目的密钥读取请求。</CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 && (
          <Empty frame="dashed" className="hover:bg-container">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ActivityIcon />
              </EmptyMedia>
              <EmptyTitle>过去 7 天内无密钥读取记录</EmptyTitle>
              <EmptyDescription>
                此处按天统计您所有项目中密钥的读取次数。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {chartData.length > 0 && (
          <div className="flex flex-col gap-4">
            <LineChart
              data={chartData}
              valueLabel="Reads"
              gradientId="org-access-volume"
              height={240}
            />
            {peak && peak.total > 0 && (
              <span className="text-xs text-accent">
                峰值： {peak.total.toLocaleString()} 的读取权限{" "}
                {format(parseISO(peak.date), "EEE, MMM d")}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

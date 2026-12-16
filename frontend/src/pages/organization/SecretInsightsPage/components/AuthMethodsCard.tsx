import { useMemo } from "react";
import { FingerprintIcon, TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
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
import { IdentityAuthMethod, identityAuthToNameMap, TOrgAuthMethodUsage } from "@app/hooks/api";

import { CHART_COLORS } from "./chartColors";

type Segment = {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
};

const humanizeAuthMethod = (authMethod: string) =>
  identityAuthToNameMap[authMethod as IdentityAuthMethod] ??
  authMethod
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export const AuthMethodsCard = ({ data }: { data: TOrgAuthMethodUsage }) => {
  const segments = useMemo<Segment[]>(() => {
    if (data.totalFetches === 0) return [];

    return [...data.methods]
      .sort((a, b) => b.count - a.count)
      .map((method, index) => ({
        key: method.authMethod,
        label: humanizeAuthMethod(method.authMethod),
        count: method.count,
        pct: (method.count / data.totalFetches) * 100,
        color: CHART_COLORS[index % CHART_COLORS.length]
      }));
  }, [data]);

  const staticTokenPct = useMemo(() => {
    if (data.totalFetches === 0) return 0;
    const staticTokenCount =
      data.methods.find((method) => method.authMethod === IdentityAuthMethod.TOKEN_AUTH)?.count ??
      0;
    return (staticTokenCount / data.totalFetches) * 100;
  }, [data]);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>用于获取密钥的身份验证方式</CardTitle>
        <CardDescription>
          过去 7 天内按机器身份认证方式划分的已认证获取占比。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {segments.length === 0 && (
          <Empty frame="dashed" className="hover:bg-container">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FingerprintIcon />
              </EmptyMedia>
              <EmptyTitle>过去 7 天内无密钥获取记录</EmptyTitle>
              <EmptyDescription>
                机器身份读取密钥后，其身份验证方式将显示在此处。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {segments.length > 0 && (
          <div className="flex flex-col gap-5">
            <div className="flex h-2.5 w-full gap-px overflow-hidden rounded-full">
              {segments.map((segment) => (
                <div
                  key={segment.key}
                  className="min-w-[3px]"
                  style={{ width: `${segment.pct}%`, backgroundColor: segment.color }}
                />
              ))}
            </div>
            <div className="flex flex-col">
              {segments.map((segment, index) => (
                <div
                  key={segment.key}
                  className={`flex items-center gap-3 py-2 ${
                    index < segments.length - 1 ? "border-b border-border" : ""
                  }`}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="flex-1 text-sm">{segment.label}</span>
                  <span className="text-sm text-muted">
                    {segment.count.toLocaleString()} {segment.count === 1 ? "获取" : "获取"}
                  </span>
                  <span className="min-w-[48px] text-right text-sm font-medium">
                    {Math.round(segment.pct)}%
                  </span>
                </div>
              ))}
            </div>
            {staticTokenPct > 0 && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertDescription>
                  {Math.round(staticTokenPct)}% 的获取请求仍在使用静态令牌。请将这些身份迁移至工作负载身份验证方式，以消除长期凭证。
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

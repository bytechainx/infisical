import { Card } from "@infisical/cipher/ui/card";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { ShareBar } from "@infisical/cipher/ui/share-bar";
import { Skeleton } from "@infisical/cipher/ui/skeleton";

import { errorMessage } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

const formatRequests = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "request" : "requests"}`;

export const AuthMethodCard = ({ projectId }: { projectId: string }) => {
  const { data, isPending, error } = useV4Adapter("secretInsights").useAuthMethodDistribution({
    projectId,
    days: 30
  });
  const methods = data?.methods ?? [];

  let body;
  if (isPending) body = <Skeleton height={160} />;
  else if (error)
    body = (
      <EmptyState
        size="sm"
        icon="alert-c"
        title="无法加载身份验证方法"
        description={errorMessage(error) ?? "请稍后再试。"}
      />
    );
  else if (methods.length === 0)
    body = <EmptyState size="sm" icon="key" title="过去 30 天内无密钥读取记录" />;
  else
    body = (
      <ShareBar
        label="身份验证方式"
        format={formatRequests}
        items={[...methods]
          .sort((a, b) => b.count - a.count)
          .map((method) => ({
            id: method.method,
            label: method.method,
            value: method.count
          }))}
      />
    );

  return (
    <Card title="身份验证方式" description="过去 30 天">
      {body}
    </Card>
  );
};

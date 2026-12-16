import { AlertTriangleIcon, LockIcon } from "lucide-react";

import {
  SecretValueTrackingPrompt,
  useOrgSecretValueTracking
} from "@app/components/secrets/SecretValueTrackingGate";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Skeleton
} from "@app/components/v3";
import { OrgPermissionSubjects, useOrganization, useOrgPermission } from "@app/context";
import { OrgPermissionSecretsManagementInsightsActions } from "@app/context/OrgPermissionContext/types";
import { useGetOrgSecretsDuplication } from "@app/hooks/api/secretInsights";

import { DuplicateGroupList } from "./DuplicateGroupList";

export const DuplicatedSecretsCard = () => {
  const { currentOrg } = useOrganization();
  const orgId = currentOrg.id;
  const { permission } = useOrgPermission();

  const canSearchAllValues = permission.can(
    OrgPermissionSecretsManagementInsightsActions.SearchAllSecretValues,
    OrgPermissionSubjects.SecretsManagementInsights
  );

  const tracking = useOrgSecretValueTracking({ orgId, enabled: canSearchAllValues });

  const { data, isPending, isError } = useGetOrgSecretsDuplication(orgId, {
    enabled: canSearchAllValues && tracking.isTrackingOn
  });

  const renderBody = () => {
    if (!canSearchAllValues) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LockIcon />
            </EmptyMedia>
            <EmptyTitle>您无权访问组织范围内的重复项</EmptyTitle>
            <EmptyDescription>
              请向组织管理员申请“密钥管理洞察”下的“搜索所有密钥值”权限。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    if (!tracking.isReady) {
      return (
        <SecretValueTrackingPrompt
          tracking={tracking}
          featureName="duplicate secret detection"
          description="启用重复密钥检测，以查找整个组织中共享相同值的密钥。"
        />
      );
    }

    if (isPending) return <Skeleton className="h-[280px] w-full" />;

    if (isError) {
      return (
        <div className="flex h-[200px] flex-col items-center justify-center gap-3">
          <AlertTriangleIcon className="size-6 text-danger" />
          <p className="text-sm text-danger">无法加载重复的密钥。</p>
        </div>
      );
    }

    const groups = data?.groups ?? [];

    if (groups.length === 0) {
      return (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>未找到重复密钥</EmptyTitle>
            <EmptyDescription>
              组织内没有任何密钥与其他密钥共享同一值。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return null;
  };

  const body = renderBody();

  const remainingMinutes =
    canSearchAllValues && data?.remainingTtl != null && data.remainingTtl >= 0
      ? Math.max(1, Math.ceil(data.remainingTtl / 60))
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          重复的密钥
          {remainingMinutes != null && (
            <Badge variant="neutral" className="ml-2 font-normal">
              更新于 {remainingMinutes} {remainingMinutes === 1 ? "分钟" : "分钟"}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          在组织的所有项目中共享相同值的密钥
        </CardDescription>
      </CardHeader>
      {body ? (
        <CardContent>{body}</CardContent>
      ) : (
        <DuplicateGroupList groups={data?.groups ?? []} />
      )}
    </Card>
  );
};

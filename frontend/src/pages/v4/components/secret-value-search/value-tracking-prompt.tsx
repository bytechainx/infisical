import { Button } from "@infisical/cipher/ui/button";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Stack } from "@infisical/cipher/ui/layout";
import { Progress } from "@infisical/cipher/ui/progress";
import { SmallText } from "@infisical/cipher/ui/text";

import type { TGetOrgSecretValueTrackingStatusResponse } from "@app/hooks/api/secretInsights/types";

import { failed } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

export const ValueTrackingPrompt = ({
  orgId,
  status,
  feature,
  title,
  description
}: {
  orgId: string;
  status?: TGetOrgSecretValueTrackingStatusResponse;
  /** Lowercase, as it reads mid-sentence: "Enabling secret value search". */
  feature: string;
  title: string;
  description?: string;
}) => {
  const enableTracking = useV4Adapter("secretInsights").useEnableOrgValueTracking();
  const enable = () =>
    enableTracking
      .mutateAsync({ orgId })
      .catch((cause: unknown) => failed(`Couldn't enable ${feature}`, cause));

  if (status?.status === "failed" && !enableTracking.isPending)
    return (
      <EmptyState
        size="sm"
        icon="alert"
        title={`无法启用 ${feature}`}
        description={status.message ?? "未知错误"}
        actions={
          <Button variant="outline" onClick={enable}>
            重试
          </Button>
        }
      />
    );
  if (status?.status === "pending" || enableTracking.isPending)
    return (
      <Stack gap={8}>
        <Progress
          label={`正在启用 ${feature}`}
          value={status?.projectsTotal ? status.projectsDone : null}
          max={status?.projectsTotal || undefined}
          valueLabel={
            status?.projectsTotal
              ? `${status.projectsDone} of ${status.projectsTotal} projects ready`
              : undefined
          }
        />
        <SmallText muted>您可以离开此页面。该操作将在后台完成。</SmallText>
      </Stack>
    );
  return (
    <EmptyState
      size="sm"
      icon="search"
      title={title}
      description={description}
      actions={
        <Button variant="primary" onClick={enable}>
          启用
        </Button>
      }
    />
  );
};

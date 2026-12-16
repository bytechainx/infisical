import {
  AccessRestrictedNotice,
  Empty,
  EmptyHeader,
  EmptyTitle,
  PageLoader
} from "@app/components/v3";
import { useProject, useSubscription } from "@app/context";
import { useGetSecretScanningConfig } from "@app/hooks/api/secretScanningV2";

import { SecretScanningConfigForm } from "./SecretScanningConfigForm";

export const ProjectScanningConfigTab = () => {
  const { currentProject } = useProject();
  const { subscription } = useSubscription();
  const { data: config, isPending: isConfigPending } = useGetSecretScanningConfig(
    currentProject.id,
    { enabled: subscription.secretScanning }
  );

  if (!subscription.secretScanning) {
    return (
      <AccessRestrictedNotice
        title="密钥扫描不可用"
        description="您当前的方案不包含密钥扫描功能。请联系 Infisical 支持团队或在 Slack 上联系我们以启用该功能。"
      />
    );
  }

  if (isConfigPending) {
    return (
      <div className="h-32">
        <PageLoader lottieClassName="w-16" />
      </div>
    );
  }

  if (!config) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>未找到密钥扫描配置</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div>
      <SecretScanningConfigForm config={config} />
    </div>
  );
};

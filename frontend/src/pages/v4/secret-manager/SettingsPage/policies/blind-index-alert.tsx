import { useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";

import { useV4Adapter } from "../../../data/adapters";

const RESTRICTED = "Your role doesn't allow this";

export const BlindIndexAlert = ({
  projectId,
  isEnabled,
  canEnable
}: {
  projectId: string;
  isEnabled: boolean;
  canEnable: boolean;
}) => {
  const policies = useV4Adapter("secretPolicies");
  const enableBlindIndex = policies.useEnableBlindIndex();
  const { data: status } = policies.useBlindIndexStatus(projectId, { enabled: !isEnabled });
  const [wasTriggered, setWasTriggered] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (status?.status === "pending") setWasTriggered(true);
  }, [status?.status]);

  if (isEnabled) return null;

  const hasFailed = (status?.status === "failed" || requestFailed) && !pending;

  if (wasTriggered && !hasFailed) {
    return (
      <Alert tone="info">
        正在为密钥建立索引以检测重复值。这可能需要一点时间。
      </Alert>
    );
  }

  return (
    <Alert
      tone={hasFailed ? "bad" : "warn"}
      title={hasFailed ? "无法为密钥建立索引" : "需要密钥索引"}
      actions={
        <Button
          type="button"
          variant="outline"
          size="xs"
          loading={pending}
          disabledReason={canEnable ? undefined : RESTRICTED}
          onClick={async () => {
            setWasTriggered(true);
            setRequestFailed(false);
            setPending(true);
            try {
              await enableBlindIndex.mutateAsync({ projectId });
            } catch {
              setRequestFailed(true);
            } finally {
              setPending(false);
            }
          }}
        >
          {hasFailed ? "重试" : "启用索引"}
        </Button>
      }
    >
      {hasFailed
        ? (status?.message ?? "未知错误")
        : "此约束通过项目的密钥索引比较值。请启用密钥索引以保存此规则。"}
    </Alert>
  );
};

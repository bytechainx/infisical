import { useEffect, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";

import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";

const IN_PROGRESS = "IN_PROGRESS";
const FAILED = "FAILED";

const CHECKLIST = [
  { key: "cli", label: "Infisical CLI 为 v0.25.0 或更高版本" },
  { key: "operator", label: "Infisical Kubernetes Operator 为 v0.7.0 或更高版本" },
  { key: "approvals", label: "所有未关闭的审批和访问请求均已关闭或合并" }
] as const;

export function ProjectUpgradeState({
  projectId,
  upgradeStatus,
  onRefetch
}: {
  projectId: string;
  upgradeStatus?: string | null;
  onRefetch: () => unknown;
}) {
  const adapter = useV4Adapter("secrets");
  const isAdmin = adapter.useIsProjectAdmin(projectId);
  const migrate = adapter.useMigrateProjectToV3();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [queued, setQueued] = useState(false);
  const upgrading = upgradeStatus === IN_PROGRESS || (queued && upgradeStatus !== FAILED);
  useEffect(() => {
    if (!upgrading) return undefined;
    const timer = window.setInterval(onRefetch, 2000);
    return () => window.clearInterval(timer);
  }, [upgrading, onRefetch]);
  const close = () => {
    setOpen(false);
    setChecked([]);
  };
  return (
    <>
      <EmptyState
        icon="lock"
        title={upgrading ? "正在升级密钥引擎" : "需要升级密钥引擎"}
        description="现有的密钥获取将继续正常工作。升级耗时 1 到 2 分钟，期间无停机时间。"
        actions={
          <Stack gap={12} align="center">
            {upgradeStatus === FAILED && (
              <Alert tone="bad">升级失败。请联系 Infisical 支持获取帮助。</Alert>
            )}
            <Button
              disabledReason={
                isAdmin ? undefined : "Only project admins can upgrade the secrets engine"
              }
              loading={upgrading || migrate.isPending}
              loadingLabel="Upgrading"
              onClick={() => setOpen(true)}
            >
              升级项目
            </Button>
          </Stack>
        }
      />
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        open={open}
        onOpenChange={(next) => {
          if (!next) close();
        }}
        title="升级密钥引擎"
        completeLabel="Upgrade"
        onComplete={async () => {
          try {
            await migrate.mutateAsync({ projectId });
          } catch (error) {
            failed("Couldn't start the upgrade", error);
            return false;
          }
          saved("Project upgrade started");
          setQueued(true);
          onRefetch();
          close();
          return true;
        }}
        steps={[
          {
            title: "检查清单",
            disabledReason:
              checked.length === CHECKLIST.length ? undefined : "Confirm every requirement first",
            content: (
              <Stack gap={12}>
                {CHECKLIST.map((item) => (
                  <Checkbox
                    key={item.key}
                    label={item.label}
                    checked={checked.includes(item.key)}
                    onChange={(value) =>
                      setChecked((current) =>
                        value
                          ? [...current, item.key]
                          : current.filter((entry) => entry !== item.key)
                      )
                    }
                  />
                ))}
              </Stack>
            )
          }
        ]}
      />
    </>
  );
}

import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Stack } from "@infisical/cipher/ui/layout";

import type { TEncryptionRootKey } from "@app/hooks/api/admin/types";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

type Expiring = NonNullable<TEncryptionRootKey["expiring"]>;

export const DeactivateKeyDialog = ({
  expiring,
  open,
  onOpenChange
}: {
  expiring: Expiring;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const admin = useV4Adapter("admin");
  const deleteExpiringKey = admin.useDeleteExpiringEncryptionKey();
  const [acknowledged, setAcknowledged] = useState(false);
  const [overrideStraggler, setOverrideStraggler] = useState(false);
  const [pending, setPending] = useState(false);
  const straggler = Boolean(expiring.lastResolvedAt);

  const close = (next: boolean) => {
    if (!next) {
      setAcknowledged(false);
      setOverrideStraggler(false);
    }
    onOpenChange(next);
  };

  let blocked: string | undefined;
  if (!expiring.label) blocked = "This key has no label to deactivate";
  else if (straggler && !overrideStraggler)
    blocked = "Confirm that no instance is still running on this key";
  else if (!acknowledged) blocked = "Confirm that you archived the old key";

  const deactivate = async () => {
    if (!expiring.label) return;
    setPending(true);
    try {
      await deleteExpiringKey.mutateAsync({ label: expiring.label, force: overrideStraggler });
    } catch {
      setPending(false);
      return;
    }
    setPending(false);
    close(false);
    saved("Previous encryption key deactivated.");
  };

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent tone="danger" icon="lock" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>停用之前的密钥</AlertDialogTitle>
          <AlertDialogDescription>
            {`密钥 ${expiring.label ?? "from your last rotation"} 将不再用于打开此数据库。它会保留在密钥历史记录中，以便您确认恢复备份时需要使用哪个归档密钥。`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Stack gap={16}>
          {straggler ? (
            <Alert tone="warn" title="可能仍有实例正在使用此密钥运行">
              {`最近一次使用它启动是在 ${new Date(expiring.lastResolvedAt!).toLocaleString()}。那是该密钥最后一次被使用的时间。继续前请检查您的集群：任何尚未重启并切换至新密钥的实例都将启动失败。`}
            </Alert>
          ) : (
            <Alert tone="ok" title="此密钥上没有正在运行的实例">
              自轮换以来尚无实例使用它启动。尚未重启的实例不会上报状态。
            </Alert>
          )}
          {straggler && (
            <Checkbox
              checked={overrideStraggler}
              onChange={setOverrideStraggler}
              label="我已确认没有 Infisical 实例仍在使用旧密钥运行，并且我理解任何未配置新密钥的实例在下次重启时都将失败。"
            />
          )}
          <Checkbox
            checked={acknowledged}
            onChange={setAcknowledged}
            label="我已将旧密钥归档到可恢复的位置。此轮换之前进行的数据库备份只能使用该旧密钥打开，且无法从此页面恢复。"
          />
        </Stack>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <Button
            variant="destructive"
            disabledReason={blocked}
            loading={pending}
            onClick={deactivate}
          >
            停用密钥
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

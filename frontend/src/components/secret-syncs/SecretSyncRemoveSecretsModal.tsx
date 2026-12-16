import { EraserIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from "@app/components/v3";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import { TSecretSync, useTriggerSecretSyncRemoveSecrets } from "@app/hooks/api/secretSyncs";

type Props = {
  secretSync?: TSecretSync;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const SecretSyncRemoveSecretsModal = ({ isOpen, onOpenChange, secretSync }: Props) => {
  const triggerRemoveSecrets = useTriggerSecretSyncRemoveSecrets();

  if (!secretSync) return null;

  const { id: syncId, destination, projectId } = secretSync;
  const destinationName = SECRET_SYNC_MAP[destination].name;

  const handleTriggerRemoveSecrets = async () => {
    await triggerRemoveSecrets.mutateAsync({
      syncId,
      destination,
      projectId
    });

    createNotification({
      text: `已成功触发 ${destinationName} 同步的密钥移除`,
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-xl!">
        <AlertDialogHeader>
          <AlertDialogMedia>
            <EraserIcon />
          </AlertDialogMedia>
          <AlertDialogTitle>确定要移除已同步的密钥吗？</AlertDialogTitle>
          <AlertDialogDescription>
            确定要移除已同步的密钥，目标为当前 {destinationName} 目标吗？
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            isDisabled={triggerRemoveSecrets.isPending}
            onClick={handleTriggerRemoveSecrets}
          >
            移除密钥
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { SecretRotation, TSecretRotationV2 } from "@app/hooks/api/secretRotationsV2";
import { useReconcileLocalAccountRotation } from "@app/hooks/api/secretRotationsV2/mutations";

type Props = {
  secretRotation?: TSecretRotationV2;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const getRotationTypeName = (type: SecretRotation): string => {
  if (type === SecretRotation.UnixLinuxLocalAccount) return "Unix/Linux Local Account";
  if (type === SecretRotation.WindowsLocalAccount) return "Windows Local Account";
  return "HP iLO Local Account";
};

export const ReconcileLocalAccountRotationModal = ({
  isOpen,
  onOpenChange,
  secretRotation
}: Props) => {
  const reconcileLocalAccount = useReconcileLocalAccountRotation();

  if (
    !secretRotation ||
    (secretRotation.type !== SecretRotation.UnixLinuxLocalAccount &&
      secretRotation.type !== SecretRotation.WindowsLocalAccount &&
      secretRotation.type !== SecretRotation.HpIloLocalAccount)
  )
    return null;

  const { id: rotationId, projectId, folder, type } = secretRotation;
  const rotationTypeName = getRotationTypeName(type);

  const handleReconcile = async () => {
    const result = await reconcileLocalAccount.mutateAsync({
      rotationId,
      type,
      projectId,
      secretPath: folder.path
    });

    createNotification({
      text: result.reconciled
        ? `已成功协调 ${rotationTypeName} 轮换`
        : `${rotationTypeName} 轮换已处于同步状态`,
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent isPending={reconcileLocalAccount.isPending}>
        <DialogHeader>
          <DialogTitle>调和 {rotationTypeName}</DialogTitle>
          <DialogDescription>
            同步 {rotationTypeName} Infisical 与服务器之间的密码。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 text-sm text-foreground-secondary">
          <p>
            校准可确保存储在 Infisical 中的密码与服务器上的实际密码一致。
          </p>
          <p>
            如果您怀疑凭据不同步（例如轮换失败或在服务器上手动更改密码后），请使用此项。
          </p>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">取消</Button>
          </DialogClose>
          <Button
            variant="project"
            onClick={() => handleReconcile().catch(() => undefined)}
            isPending={reconcileLocalAccount.isPending}
          >
            调和
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

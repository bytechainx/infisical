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
import { SECRET_ROTATION_MAP } from "@app/helpers/secretRotationsV2";
import { TSecretRotationV2 } from "@app/hooks/api/secretRotationsV2";
import { useRotateSecretRotationV2 } from "@app/hooks/api/secretRotationsV2/mutations";

type Props = {
  secretRotation?: TSecretRotationV2;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const RotateSecretRotationV2Modal = ({ isOpen, onOpenChange, secretRotation }: Props) => {
  const rotateSecrets = useRotateSecretRotationV2();

  if (!secretRotation) return null;

  const { id: rotationId, type, projectId, folder } = secretRotation;
  const rotationType = SECRET_ROTATION_MAP[type].name;

  const handleRotateSecrets = async () => {
    await rotateSecrets.mutateAsync({
      rotationId,
      type,
      projectId,
      secretPath: folder.path
    });

    createNotification({
      text: `已成功轮换 ${rotationType} 个密钥`,
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent isPending={rotateSecrets.isPending}>
        <DialogHeader>
          <DialogTitle>轮换密钥</DialogTitle>
          <DialogDescription>轮换此对象的密钥 {rotationType}.</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-foreground-secondary">
          确定要轮换以下对象的密钥： {rotationType} 轮换？
        </p>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">取消</Button>
          </DialogClose>
          <Button
            variant="project"
            onClick={() => handleRotateSecrets().catch(() => undefined)}
            isPending={rotateSecrets.isPending}
          >
            轮换密钥
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

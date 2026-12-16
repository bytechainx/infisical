import { TriangleAlertIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { Alert, AlertDescription, ConfirmationAlertDialog } from "@app/components/v3";
import { TCmek, useRotateCmek } from "@app/hooks/api/cmeks";

type Props = {
  cmek: TCmek;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const RotateCmekModal = ({ isOpen, onOpenChange, cmek }: Props) => {
  const rotateCmek = useRotateCmek();

  if (!cmek) return null;

  const { id: keyId, projectId, name } = cmek;

  const handleRotateCmek = async () => {
    await rotateCmek.mutateAsync({
      keyId,
      projectId
    });

    createNotification({
      text: "密钥已成功轮换",
      type: "success"
    });

    onOpenChange(false);
  };

  return (
    <ConfirmationAlertDialog
      isOpen={isOpen}
      title={`确定要轮换 ${name} 吗？`}
      description={
        <>
          <p>这将生成新的密钥材料并递增密钥版本。</p>
          <Alert variant="warning" className="mt-3">
            <TriangleAlertIcon />
            <AlertDescription>
              <p>
                <strong>在 Infisical 外部加密的数据可能会受到影响</strong>
              </p>
              <p>
                通过 Infisical 加密的数据仍可解密。但是，任何直接持有此密钥材料的系统（例如 KMIP 客户端或密钥的导出副本）都将收到新密钥材料，且可能无法解密其使用旧版本加密的数据。请勿轮换正在通过 KMIP 使用的密钥。
              </p>
            </AlertDescription>
          </Alert>
        </>
      }
      onOpenChange={onOpenChange}
      confirmKey="confirm"
      confirmLabel="Rotate"
      onConfirm={handleRotateCmek}
    />
  );
};

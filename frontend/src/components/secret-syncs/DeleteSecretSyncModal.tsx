import { useEffect, useState } from "react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmationField,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import { SECRET_SYNC_MAP } from "@app/helpers/secretSyncs";
import { TSecretSync, useDeleteSecretSync, useSecretSyncOption } from "@app/hooks/api/secretSyncs";

type Props = {
  secretSync?: TSecretSync;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onComplete?: () => void;
};

export const DeleteSecretSyncModal = ({ isOpen, onOpenChange, secretSync, onComplete }: Props) => {
  const deleteSync = useDeleteSecretSync();
  const { syncOption } = useSecretSyncOption(secretSync?.destination);
  const [removeSecrets, setRemoveSecrets] = useState(false);

  useEffect(() => {
    setRemoveSecrets(false);
  }, [isOpen]);

  if (!secretSync) return null;

  const { id: syncId, name, destination, projectId } = secretSync;
  const destinationName = SECRET_SYNC_MAP[destination].name;

  const handleDeleteSecretSync = async () => {
    await deleteSync.mutateAsync({
      syncId,
      destination,
      removeSecrets,
      projectId
    });

    createNotification({
      text: `已成功移除 ${destinationName} 同步`,
      type: "success"
    });

    onComplete?.();
    onOpenChange(false);
  };

  return (
    <AlertDialog
      isPending={deleteSync.isPending}
      open={isOpen}
      confirmationValue={name}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确定要删除 {name}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <Alert variant="danger" appearance="borderless">
              <AlertDescription>此操作不可逆。</AlertDescription>
            </Alert>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogConfirmationField
          onConfirm={() => {
            handleDeleteSecretSync().catch(() => undefined);
          }}
        />
        {syncOption?.canRemoveSecretsOnDeletion && (
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>移除已同步的密钥</FieldTitle>
              <FieldDescription>
                同时删除已同步至以下目标的密钥： {destinationName}。此操作无法撤销。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="remove-secrets"
              variant="danger"
              checked={removeSecrets}
              onCheckedChange={setRemoveSecrets}
            />
          </Field>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            onClick={(event) => {
              event.preventDefault();
              handleDeleteSecretSync().catch(() => undefined);
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

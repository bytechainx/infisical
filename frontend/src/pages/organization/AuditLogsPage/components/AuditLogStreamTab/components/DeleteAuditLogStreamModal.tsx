import { Trash2Icon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Button
} from "@app/components/v3";
import { AUDIT_LOG_STREAM_PROVIDER_MAP } from "@app/helpers/auditLogStreams";
import { useDeleteAuditLogStream } from "@app/hooks/api";
import { TAuditLogStream } from "@app/hooks/api/types";

type Props = {
  auditLogStream?: TAuditLogStream;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const DeleteAuditLogStreamModal = ({ isOpen, onOpenChange, auditLogStream }: Props) => {
  const deleteAuditLogStream = useDeleteAuditLogStream();

  if (!auditLogStream) return null;

  const { id: auditLogStreamId, provider } = auditLogStream;

  const providerDetails = AUDIT_LOG_STREAM_PROVIDER_MAP[provider];

  const handleDelete = async () => {
    if (deleteAuditLogStream.isPending) return;

    try {
      await deleteAuditLogStream.mutateAsync({
        auditLogStreamId,
        provider
      });

      createNotification({
        text: `已成功删除 ${providerDetails.name} 流`,
        type: "success"
      });

      onOpenChange(false);
    } catch {
      // Error is handled by the mutation's onError handler
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <Trash2Icon />
          </AlertDialogMedia>
          <AlertDialogTitle>删除 {providerDetails.name} 日志流吗？</AlertDialogTitle>
          <AlertDialogDescription>
            这将停止向此目标发送审计日志。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <Button
            variant="danger"
            isPending={deleteAuditLogStream.isPending}
            isDisabled={deleteAuditLogStream.isPending}
            onClick={handleDelete}
          >
            删除
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

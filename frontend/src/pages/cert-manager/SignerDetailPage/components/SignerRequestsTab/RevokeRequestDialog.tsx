import { createNotification } from "@app/components/notifications";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@app/components/v3";
import {
  SignerRequestStatus,
  TSignerRequest,
  useRevokeSignerRequest
} from "@app/hooks/api/signers";

type Props = {
  signerId: string;
  target: TSignerRequest | null;
  onOpenChange: (open: boolean) => void;
};

export const RevokeRequestDialog = ({ signerId, target, onOpenChange }: Props) => {
  const revoke = useRevokeSignerRequest();
  const isPending = target?.status === SignerRequestStatus.Pending;

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isPending ? "取消待处理的请求？" : "确定要取消当前审批吗？"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isPending
              ? "请求将被取消，该成员将无法再基于此请求进行签名。他们可随时重新发起请求。"
              : "当前有效的审批将被立即吊销。其下的所有剩余签名操作都将被阻止。再次签名需要重新获得审批。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel isDisabled={revoke.isPending}>保留</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            isDisabled={revoke.isPending}
            onClick={async () => {
              if (!target) return;
              try {
                await revoke.mutateAsync({ signerId, requestId: target.id });
                onOpenChange(false);
              } catch (err) {
                createNotification({
                  type: "error",
                  text: err instanceof Error ? err.message : "撤销请求失败"
                });
              }
            }}
          >
            {isPending ? "取消请求" : "撤销批准"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

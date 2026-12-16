import { useState } from "react";
import { EyeIcon, KeyRoundIcon, RefreshCwIcon } from "lucide-react";

import { RecoveryCodesView } from "@app/components/mfa/setup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  CardHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Separator
} from "@app/components/v3";

import { useRecoveryCodesMfa } from "./useRecoveryCodesMfa";

export const RecoveryOptionsCard = () => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [hasAcknowledgedCodes, setHasAcknowledgedCodes] = useState(false);

  const {
    isBusy,
    codes,
    isSheetOpen,
    requiresAcknowledgment,
    closeSheet,
    viewCodes,
    regenerateCodes
  } = useRecoveryCodesMfa();

  const closeCodesDialog = () => {
    closeSheet();
    setHasAcknowledgedCodes(false);
  };

  const handleRegenerate = () => {
    setIsConfirmOpen(false);
    regenerateCodes();
  };

  return (
    <section className="grid gap-4" aria-labelledby="recovery-options-title">
      <CardHeader>
        <div className="flex items-center gap-4">
          <h3 id="recovery-options-title" className="shrink-0 font-alliance text-sm font-normal">
            恢复选项
          </h3>
          <Separator className="flex-1" />
        </div>
      </CardHeader>
      <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 py-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto]">
        <KeyRoundIcon className="row-span-2 row-start-1 size-6 text-muted" />
        <p className="col-start-2 row-start-1 text-sm text-foreground">恢复码</p>
        <p className="col-start-2 row-start-2 text-sm text-muted">
          如果您无法使用其他验证方式，可使用恢复代码登录。每个代码仅可使用一次。
        </p>
        <div className="col-start-2 row-start-3 flex flex-wrap items-center gap-2 justify-self-end sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center">
          <Button variant="outline" size="sm" isDisabled={isBusy} onClick={viewCodes}>
            <EyeIcon /> 查看
          </Button>
          <Button
            variant="outline"
            size="sm"
            isDisabled={isBusy}
            onClick={() => setIsConfirmOpen(true)}
          >
            <RefreshCwIcon /> 重新生成
          </Button>
        </div>
      </div>

      <Dialog
        open={isSheetOpen}
        onOpenChange={(open) => {
          if (open) return;
          if (!requiresAcknowledgment || hasAcknowledgedCodes) closeCodesDialog();
        }}
      >
        <DialogContent
          className="sm:max-w-lg"
          showCloseButton={!requiresAcknowledgment || hasAcknowledgedCodes}
          onInteractOutside={(e) =>
            requiresAcknowledgment && !hasAcknowledgedCodes && e.preventDefault()
          }
          onEscapeKeyDown={(e) =>
            requiresAcknowledgment && !hasAcknowledgedCodes && e.preventDefault()
          }
        >
          <DialogHeader>
            <DialogTitle>恢复码</DialogTitle>
            <DialogDescription>
              请将它们妥善保存在安全的地方。每个代码仅可使用一次。
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto">
            <RecoveryCodesView
              recoveryCodes={codes ?? []}
              acknowledgment={
                requiresAcknowledgment
                  ? {
                      isAcknowledged: hasAcknowledgedCodes,
                      onAcknowledgedChange: setHasAcknowledgedCodes,
                      confirmLabel: "Done",
                      onConfirm: closeCodesDialog
                    }
                  : undefined
              }
            />
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>重新生成恢复码？</AlertDialogTitle>
            <AlertDialogDescription>
              这将生成一组新的恢复代码，并立即使所有现有恢复代码失效。系统将要求您先通过 MFA 验证。请务必保存新代码。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="danger" isPending={isBusy} onClick={handleRegenerate}>
              重新生成
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

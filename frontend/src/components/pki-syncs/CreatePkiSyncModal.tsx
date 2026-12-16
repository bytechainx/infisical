import { useEffect, useState } from "react";
import { AlertTriangleIcon, ArrowLeftIcon } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { CreatePkiSyncForm } from "./forms";
import { TPkiSyncForm } from "./forms/schemas/pki-sync-schema";
import { PkiSyncModalHeader } from "./PkiSyncModalHeader";
import { PkiSyncSelect } from "./PkiSyncSelect";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  selectSync?: PkiSync | null;
  initialData?: Partial<TPkiSyncForm>;
  applicationId?: string;
};

export const CreatePkiSyncModal = ({
  isOpen,
  onOpenChange,
  selectSync = null,
  initialData,
  applicationId
}: Props) => {
  const [selectedSync, setSelectedSync] = useState<PkiSync | null>(selectSync);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  useEffect(() => {
    setSelectedSync(selectSync);
  }, [selectSync]);

  const closeSheet = () => {
    setConfirmDiscardOpen(false);
    setSelectedSync(null);
    onOpenChange(false);
  };

  const handleSheetOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && selectedSync) {
      setConfirmDiscardOpen(true);
      return;
    }
    if (!nextOpen) setSelectedSync(null);
    onOpenChange(nextOpen);
  };

  const showBack = !selectSync && Boolean(selectedSync);

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleSheetOpenChange}>
        <SheetContent size="workspace" className="flex h-full max-h-full flex-col gap-y-0 p-0">
          <SheetHeader className="border-b">
            {selectedSync ? (
              <>
                {showBack && (
                  <button
                    type="button"
                    onClick={() => setSelectedSync(null)}
                    className="mb-1 flex w-fit cursor-pointer items-center gap-1 text-xs text-muted transition-colors hover:text-foreground hover:underline"
                  >
                    <ArrowLeftIcon className="size-3" />
                    选择其他服务
                  </button>
                )}
                <SheetTitle>
                  <PkiSyncModalHeader isConfigured={false} destination={selectedSync} />
                </SheetTitle>
              </>
            ) : (
              <>
                <SheetTitle>添加同步</SheetTitle>
                <SheetDescription>
                  选择要将证书同步到的第三方服务。
                </SheetDescription>
              </>
            )}
          </SheetHeader>
          {selectedSync ? (
            <CreatePkiSyncForm
              onComplete={closeSheet}
              onCancel={() => setSelectedSync(null)}
              destination={selectedSync}
              initialData={selectedSync === selectSync ? initialData : undefined}
              applicationId={applicationId}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6">
              <PkiSyncSelect onSelect={setSelectedSync} />
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <AlertTriangleIcon />
            </AlertDialogMedia>
            <AlertDialogTitle>放弃同步设置？</AlertDialogTitle>
            <AlertDialogDescription>
              配置此同步的进度将会丢失。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>继续编辑</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={closeSheet}>
              放弃
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

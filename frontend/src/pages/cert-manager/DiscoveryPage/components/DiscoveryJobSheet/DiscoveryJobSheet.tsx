import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon } from "lucide-react";

import {
  Button,
  DiscardChangesAlertDialog,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import { PKI_DISCOVERY_TYPE_MAP } from "@app/helpers/pkiDiscovery";
import { PkiDiscoveryType, TPkiDiscovery } from "@app/hooks/api/pkiDiscovery/types";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

import { DiscoveryJobForm } from "./DiscoveryJobForm";
import { DiscoveryTypeIcon } from "./DiscoveryTypeIcon";
import { DiscoveryTypeSelect } from "./DiscoveryTypeSelect";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  discovery?: TPkiDiscovery;
};

export const DiscoveryJobSheet = ({ isOpen, onClose, projectId, discovery }: Props) => {
  const [selectedType, setSelectedType] = useState<PkiDiscoveryType | null>(
    discovery?.discoveryType ?? null
  );
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedType(discovery?.discoveryType ?? null);
    setIsDirty(false);
    setIsSaving(false);
  }, [isOpen, discovery]);

  const closeSheet = () => {
    setIsDirty(false);
    onClose();
  };

  const returnToTypeSelect = () => {
    setIsDirty(false);
    setSelectedType(null);
  };

  const discardActionRef = useRef<VoidFunction>(closeSheet);
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: () => discardActionRef.current() });

  const requestDiscardAction = (action: VoidFunction) => {
    discardActionRef.current = action;
    requestDiscard();
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSaving) requestDiscardAction(closeSheet);
  };

  const showBack = !discovery && Boolean(selectedType);

  const renderBody = () => {
    if (selectedType) {
      return (
        <DiscoveryJobForm
          key={`${selectedType}-${discovery?.id ?? "new"}`}
          discoveryType={selectedType}
          projectId={projectId}
          discovery={discovery}
          onComplete={closeSheet}
          onCancel={() => requestDiscardAction(discovery ? closeSheet : returnToTypeSelect)}
          onDirtyChange={setIsDirty}
          onPendingChange={setIsSaving}
        />
      );
    }
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6">
        <DiscoveryTypeSelect onSelect={setSelectedType} />
      </div>
    );
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={handleOpenChange}>
        <SheetContent size="workspace" className="flex h-full max-h-full flex-col gap-y-0 p-0">
          <SheetHeader className="border-b">
            {selectedType ? (
              <>
                {showBack && (
                  <Button
                    variant="link"
                    size="xs"
                    className="mb-1 w-fit px-0"
                    isDisabled={isSaving}
                    onClick={() => requestDiscardAction(returnToTypeSelect)}
                  >
                    <ArrowLeftIcon />
                    选择其他类型
                  </Button>
                )}
                <SheetTitle className="flex items-center gap-2">
                  <DiscoveryTypeIcon type={selectedType} className="size-5" />
                  {discovery
                    ? `编辑 ${discovery.name}`
                    : `新建 ${PKI_DISCOVERY_TYPE_MAP[selectedType].name} 发现任务`}
                </SheetTitle>
              </>
            ) : (
              <>
                <SheetTitle>新建发现任务</SheetTitle>
                <SheetDescription>选择证书查找位置。</SheetDescription>
              </>
            )}
          </SheetHeader>
          {renderBody()}
        </SheetContent>
      </Sheet>

      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃发现任务？"
        description="您对此发现任务的更改将丢失。"
      />
    </>
  );
};

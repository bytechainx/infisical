import { useState } from "react";

import {
  DynamicSecretProviderForm,
  dynamicSecretProviderRegistry
} from "@app/components/dynamic-secrets";
import {
  Alert,
  AlertDescription,
  DiscardChangesAlertDialog,
  PageLoader,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import { useGetDynamicSecretDetails } from "@app/hooks/api";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

type Props = {
  isOpen: boolean;
  onToggle: (isOpen: boolean) => void;
  dynamicSecretName: string;
  projectSlug: string;
  environment: string;
  secretPath: string;
};

export const EditDynamicSecretForm = ({
  isOpen,
  dynamicSecretName,
  environment,
  projectSlug,
  onToggle,
  secretPath
}: Props) => {
  const [isDirty, setIsDirty] = useState(false);
  const close = () => {
    setIsDirty(false);
    onToggle(false);
  };
  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: close });
  const { data: dynamicSecret, isPending } = useGetDynamicSecretDetails({
    projectSlug,
    environmentSlug: environment,
    name: dynamicSecretName,
    path: secretPath
  });

  let content = <PageLoader />;
  if (!dynamicSecret) {
    content = (
      <Alert variant="danger">
        <AlertDescription>无法加载此动态密钥。</AlertDescription>
      </Alert>
    );
  } else {
    const definition = dynamicSecretProviderRegistry.getDefinition(dynamicSecret.type);
    content = definition ? (
      <DynamicSecretProviderForm
        mode="edit"
        definition={definition}
        dynamicSecret={dynamicSecret}
        environment={environment}
        projectSlug={projectSlug}
        secretPath={secretPath}
        onCompleted={close}
        onCancel={requestDiscard}
        onDirtyChange={setIsDirty}
      />
    ) : (
      <Alert variant="danger">
        <AlertDescription>
          该 {dynamicSecret.type} 提供程序在共享提供程序注册表中不可用。
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && requestDiscard()}>
        <SheetContent size="form">
          <SheetHeader>
            <SheetTitle>编辑动态密钥</SheetTitle>
            <SheetDescription>更新动态密钥参数。</SheetDescription>
          </SheetHeader>
          {!isPending && content}
          {isPending && <PageLoader />}
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃动态密钥更改？"
        description="您对此动态密钥未保存的更改将丢失。"
      />
    </>
  );
};

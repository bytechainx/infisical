import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { Snippet } from "@infisical/cipher/ui/snippet";
import FileSaver from "file-saver";

import type { TCmek } from "@app/hooks/api/cmeks/types";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { isAsymmetricKey, type KeyPermissions } from "./shared";

type DialogProps = { cmek: TCmek; onClose: () => void };

const useConfirm = () => {
  const [pending, setPending] = useState(false);
  const confirm = async (task: () => Promise<unknown>, success: string, failure: string) => {
    setPending(true);
    try {
      await task();
      saved(success);
      return true;
    } catch (error) {
      failed(failure, error);
      return false;
    } finally {
      setPending(false);
    }
  };
  return { pending, confirm };
};

export const RotateKeyDialog = ({ cmek, onClose }: DialogProps) => {
  const rotate = useV4Adapter("kms").useRotateKey();
  const { pending, confirm } = useConfirm();
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="neutral" icon="sync" confirmText="轮换">
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要轮换 ${cmek.name} 吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            这将生成新的密钥材料并递增密钥版本。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Alert tone="warn">
          <AlertTitle>在 Infisical 外部加密的数据可能会受到影响</AlertTitle>
          <AlertDescription>
            通过 Infisical 加密的数据仍可解密。直接持有此密钥材料的系统（例如 KMIP 客户端或导出的副本）将获取新密钥材料，从而可能无法解密使用旧版本加密的数据。请勿轮换正在通过 KMIP 使用的密钥。
          </AlertDescription>
        </Alert>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            loading={pending}
            onClick={async () => {
              const done = await confirm(
                () => rotate.mutateAsync({ keyId: cmek.id, projectId: cmek.projectId }),
                "Key rotated",
                "Failed to rotate key"
              );
              if (done) onClose();
            }}
          >
            轮换密钥
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const DeleteKeyDialog = ({
  cmek,
  onClose,
  onDeleted
}: DialogProps & { onDeleted: (keyId: string) => void }) => {
  const remove = useV4Adapter("kms").useDeleteKey();
  const { pending, confirm } = useConfirm();
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除">
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${cmek.name}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            使用此密钥加密的数据将无法再被解密。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={async () => {
              const done = await confirm(
                () => remove.mutateAsync({ keyId: cmek.id, projectId: cmek.projectId }),
                "Key deleted",
                "Failed to delete key"
              );
              if (!done) return;
              onDeleted(cmek.id);
              onClose();
            }}
          >
            删除密钥
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const KeyMaterial = ({ label, value }: { label: string; value: string }) => (
  <Field label={label} wide>
    <Snippet
      label={label}
      value={value}
      maxLines={6}
      copyLabel={`Copy ${label.toLowerCase()}`}
      onCopy={() => saved(`${label} copied`)}
    />
  </Field>
);

const download = (value: string, filename: string, label: string) => {
  FileSaver.saveAs(new Blob([value], { type: "text/plain;charset=utf-8" }), filename);
  saved(`${label} downloaded`);
};

export const ExportKeyDialog = ({
  cmek,
  permissions,
  onClose
}: DialogProps & { permissions: KeyPermissions }) => {
  const kms = useV4Adapter("kms");
  const asymmetric = isAsymmetricKey(cmek);
  const canExportMaterial = permissions.exportPrivateKey && cmek.isExportable;
  const canReadPublicKey = asymmetric && permissions.read;
  const privateKey = kms.usePrivateKey(cmek.id, { enabled: canExportMaterial });
  const publicKey = kms.usePublicKey(cmek.id, { enabled: canReadPublicKey });
  const loading =
    (canExportMaterial && privateKey.isPending) || (canReadPublicKey && publicKey.isPending);
  const loadError = privateKey.error ?? publicKey.error;
  const privateMaterial = canExportMaterial ? privateKey.data?.privateKey : undefined;
  const publicMaterial = canReadPublicKey ? publicKey.data?.publicKey : undefined;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`导出 ${cmek.name}`}</DialogTitle>
          {asymmetric && !canExportMaterial && (
            <DialogDescription>
              {cmek.isExportable
                ? "仅显示公钥。导出私钥需要导出权限。"
                : "仅显示公钥。此密钥在创建时被设为不可导出。"}
            </DialogDescription>
          )}
        </DialogHeader>
        {loading && <Loader label="正在加载密钥材料" />}
        {!loading && loadError ? (
          <Alert tone="bad">
            <AlertTitle>无法加载密钥材料</AlertTitle>
          </Alert>
        ) : null}
        {!loading && (
          <Stack gap={16}>
            {privateMaterial && (
              <KeyMaterial
                label={asymmetric ? "私钥 (Base64)" : "密钥材料 (Base64)"}
                value={privateMaterial}
              />
            )}
            {publicMaterial && <KeyMaterial label="公钥 (Base64)" value={publicMaterial} />}
          </Stack>
        )}
        <DialogFooter>
          <Inline gap={8} justify="end">
            {privateMaterial && (
              <Button
                variant="outline"
                icon="download"
                onClick={() =>
                  download(
                    privateMaterial,
                    `${cmek.name}_${asymmetric ? "private_key" : "key_material"}`,
                    asymmetric ? "Private key" : "Key material"
                  )
                }
              >
                {asymmetric ? "下载私钥" : "下载"}
              </Button>
            )}
            {publicMaterial && (
              <Button
                variant="outline"
                icon="download"
                onClick={() => download(publicMaterial, `${cmek.name}_public_key`, "Public key")}
              >
                下载公钥
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              关闭
            </Button>
          </Inline>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

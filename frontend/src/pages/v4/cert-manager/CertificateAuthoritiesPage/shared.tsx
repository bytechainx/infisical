import { useState } from "react";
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
import { Badge } from "@infisical/cipher/ui/badge";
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
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { Snippet } from "@infisical/cipher/ui/snippet";

import { CertificateAuthoritiesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { downloadTxtFile } from "@app/helpers/download";
import { caStatusToNameMap } from "@app/hooks/api/ca/constants";
import { CaStatus, CaType } from "@app/hooks/api/ca/enums";
import type { TUnifiedCertificateAuthority } from "@app/hooks/api/ca/types";
import { CertKeySource } from "@app/hooks/api/signers/types";

import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license/useUpgradeGate";

const statusTone = {
  [CaStatus.ACTIVE]: "ok",
  [CaStatus.DISABLED]: "outline",
  [CaStatus.PENDING_CERTIFICATE]: "warn"
} as const;

export const caStatusLabel = (status: CaStatus) =>
  status === CaStatus.PENDING_CERTIFICATE ? "Pending certificate" : caStatusToNameMap[status];

export const CaStatusBadge = ({
  status,
  size = "sm"
}: {
  status: CaStatus;
  size?: "sm" | "control-sm";
}) => (
  <Badge size={size} tone={statusTone[status]} dot collapse={size === "control-sm"}>
    {caStatusLabel(status)}
  </Badge>
);

export const useCaQuotaGate = (scope: "internal" | "external") => {
  const { data: quota } = useV4Adapter("certificateAuthorities").useCaQuota();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const limits =
    scope === "internal"
      ? [quota?.certificateAuthorities, quota?.internalCertificateAuthorities]
      : [quota?.certificateAuthorities];
  const exhausted = limits.some(
    (entry) => typeof entry?.limit === "number" && entry.used >= entry.limit
  );
  const guard = (open: () => void) => {
    if (!exhausted) {
      open();
      return;
    }
    openUpgradeGate({
      intent: CertificateAuthoritiesUpgradeIntent,
      paywallKey: scope === "internal" ? "cert-manager.ca" : "cert-manager.external-ca"
    });
  };
  return { guard, upgradeGate };
};

export type CaStatusChange = { ca: TUnifiedCertificateAuthority; status: CaStatus };

export const CaStatusDialog = ({
  change,
  onClose
}: {
  change?: CaStatusChange;
  onClose: () => void;
}) => {
  const update = useV4Adapter("certificateAuthorities").useUpdateCa();
  const [pending, setPending] = useState(false);
  const enabling = change?.status === CaStatus.ACTIVE;
  return (
    <AlertDialog open={Boolean(change)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone={enabling ? "neutral" : "danger"} pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {`${enabling ? "Enable" : "Disable"} ${change?.ca.name ?? "certificate authority"}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {enabling
              ? "它将重新开始颁发证书。"
              : "它将停止颁发新证书。已颁发的证书仍保持有效。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant={enabling ? "primary" : "destructive"}
            loading={pending}
            onClick={async () => {
              if (!change) return;
              setPending(true);
              try {
                await update.mutateAsync({
                  id: change.ca.id,
                  type: change.ca.type,
                  status: change.status
                });
              } catch (error) {
                failed(`Failed to ${enabling ? "enable" : "disable"} the CA`, error);
                return;
              } finally {
                setPending(false);
              }
              saved(`${change.ca.name} ${enabling ? "enabled" : "disabled"}`);
              onClose();
            }}
          >
            {enabling ? "启用" : "禁用"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const keyNote = (ca: TUnifiedCertificateAuthority) => {
  if (ca.type !== CaType.INTERNAL) return "";
  const { keySource, externalKeyId, postQuantumExternalKeyId } = ca.configuration;
  if (keySource === CertKeySource.Hsm && externalKeyId)
    return postQuantumExternalKeyId
      ? ` Its keys on the HSM (labels ${externalKeyId} and ${postQuantumExternalKeyId}) are not removed and stay there as orphaned keys.`
      : ` Its key on the HSM (label ${externalKeyId}) is not removed and stays there as an orphaned key.`;
  if (keySource === CertKeySource.AwsKms && externalKeyId)
    return postQuantumExternalKeyId
      ? ` Its signing keys (${externalKeyId} and ${postQuantumExternalKeyId}) are scheduled for deletion in AWS KMS, which you can cancel there within 30 days.`
      : ` Its signing key (${externalKeyId}) is scheduled for deletion in AWS KMS, which you can cancel there within 30 days.`;
  return "";
};

export const DeleteCaDialog = ({
  ca,
  onClose,
  onDeleted
}: {
  ca?: TUnifiedCertificateAuthority;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const remove = useV4Adapter("certificateAuthorities").useDeleteCa();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={Boolean(ca)} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${ca?.name ?? "certificate authority"}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            {ca?.type === CaType.INTERNAL
              ? `这也会删除 CA 层级结构中位于其下方的其他 CA 和证书。仅针对此 CA 的 CA 证书过期告警也将被删除。${keyNote(ca)}`
              : "这也会从 Infisical 中删除通过此 CA 签发的证书。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={async () => {
              if (!ca) return;
              setPending(true);
              try {
                await remove.mutateAsync({ id: ca.id, type: ca.type });
              } catch (error) {
                failed("Failed to delete the CA", error);
                return;
              } finally {
                setPending(false);
              }
              saved(`${ca.name} deleted`);
              onClose();
              onDeleted?.();
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const PemField = ({
  label,
  value,
  filename
}: {
  label: string;
  value: string;
  filename: string;
}) => (
  <Field
    label={label}
    wide
    help={
      <Button
        variant="ghost"
        size="icon"
        icon="download"
        iconOnly
        onClick={() => downloadTxtFile(filename, value)}
      >
        {`下载 ${label.toLowerCase()}`}
      </Button>
    }
  >
    <Snippet
      label={label}
      copyLabel={`Copy ${label.toLowerCase()}`}
      value={value}
      maxLines={8}
      size="sm"
    />
  </Field>
);

export const CaCertificateDialog = ({ caId, onClose }: { caId?: string; onClose: () => void }) => {
  const { data, isPending, error } = useV4Adapter("certificateAuthorities").useCaCert(caId ?? "");
  return (
    <Dialog open={Boolean(caId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>CA 证书</DialogTitle>
          {data && <DialogDescription>{`序列号 ${data.serialNumber}`}</DialogDescription>}
        </DialogHeader>
        {data ? (
          <Stack gap={16}>
            <PemField label="证书" value={data.certificate} filename="certificate.pem" />
            {data.certificateChain && (
              <PemField
                label="证书链"
                value={data.certificateChain}
                filename="certificate-chain.pem"
              />
            )}
          </Stack>
        ) : (
          <Loader
            label={
              error && !isPending ? "加载 CA 证书失败" : "正在加载证书"
            }
          />
        )}
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
};

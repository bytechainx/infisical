import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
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
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { Combobox } from "@infisical/cipher/ui/combobox";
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
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Snippet } from "@infisical/cipher/ui/snippet";
import FileSaver from "file-saver";

import { CaType } from "@app/hooks/api/ca/enums";
import { crlReasons } from "@app/hooks/api/certificates/constants";
import { CrlReason } from "@app/hooks/api/certificates/enums";
import {
  getNextDigicertOrderId,
  getOpenCertificateRequest,
  SignerStatus,
  type TSigner
} from "@app/hooks/api/signers/types";

import { failed } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";

export const ExportSignerCertificateDialog = ({
  signer,
  open,
  onClose
}: {
  signer: TSigner;
  open: boolean;
  onClose: () => void;
}) => {
  const { data, isPending } = useV4Adapter("codeSigning").useSignerCertificate(signer.id, open);
  const download = () => {
    if (!data?.certificatePem) return;
    try {
      FileSaver.saveAs(
        new Blob([data.certificatePem], { type: "application/x-pem-file" }),
        `${signer.name || data.signerName || "signer"}.pem`
      );
    } catch (error) {
      failed("Couldn't download the certificate", error);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>导出证书</DialogTitle>
          <DialogDescription>
            签名者的公钥证书。私钥绝不会离开服务器，且不包含在内。
          </DialogDescription>
        </DialogHeader>
        {isPending || !data ? (
          <Stack gap={12}>
            <Skeleton height={36} />
            <Skeleton height={180} />
          </Stack>
        ) : (
          <Stack gap={16}>
            <Snippet
              label="序列号"
              copyLabel="Copy serial number"
              value={data.serialNumber || "None"}
              copyable
            />
            <CodeBlock
              label="证书正文"
              code={data.certificatePem}
              copyable
              copyLabel="Copy PEM"
              actions={
                <Button variant="ghost" size="sm" icon="download" onClick={download}>
                  下载
                </Button>
              }
            />
          </Stack>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const DeleteSignerDialog = ({
  signer,
  open,
  onClose,
  onDeleted
}: {
  signer: TSigner;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) => {
  const remove = useV4Adapter("codeSigning").useDeleteSigner();
  const [pending, setPending] = useState(false);
  const nextDigicertOrderId = getNextDigicertOrderId(signer);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent tone="danger" confirmText="删除" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`删除 ${signer.name}？`}</AlertDialogTitle>
          <AlertDialogDescription>
            此操作将移除该签名者及其策略、成员、请求和签名历史记录。证书将保留用于审计，但签名将立即停止。
            {signer.caType === CaType.DIGICERT &&
              "这也会在 DigiCert 上吊销该证书，使其无法在任何地方用于签名。同一订单中的其他证书仍保持有效。"}
            {signer.caType === CaType.DIGICERT &&
              nextDigicertOrderId &&
              `DigiCert 订单 #${nextDigicertOrderId} 也已取消。`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async (event) => {
              event.preventDefault();
              setPending(true);
              try {
                await remove.mutateAsync({ signerId: signer.id, projectId: signer.projectId });
              } catch (error) {
                failed(`Couldn't delete ${signer.name}`, error);
                return;
              } finally {
                setPending(false);
              }
              onClose();
              onDeleted();
            }}
          >
            删除签名者
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const REVOCATION_REASONS = crlReasons.filter(({ value }) => value !== CrlReason.CERTIFICATE_HOLD);

const ADCS_UNSUPPORTED_REASONS: CrlReason[] = [
  CrlReason.PRIVILEGE_WITHDRAWN,
  CrlReason.A_A_COMPROMISE
];

const revocationReasonsFor = (caType?: CaType | null) =>
  caType === CaType.ADCS
    ? REVOCATION_REASONS.filter(({ value }) => !ADCS_UNSUPPORTED_REASONS.includes(value))
    : REVOCATION_REASONS;

export const RevokeSignerCertificateDialog = ({
  signer,
  open,
  onClose
}: {
  signer: TSigner;
  open: boolean;
  onClose: () => void;
}) => {
  const revoke = useV4Adapter("codeSigning").useRevokeSignerCertificate();
  const [reason, setReason] = useState<CrlReason>(CrlReason.UNSPECIFIED);
  const [pending, setPending] = useState(false);
  const openDigicertOrderId = getNextDigicertOrderId(signer);
  const close = () => {
    setReason(CrlReason.UNSPECIFIED);
    onClose();
  };
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && close()}>
      <AlertDialogContent tone="danger" icon="shield" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要吊销 ${signer.name} 的证书吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            签名者将立即停止签名。如需再次签名，请使用“重新签发证书”，该操作将使用新密钥签发证书。吊销前生成的签名可能会停止通过验证。
            {getOpenCertificateRequest(signer) &&
              (openDigicertOrderId
                ? `这还将取消待处理的证书请求，包括 DigiCert 订单 #${openDigicertOrderId}。`
                : "这也会同时取消待处理的证书请求。")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Stack gap={16}>
          {signer.caType === CaType.DIGICERT && (
            <Alert tone="warn">
              如果您的 CertCentral 账户要求吊销需经审批，则证书在管理员于 CertCentral 中批准该请求之前仍保持有效。在此期间，签名者无法进行签名；如果请求被拒绝，签名者将恢复到之前的状态。
            </Alert>
          )}
          <Field label="吊销原因">
            <Combobox
              label="吊销原因"
              options={revocationReasonsFor(signer.caType)}
              value={reason}
              onChange={(next) => setReason(next as CrlReason)}
            />
          </Field>
        </Stack>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={pending}
            onClick={async () => {
              setPending(true);
              try {
                await revoke.mutateAsync({ signerId: signer.id, revocationReason: reason });
              } catch (error) {
                failed(`Couldn't revoke the certificate for ${signer.name}`, error);
              } finally {
                setPending(false);
              }
              close();
            }}
          >
            吊销证书
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const RenewSignerCertificateDialog = ({
  signer,
  open,
  onClose
}: {
  signer: TSigner;
  open: boolean;
  onClose: () => void;
}) => {
  const renew = useV4Adapter("codeSigning").useRenewSignerCertificate();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要为 ${signer.name} 续期证书吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            这将向签名者的证书颁发机构请求新证书。
            {signer.status === SignerStatus.Active &&
              "在新证书签发前，签名者将继续使用当前证书进行签名。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {signer.caType === CaType.DIGICERT && (
          <Alert tone="warn">
            这将在 DigiCert 上提交续订订单。如果您的账户没有未使用的代码签名订阅，系统将改为重新签发当前订单，且 DigiCert 将在 72 小时内吊销当前证书。
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            loading={pending}
            onClick={async () => {
              setPending(true);
              try {
                await renew.mutateAsync(signer.id);
                onClose();
              } catch (error) {
                failed(`Couldn't renew the certificate for ${signer.name}`, error);
              } finally {
                setPending(false);
              }
            }}
          >
            续订证书
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const ReissueSignerCertificateDialog = ({
  signer,
  open,
  onClose
}: {
  signer: TSigner;
  open: boolean;
  onClose: () => void;
}) => {
  const reissue = useV4Adapter("codeSigning").useReissueSignerCertificate();
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要为 ${signer.name} 重新签发证书吗？`}</AlertDialogTitle>
          <AlertDialogDescription>
            这将从签名者的证书颁发机构使用新密钥签发新证书，使签名者能够重新进行签名。
            {signer.caType === CaType.DIGICERT && "这将提交一个新的 DigiCert 订单。"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            loading={pending}
            onClick={async () => {
              if (!signer.caId) return;
              setPending(true);
              try {
                await reissue.mutateAsync({ signerId: signer.id, caId: signer.caId });
                onClose();
              } catch (error) {
                failed(`Couldn't reissue the certificate for ${signer.name}`, error);
              } finally {
                setPending(false);
              }
            }}
          >
            重新签发证书
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

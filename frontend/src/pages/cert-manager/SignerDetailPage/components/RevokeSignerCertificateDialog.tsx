import { useId, useState } from "react";

import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { CaType } from "@app/hooks/api/ca/enums";
import { crlReasons } from "@app/hooks/api/certificates/constants";
import { CrlReason } from "@app/hooks/api/certificates/enums";
import {
  TSigner,
  getNextDigicertOrderId,
  getOpenCertificateRequest,
  useRevokeSignerCertificate
} from "@app/hooks/api/signers";

const REVOCATION_REASONS = crlReasons.filter(({ value }) => value !== CrlReason.CERTIFICATE_HOLD);

const ADCS_UNSUPPORTED_REASONS: CrlReason[] = [
  CrlReason.PRIVILEGE_WITHDRAWN,
  CrlReason.A_A_COMPROMISE
];

const getRevocationReasons = (caType?: string | null) =>
  caType === CaType.ADCS
    ? REVOCATION_REASONS.filter(({ value }) => !ADCS_UNSUPPORTED_REASONS.includes(value))
    : REVOCATION_REASONS;

type Props = {
  signer: TSigner;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const RevokeSignerCertificateDialog = ({ signer, isOpen, onOpenChange }: Props) => {
  const reasonId = useId();
  const openDigicertOrderId = getNextDigicertOrderId(signer);
  const [revocationReason, setRevocationReason] = useState<CrlReason>(CrlReason.UNSPECIFIED);
  const revokeCertificate = useRevokeSignerCertificate();

  const handleOpenChange = (open: boolean) => {
    if (!open) setRevocationReason(CrlReason.UNSPECIFIED);
    onOpenChange(open);
  };

  const onRevoke = async () => {
    await revokeCertificate.mutateAsync({ signerId: signer.id, revocationReason });
    handleOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent isPending={revokeCertificate.isPending}>
        <DialogHeader>
          <DialogTitle>吊销证书： {signer.name}</DialogTitle>
          <DialogDescription>
            签名者将立即停止签名。如需再次签名，请使用“重新签发证书”，该操作将使用新密钥签发证书。吊销前生成的签名可能会停止通过验证。
            {getOpenCertificateRequest(signer) && (
              <span className="mt-2 block">
                {openDigicertOrderId
                  ? `这还将取消待处理的证书请求，包括 DigiCert 订单 #${openDigicertOrderId}。`
                  : "这也会同时取消待处理的证书请求。"}
              </span>
            )}
            {signer.caType === CaType.DIGICERT && (
              <span className="mt-2 block font-medium text-warning">
                如果您的 CertCentral 账户要求吊销需经审批，则证书在管理员于 CertCentral 中批准该请求之前仍保持有效。在此期间，签名者无法进行签名；如果请求被拒绝，签名者将恢复到之前的状态。
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Field>
            <FieldLabel htmlFor={reasonId}>吊销原因</FieldLabel>
            <Select
              value={revocationReason}
              onValueChange={(value) => setRevocationReason(value as CrlReason)}
              disabled={revokeCertificate.isPending}
            >
              <SelectTrigger id={reasonId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getRevocationReasons(signer.caType).map(({ label, value }) => (
                  <SelectItem value={value} key={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost" isDisabled={revokeCertificate.isPending}>
              取消
            </Button>
          </DialogClose>
          <Button variant="danger" onClick={onRevoke} isPending={revokeCertificate.isPending}>
            撤销
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

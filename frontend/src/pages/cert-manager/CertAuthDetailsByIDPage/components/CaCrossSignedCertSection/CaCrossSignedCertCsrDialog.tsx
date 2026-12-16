import { useMemo } from "react";
import * as x509 from "@peculiar/x509";
import { CircleXIcon, DownloadIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  CodeBlock,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Loader
} from "@app/components/v3";
import { downloadTxtFile } from "@app/helpers/download";
import { useGetCaCsr } from "@app/hooks/api";

import { getServerErrorMessage } from "./crossSignedCertUtils";

type Props = {
  caId: string;
  caName: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const CsrContent = ({ caId, caName }: Pick<Props, "caId" | "caName">) => {
  const { data: csr, isPending, error } = useGetCaCsr(caId);

  const csrSubject = useMemo(
    () => (csr ? new x509.Pkcs10CertificateRequest(csr).subject : null),
    [csr]
  );

  return (
    <>
      <DialogBody>
        {isPending && (
          <div className="flex h-40 w-full items-center justify-center">
            <Loader />
          </div>
        )}
        {error && (
          <Alert variant="danger">
            <CircleXIcon />
            <AlertTitle>无法生成 CSR</AlertTitle>
            <AlertDescription>{getServerErrorMessage(error, "Try again.")}</AlertDescription>
          </Alert>
        )}
        {csr && (
          <DetailGroup>
            <Detail>
              <DetailLabel>主题</DetailLabel>
              <DetailValue className="font-mono text-xs break-all">{csrSubject}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>CSR</DetailLabel>
              <CodeBlock value={csr} className="max-h-64 break-all whitespace-pre-wrap" />
            </Detail>
          </DetailGroup>
        )}
      </DialogBody>
      <DialogFooter>
        <Button
          variant="project"
          type="button"
          isDisabled={!csr}
          onClick={() => downloadTxtFile(`${caName}.csr`, csr!)}
        >
          <DownloadIcon />
          下载
        </Button>
      </DialogFooter>
    </>
  );
};

export const CaCrossSignedCertCsrDialog = ({ caId, caName, isOpen, onOpenChange }: Props) => (
  <Dialog open={isOpen} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>生成 CSR</DialogTitle>
        <DialogDescription>让您的旧 CA 将此 CSR 签名为 CA 证书。</DialogDescription>
      </DialogHeader>
      <CsrContent caId={caId} caName={caName} />
    </DialogContent>
  </Dialog>
);

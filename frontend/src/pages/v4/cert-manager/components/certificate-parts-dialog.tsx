import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { CopyValue } from "@infisical/cipher/ui/sensitive-editor";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import FileSaver from "file-saver";

import type { TCertificate } from "@app/hooks/api/certificates/types";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { usePkcs12Block } from "./certificate-export";

const PemBlock = ({
  label,
  value,
  fileName,
  sensitiveLabel
}: {
  label: string;
  value: string;
  fileName: string;
  sensitiveLabel?: string;
}) => (
  <CodeBlock
    label={label}
    code={value.trim()}
    copyValue={value}
    copyLabel={`Copy ${label.toLowerCase()}`}
    onCopy={() => saved(`${label} copied`)}
    format="plain"
    maxHeight={176}
    sensitive={Boolean(sensitiveLabel)}
    sensitiveLabel={sensitiveLabel}
    actions={
      <Tooltip content={`下载 ${fileName}`}>
        <Button
          variant="ghost"
          size="icon-sm"
          icon="download"
          iconOnly
          aria-label={`下载 ${fileName}`}
          onClick={() => {
            FileSaver.saveAs(new Blob([value], { type: "text/plain;charset=utf-8" }), fileName);
            saved(`${fileName} downloaded`);
          }}
        >
          下载 {fileName}
        </Button>
      </Tooltip>
    }
  />
);

const CertificateParts = ({ cert, projectId }: { cert: TCertificate; projectId: string }) => {
  const certificates = useV4Adapter("certificates");
  const canReadPrivateKey = !usePkcs12Block(cert, projectId);
  const bundle = certificates.useCertificateBundle(canReadPrivateKey ? cert.serialNumber : "");
  const body = certificates.useCertificateBody(cert.serialNumber);
  const data = bundle.data ?? body.data;
  if (!data && body.error) return <Alert tone="bad">无法加载此证书。</Alert>;
  if (!data) return <Loader label="正在加载证书" />;
  return (
    <Stack gap={16}>
      <Field label="序列号" wide>
        <CopyValue
          value={data.serialNumber}
          label="复制序列号"
          onCopy={() => saved("Serial number copied")}
        >
          <Code>{data.serialNumber}</Code>
        </CopyValue>
      </Field>
      <PemBlock label="证书正文" value={data.certificate} fileName="cert.pem" />
      {data.certificateChain && (
        <PemBlock label="证书链" value={data.certificateChain} fileName="chain.pem" />
      )}
      {data.privateKey && (
        <PemBlock
          label="私钥"
          value={data.privateKey}
          fileName="private_key.pem"
          sensitiveLabel="private key"
        />
      )}
    </Stack>
  );
};

export const CertificatePartsDialog = ({
  cert,
  projectId,
  onClose
}: {
  cert?: TCertificate;
  projectId: string;
  onClose: () => void;
}) => (
  <Dialog open={Boolean(cert)} onOpenChange={(open) => !open && onClose()}>
    {cert && (
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>导出证书</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <CertificateParts cert={cert} projectId={projectId} />
        </DialogBody>
      </DialogContent>
    )}
  </Dialog>
);

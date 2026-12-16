import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Inline, Stack } from "@infisical/cipher/ui/layout";

import type { KmipClientCertificate } from "@app/hooks/api/kmip/types";

const download = (value: string, filename: string) => {
  const url = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const DownloadButton = ({
  value,
  filename,
  label
}: {
  value: string;
  filename: string;
  label: string;
}) => (
  <Button
    variant="ghost"
    size="icon-xs"
    icon="download"
    iconOnly
    onClick={() => download(value, filename)}
  >
    {label}
  </Button>
);

export const KmipCertificateDialog = ({
  certificate,
  onClose
}: {
  certificate: KmipClientCertificate;
  onClose: () => void;
}) => {
  const [revealed, setRevealed] = useState(false);
  const { privateKey } = certificate;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>KMIP 客户端证书</DialogTitle>
          {privateKey && (
            <DialogDescription>
              私钥仅显示一次。关闭前请务必保存。
            </DialogDescription>
          )}
        </DialogHeader>
        <Stack gap={16}>
          <CodeBlock
            label="序列号"
            code={certificate.serialNumber}
            copyLabel="Copy serial number"
          />
          <CodeBlock
            label="证书正文"
            code={certificate.certificate}
            copyLabel="Copy certificate body"
            actions={
              <DownloadButton
                value={certificate.certificate}
                filename="cert.pem"
                label="下载证书正文"
              />
            }
          />
          {certificate.certificateChain && (
            <CodeBlock
              label="证书链"
              code={certificate.certificateChain}
              copyLabel="Copy certificate chain"
              actions={
                <DownloadButton
                  value={certificate.certificateChain}
                  filename="chain.pem"
                  label="下载证书链"
                />
              }
            />
          )}
          {privateKey && (
            <CodeBlock
              label="私钥"
              copyValue={privateKey}
              copyLabel="Copy private key"
              actions={
                <Inline gap={4} wrap={false}>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    icon={revealed ? "eye-off" : "eye"}
                    iconOnly
                    aria-pressed={revealed}
                    onClick={() => setRevealed((current) => !current)}
                  >
                    {revealed ? "隐藏私钥" : "显示私钥"}
                  </Button>
                  <DownloadButton
                    value={privateKey}
                    filename="private_key.txt"
                    label="下载私钥"
                  />
                </Inline>
              }
            >
              {revealed ? privateKey : "•".repeat(48)}
            </CodeBlock>
          )}
        </Stack>
        <DialogFooter>
          <Button variant="primary" onClick={onClose}>
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

import { useState } from "react";
import FileSaver from "file-saver";
import { CheckIcon, CopyIcon, DownloadIcon, EyeIcon, EyeOffIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useTimedReset } from "@app/hooks";
import { KmipClientCertificate } from "@app/hooks/api/kmip/types";

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  certificate: KmipClientCertificate;
};

const CertificateSection = ({
  title,
  value,
  filename,
  isSensitive = false
}: {
  title: string;
  value: string;
  filename?: string;
  isSensitive?: boolean;
}) => {
  const [isRevealed, setIsRevealed] = useState(false);
  const [copyLabel, isCopied, setCopyLabel] = useTimedReset<string>({
    initialState: "Copy to clipboard"
  });

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-normal text-foreground">{title}</h3>
        <div className="flex items-center gap-1">
          {isSensitive && (
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={isRevealed ? `隐藏 ${title}` : `显示 ${title}`}
              onClick={() => setIsRevealed((previous) => !previous)}
            >
              {isRevealed ? <EyeOffIcon /> : <EyeIcon />}
            </IconButton>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label={`复制 ${title}`}
                onClick={async () => {
                  if (!(await copyToClipboardOrNotify(value))) return;
                  setCopyLabel("Copied");
                }}
              >
                {isCopied ? <CheckIcon /> : <CopyIcon />}
              </IconButton>
            </TooltipTrigger>
            <TooltipContent>{copyLabel}</TooltipContent>
          </Tooltip>
          {filename && (
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={`下载 ${title}`}
                  onClick={() =>
                    FileSaver.saveAs(
                      new Blob([value], { type: "text/plain;charset=utf-8" }),
                      filename
                    )
                  }
                >
                  <DownloadIcon />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>下载</TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      <pre className="max-h-56 overflow-auto rounded-md border border-border bg-container p-3 font-mono text-xs break-all whitespace-pre-wrap text-foreground">
        {isSensitive && !isRevealed ? "••••••••••••••••" : value}
      </pre>
    </section>
  );
};

export const KmipClientCertificateModal = ({ isOpen, onOpenChange, certificate }: Props) => {
  if (!certificate) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>KMIP 客户端证书</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <CertificateSection title="序列号" value={certificate.serialNumber} />
          <CertificateSection
            title="证书正文"
            value={certificate.certificate}
            filename="cert.pem"
          />
          {certificate.certificateChain && (
            <CertificateSection
              title="证书链"
              value={certificate.certificateChain}
              filename="chain.pem"
            />
          )}
          {certificate.privateKey && (
            <CertificateSection
              title="证书私钥"
              value={certificate.privateKey}
              filename="private_key.txt"
              isSensitive
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

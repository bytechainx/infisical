import { useState } from "react";
import FileSaver from "file-saver";
import { DownloadIcon, EyeIcon, EyeOffIcon } from "lucide-react";

import {
  CopyButton,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@app/components/v3";

type Props = {
  serialNumber: string;
  certificate: string;
  certificateChain?: string;
  privateKey?: string;
};

const downloadTxtFile = (filename: string, content: string) => {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  FileSaver.saveAs(blob, filename);
};

const CopyAction = ({ value, label }: { value: string; label: string }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <CopyButton value={value} ariaLabel={`Copy ${label}`} variant="ghost-muted" />
    </TooltipTrigger>
    <TooltipContent>复制 {label}</TooltipContent>
  </Tooltip>
);

const PemSection = ({
  title,
  value,
  filename,
  isSensitive
}: {
  title: string;
  value: string;
  filename: string;
  isSensitive?: boolean;
}) => {
  const [isVisible, setIsVisible] = useState(!isSensitive);
  const label = title.toLowerCase();

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">{title}</span>
        <div className="flex items-center gap-1">
          {isSensitive && (
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  aria-label={isVisible ? `隐藏 ${label}` : `显示 ${label}`}
                  variant="ghost-muted"
                  size="xs"
                  onClick={() => setIsVisible((prev) => !prev)}
                >
                  {isVisible ? <EyeOffIcon /> : <EyeIcon />}
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>{isVisible ? "隐藏" : "显示"}</TooltipContent>
            </Tooltip>
          )}
          <CopyAction value={value} label={label} />
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton
                aria-label={`下载 ${label}`}
                variant="ghost-muted"
                size="xs"
                onClick={() => downloadTxtFile(filename, value)}
              >
                <DownloadIcon />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent>下载 {filename}</TooltipContent>
          </Tooltip>
        </div>
      </div>
      {isVisible ? (
        <pre className="max-h-40 thin-scrollbar overflow-auto rounded-md border border-border bg-container px-3 py-2.5 font-mono text-xs leading-relaxed whitespace-pre text-foreground">
          {value}
        </pre>
      ) : (
        <div className="rounded-md border border-border bg-container px-3 py-2.5 font-mono text-xs text-muted select-none">
          ••••••••••••••••••••••••••••••••
        </div>
      )}
    </section>
  );
};

export const CertificateContent = ({
  serialNumber,
  certificate,
  certificateChain,
  privateKey
}: Props) => {
  return (
    <TooltipProvider>
      <div className="flex min-w-0 flex-col gap-5">
        <section>
          <span className="mb-2 block text-sm font-medium text-foreground">序列号</span>
          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-container py-1 pr-1 pl-3">
            <span className="font-mono text-xs break-all text-foreground">{serialNumber}</span>
            <CopyAction value={serialNumber} label="序列号" />
          </div>
        </section>
        <PemSection title="证书正文" value={certificate} filename="cert.pem" />
        {certificateChain && (
          <PemSection title="证书链" value={certificateChain} filename="chain.pem" />
        )}
        {privateKey && (
          <PemSection
            title="私钥"
            value={privateKey}
            filename="private_key.pem"
            isSensitive
          />
        )}
      </div>
    </TooltipProvider>
  );
};

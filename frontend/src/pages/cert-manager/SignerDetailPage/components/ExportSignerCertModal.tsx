import FileSaver from "file-saver";
import { CheckIcon, CopyIcon, DownloadIcon } from "lucide-react";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  PageLoader,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@app/components/v3";
import { useTimedReset } from "@app/hooks";
import { useExportSignerCertificate } from "@app/hooks/api/signers";

type Props = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  signerId: string;
  signerName: string;
};

export const ExportSignerCertModal = ({ isOpen, onOpenChange, signerId, signerName }: Props) => {
  const { data, isLoading } = useExportSignerCertificate(signerId, isOpen);

  const [, didCopySerial, setCopySerialLabel] = useTimedReset<string>({
    initialState: "Copy"
  });
  const [, didCopyPem, setCopyPemLabel] = useTimedReset<string>({
    initialState: "Copy"
  });

  const onCopySerial = async () => {
    if (!data?.serialNumber) return;
    if (!(await copyToClipboardOrNotify(data.serialNumber))) return;
    setCopySerialLabel("Copied");
  };

  const onCopyPem = async () => {
    if (!data?.certificatePem) return;
    if (!(await copyToClipboardOrNotify(data.certificatePem))) return;
    setCopyPemLabel("Copied");
  };

  const onDownload = () => {
    if (!data?.certificatePem) return;
    try {
      const blob = new Blob([data.certificatePem], { type: "application/x-pem-file" });
      FileSaver.saveAs(blob, `${signerName || data.signerName || "signer"}.pem`);
    } catch (err) {
      createNotification({
        type: "error",
        text: err instanceof Error ? err.message : "下载证书失败"
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>导出证书</DialogTitle>
          <DialogDescription>
            签名者的公钥证书。私钥绝不会离开服务器，且不包含在此处。
          </DialogDescription>
        </DialogHeader>

        {isLoading || !data ? (
          <div className="py-8">
            <PageLoader />
          </div>
        ) : (
          <TooltipProvider>
            <div className="flex flex-col gap-5">
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">序列号</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={onCopySerial}
                        aria-label="复制序列号"
                      >
                        {didCopySerial ? <CheckIcon /> : <CopyIcon />}
                        {didCopySerial ? "已复制" : "复制"}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>复制序列号</TooltipContent>
                  </Tooltip>
                </div>
                <div className="rounded-md border border-border bg-surface-base px-3 py-2 font-mono text-xs break-all text-foreground">
                  {data.serialNumber || "—"}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">证书正文</span>
                  <div className="flex items-center gap-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={onCopyPem}
                          aria-label="复制证书 PEM"
                        >
                          {didCopyPem ? <CheckIcon /> : <CopyIcon />}
                          {didCopyPem ? "已复制" : "复制"}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>复制 PEM</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={onDownload}
                          aria-label="下载证书 PEM"
                        >
                          <DownloadIcon />
                          下载
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>下载 .pem</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
                <pre className="max-h-72 thin-scrollbar overflow-y-auto rounded-md border border-border bg-surface-base px-3 py-2.5 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-foreground-secondary">
                  {data.certificatePem}
                </pre>
              </section>
            </div>
          </TooltipProvider>
        )}
      </DialogContent>
    </Dialog>
  );
};

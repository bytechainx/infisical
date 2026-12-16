import { type MouseEvent } from "react";
import { Copy, Info } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { copyToClipboard } from "@app/helpers/clipboard";
import { TEmailDomain, useVerifyEmailDomain } from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

type Props = {
  popUp: UsePopUpState<["verifyDomain"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["verifyDomain"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["verifyDomain"]>, state?: boolean) => void;
};

export const EmailDomainVerificationModal = ({
  popUp,
  handlePopUpClose,
  handlePopUpToggle
}: Props) => {
  const domainData = popUp?.verifyDomain?.data as TEmailDomain | undefined;

  const { mutateAsync: verifyDomain, isPending } = useVerifyEmailDomain();

  const handleCopy = async (text: string, event: MouseEvent<HTMLButtonElement>) => {
    try {
      await copyToClipboard(text, event.currentTarget);
      createNotification({ text: "已复制到剪贴板", type: "info" });
    } catch {
      createNotification({
        text: "无法访问剪贴板。请选中文本并手动复制。",
        type: "error"
      });
    }
  };

  const handleVerify = async () => {
    if (!domainData) return;
    try {
      await verifyDomain({ emailDomainId: domainData.id });
      createNotification({
        text: "域名验证成功！",
        type: "success"
      });
      handlePopUpClose("verifyDomain");
    } catch (error) {
      createNotification({
        text:
          (error as Error)?.message ||
          "验证域名失败。请检查您的 DNS 记录并重试。",
        type: "error"
      });
    }
  };

  const record = domainData?.verificationRecord;

  return (
    <Dialog
      open={popUp?.verifyDomain?.isOpen}
      onOpenChange={(isOpen) => handlePopUpToggle("verifyDomain", isOpen)}
    >
      <DialogContent className="max-w-lg" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>验证邮箱域名</DialogTitle>
          <DialogDescription>
            添加以下 DNS TXT 记录以验证所有权： {domainData?.domain ?? ""}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <DetailGroup className="rounded-md border border-border bg-card p-4">
            <Detail>
              <DetailLabel>记录类型</DetailLabel>
              <DetailValue>{record?.type}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel className="flex items-center justify-between">
                记录名称
                <Tooltip>
                  <TooltipTrigger asChild>
                    <IconButton
                      aria-label="复制记录名称"
                      variant="ghost-muted"
                      size="xs"
                      onClick={(e) => handleCopy(record?.name ?? "", e)}
                    >
                      <Copy />
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent>复制</TooltipContent>
                </Tooltip>
              </DetailLabel>
              <DetailValue>{record?.name}</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel className="flex items-center justify-between">
                记录值
                <Tooltip>
                  <TooltipTrigger asChild>
                    <IconButton
                      aria-label="复制记录值"
                      variant="ghost-muted"
                      size="xs"
                      onClick={(e) => handleCopy(record?.value ?? "", e)}
                    >
                      <Copy />
                    </IconButton>
                  </TooltipTrigger>
                  <TooltipContent>复制</TooltipContent>
                </Tooltip>
              </DetailLabel>
              <DetailValue>{record?.value}</DetailValue>
            </Detail>
          </DetailGroup>
          <Alert variant="warning">
            <Info />
            <AlertTitle>DNS 更改最多可能需要 48 小时才能生效</AlertTitle>
            <AlertDescription>
              大多数更新会在几分钟内生效。验证码将在创建 7 天后过期。
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => handlePopUpClose("verifyDomain")}>
            关闭
          </Button>
          <Button variant="org" isPending={isPending} onClick={handleVerify}>
            验证域名
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

import { useState } from "react";
import { isAxiosError } from "axios";
import { CheckIcon, CopyIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { IconButton, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { useProject } from "@app/context";
import { copyToClipboard } from "@app/helpers/clipboard";
import { useTimedReset } from "@app/hooks";
import { fetchSecretValue } from "@app/hooks/api/dashboard/queries";

type Props = {
  environment: string;
  secretPath: string;
  secretKey: string;
  secretValueHidden: boolean;
};

export const QuickSearchSecretCopyButton = ({
  environment,
  secretPath,
  secretKey,
  secretValueHidden
}: Props) => {
  const { currentProject } = useProject();
  const [isCopied, , setIsCopied] = useTimedReset<boolean>({ initialState: false });
  const [isCopying, setIsCopying] = useState(false);

  const handleCopy = async () => {
    setIsCopying(true);
    try {
      const data = await fetchSecretValue({
        environment,
        secretPath,
        secretKey,
        projectId: currentProject.id
      }).catch((error: unknown) => {
        let message = "Could not load the secret value. Try again.";
        if (isAxiosError<{ message?: string }>(error)) {
          if (error.response?.status === 403) {
            message = "You do not have permission to read this secret value.";
          }
          if (
            typeof error.response?.data?.message === "string" &&
            error.response.data.message.trim()
          ) {
            message = error.response.data.message;
          }
        }
        createNotification({ type: "error", text: message });
      });
      if (!data) return;
      const value = data.valueOverride ?? data.value;
      if (value === undefined) {
        createNotification({
          type: "error",
          text: "密钥值不可用。请刷新结果并重试。"
        });
        return;
      }
      try {
        await copyToClipboard(value);
      } catch {
        createNotification({
          type: "error",
          text: "无法写入剪贴板。请检查浏览器的剪贴板权限并重试。"
        });
        return;
      }
      createNotification({ type: "info", title: "已复制密钥值。", text: "" });
      setIsCopied(true);
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <IconButton
          variant="ghost"
          className="mr-2"
          size="xs"
          isDisabled={secretValueHidden || isCopying}
          aria-label="复制密钥值"
          onClick={(e) => {
            e.stopPropagation();
            handleCopy();
          }}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </IconButton>
      </TooltipTrigger>
      <TooltipContent>
        {secretValueHidden
          ? "您没有权限查看此密钥值"
          : "复制密钥值"}
      </TooltipContent>
    </Tooltip>
  );
};

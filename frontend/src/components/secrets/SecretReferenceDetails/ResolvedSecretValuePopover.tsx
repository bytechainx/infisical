import { useEffect } from "react";
import { AxiosError } from "axios";
import { BracesIcon, ClipboardCheckIcon, CopyIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

import {
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SecretInput,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { copyToClipboard } from "@app/helpers/clipboard";
import { useTimedReset } from "@app/hooks";
import { useGetSecretReferenceTree } from "@app/hooks/api";
import { ApiErrorTypes, TApiErrors } from "@app/hooks/api/types";

type Props = {
  environment: string;
  secretPath: string;
  secretKey: string;
};

type PopoverProps = Props & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDisabled?: boolean;
};

const ResolvedValueContent = ({ environment, secretPath, secretKey }: Props) => {
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const [isCopied, , setIsCopied] = useTimedReset<boolean>({ initialState: false });

  const { data, isPending, isError, error } = useGetSecretReferenceTree({
    secretPath,
    environmentSlug: environment,
    projectId,
    secretKey
  });

  if (isPending) {
    return (
      <div className="p-3">
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  if (isError) {
    const axiosError = error instanceof AxiosError ? error : undefined;
    const apiError = axiosError?.response?.data as TApiErrors | undefined;
    const isForbidden = apiError?.error === ApiErrorTypes.CustomForbiddenError;

    return (
      <p className="p-3 text-sm text-danger">
        {isForbidden
          ? "您没有查看所引用密钥之一的权限。"
          : "解析密钥值失败。"}
      </p>
    );
  }

  const handleCopy = async () => {
    try {
      await copyToClipboard(data?.value ?? "");
      setIsCopied(true);
    } catch {
      // swallow; clipboard unavailable
    }
  };

  return (
    <div className="relative">
      <SecretInput
        aria-label="已解析的密钥值"
        containerClassName="min-h-9 py-2 pr-10 pl-3 font-mono"
        isReadOnly
        isVisible
        value={data?.value ?? ""}
        variant="plain"
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <IconButton
            variant="ghost-muted"
            size="xs"
            className="absolute top-1/2 right-2 -translate-y-1/2"
            onClick={handleCopy}
            aria-label="复制解析后的值"
          >
            {isCopied ? <ClipboardCheckIcon /> : <CopyIcon />}
          </IconButton>
        </TooltipTrigger>
        <TooltipContent>{isCopied ? "已复制" : "复制"}</TooltipContent>
      </Tooltip>
    </div>
  );
};

export const ResolvedSecretValuePopover = ({
  environment,
  secretPath,
  secretKey,
  open,
  onOpenChange,
  isDisabled
}: PopoverProps) => {
  useEffect(() => {
    if (isDisabled && open) onOpenChange(false);
  }, [isDisabled, open, onOpenChange]);

  return (
    <Popover open={open && !isDisabled} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <IconButton
              variant="ghost"
              size="xs"
              className={twMerge("size-7 border-0", isDisabled && "cursor-not-allowed opacity-50")}
              aria-label="查看解析后的密钥值"
              aria-disabled={isDisabled}
              onClick={(e) => {
                e.stopPropagation();
                if (isDisabled) e.preventDefault();
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <BracesIcon className="size-3.5" />
            </IconButton>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {isDisabled ? "保存待定更改以查看解析后的值" : "查看解析后的值"}
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        className="w-96 p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {open && (
          <ResolvedValueContent
            environment={environment}
            secretPath={secretPath}
            secretKey={secretKey}
          />
        )}
      </PopoverContent>
    </Popover>
  );
};

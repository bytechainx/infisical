import { ClipboardCheckIcon, CopyIcon, InfoIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useTimedReset } from "@app/hooks";

type Props = {
  statement: string;
};

export const CreateUserStatementAlert = ({ statement }: Props) => {
  const [, isCopied, setCopyState] = useTimedReset<boolean>({ initialState: false });

  const handleCopy = async () => {
    if (!(await copyToClipboardOrNotify(statement))) return;
    setCopyState(true);
  };

  return (
    <Alert variant="info">
      <InfoIcon />
      <AlertTitle>创建用户语句示例</AlertTitle>
      <AlertDescription className="gap-3">
        <p>Infisical 需要创建两个数据库用户才能进行轮换。</p>
        <p>
          这些用户应完全由 Infisical 管理。在轮换后修改其登录名可能会导致意外故障。
        </p>
        <p>
          以下是创建所需用户的示例语句。您可能需要根据实际需求进行修改。
        </p>
        <div className="relative w-full">
          <pre className="max-h-48 overflow-auto rounded-md border border-border bg-background p-3 pr-10 font-mono text-sm break-words whitespace-pre-wrap text-foreground">
            {statement}
          </pre>
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton
                type="button"
                variant="ghost"
                size="xs"
                className="absolute top-2 right-2 text-muted hover:text-foreground"
                aria-label={isCopied ? "已复制" : "复制语句"}
                onClick={handleCopy}
              >
                {isCopied ? <ClipboardCheckIcon /> : <CopyIcon />}
              </IconButton>
            </TooltipTrigger>
            <TooltipContent>{isCopied ? "已复制" : "复制语句"}</TooltipContent>
          </Tooltip>
        </div>
      </AlertDescription>
    </Alert>
  );
};

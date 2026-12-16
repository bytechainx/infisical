import { AlertTriangle } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";
import { PamAccountWarning } from "@app/hooks/api/pam";

export const AccountMaskingBadge = ({ warnings }: { warnings: PamAccountWarning[] }) => {
  if (!warnings.includes(PamAccountWarning.SessionLogMaskingDegraded)) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="warning">
          <AlertTriangle className="size-3" />
          部分脱敏
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>
          此账户的模板已启用内置检测，但为其提供服务的网关运行的版本不支持该功能。在网关升级之前，录制内容仅使用模板的自定义模式进行脱敏。
        </p>
      </TooltipContent>
    </Tooltip>
  );
};

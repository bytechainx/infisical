import { AlertTriangle } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";

// Purely informational: staleness means the discovery source's latest scan didn't find the account. It is
// deliberately not an accessibility issue, so rotation, session launch, and everything else are unaffected.
export const AccountStaleBadge = ({ isStale }: { isStale: boolean }) => {
  if (!isStale) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="neutral">
          <AlertTriangle className="size-3" />
          已失效
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>
          最新的发现扫描未在该环境中找到此账户。它仍可正常工作（包括轮换和访问），如果确实已不存在，请将其删除。
        </p>
      </TooltipContent>
    </Tooltip>
  );
};

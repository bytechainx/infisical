import { MailIcon } from "lucide-react";

import { Badge, Tooltip, TooltipContent, TooltipTrigger } from "@app/components/v3";

export const PendingInvitationBadge = ({ isPending }: { isPending: boolean }) => {
  if (!isPending) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="info">
          <MailIcon />
          待接受邀请
        </Badge>
      </TooltipTrigger>
      <TooltipContent>接受组织邀请后即可开始访问。</TooltipContent>
    </Tooltip>
  );
};

import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useProject } from "@app/context";
import { getProjectLabel } from "@app/helpers/project";
import { useTimedReset } from "@app/hooks";
import { TWorkspaceUser } from "@app/hooks/api/types";

type Props = {
  membership: TWorkspaceUser;
};

export const ProjectMemberDetailsSection = ({ membership }: Props) => {
  const { currentProject } = useProject();
  const projectLabel = getProjectLabel(currentProject?.type);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_copyId, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_copyEmail, isCopyingEmail, setCopyEmail] = useTimedReset<string>({
    initialState: "Copy email to clipboard"
  });

  const {
    user: { email, username, firstName, lastName, id: userId }
  } = membership;

  const name = firstName || lastName ? `${firstName} ${lastName}`.trim() : null;

  return (
    <Card className="w-full @4xl:max-w-[24rem] @4xl:shrink-0">
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
        <CardDescription>用户成员关系详情</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{name || <span className="text-muted">—</span>}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>ID</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              {membership.user.id}
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    aria-label={isCopyingId ? "已复制用户 ID" : "复制用户 ID 到剪贴板"}
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(userId))) return;
                      setCopyTextId("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                  >
                    {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>
                  {isCopyingId ? "已复制用户 ID" : "复制用户 ID 到剪贴板"}
                </TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>邮箱</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              {email}
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    aria-label={
                      isCopyingEmail ? "已复制用户邮箱" : "复制用户邮箱到剪贴板"
                    }
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(email))) return;
                      setCopyEmail("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                  >
                    {isCopyingEmail ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>
                  {isCopyingEmail ? "已复制用户邮箱" : "复制用户邮箱到剪贴板"}
                </TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          {username !== email && (
            <Detail>
              <DetailLabel>用户名</DetailLabel>
              <DetailValue>{username || <span className="text-muted">—</span>}</DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>{`加入于 ${projectLabel.toLowerCase()}`}</DetailLabel>
            <DetailValue>{format(membership.createdAt, "PPpp")}</DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

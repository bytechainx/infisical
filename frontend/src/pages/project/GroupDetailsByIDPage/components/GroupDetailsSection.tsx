import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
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
import { ProjectPermissionActions, ProjectPermissionSub, useProject } from "@app/context";
import { getProjectLabel } from "@app/helpers/project";
import { useTimedReset } from "@app/hooks";
import { TGroupMembership } from "@app/hooks/api/groups/types";
import { GroupRoles } from "@app/pages/project/AccessControlPage/components/GroupsTab/components/GroupsSection/GroupRoles";

type Props = {
  groupMembership: TGroupMembership;
};

export const GroupDetailsSection = ({ groupMembership }: Props) => {
  const { group } = groupMembership;
  const { currentProject } = useProject();
  const projectLabel = getProjectLabel(currentProject?.type);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });

  return (
    <Card className="w-full @4xl:max-w-[24rem] @4xl:shrink-0">
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
        <CardDescription>用户组详情</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{group.name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>ID</DetailLabel>
            <DetailValue className="flex items-center gap-x-1 font-mono">
              {group.id}
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(group.id))) return;
                      setCopyTextId("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                    aria-label="复制组 ID"
                  >
                    {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>{isCopyingId ? "已复制用户组 ID" : "复制组 ID"}</TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>{`${projectLabel} 角色`}</DetailLabel>
            <DetailValue>
              <ProjectPermissionCan
                I={ProjectPermissionActions.Edit}
                a={ProjectPermissionSub.Groups}
              >
                {(isAllowed) => (
                  <GroupRoles
                    roles={groupMembership.roles}
                    groupId={groupMembership.group.id}
                    groupName={groupMembership.group.name}
                    disableEdit={!isAllowed}
                  />
                )}
              </ProjectPermissionCan>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>{`加入于 ${projectLabel.toLowerCase()}`}</DetailLabel>
            <DetailValue>{format(groupMembership.createdAt, "PPpp")}</DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

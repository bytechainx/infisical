import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon, PencilIcon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailGroup,
  DetailLabel,
  DetailValue,
  IconButton,
  OrgIcon,
  SubOrgIcon,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { OrgPermissionGroupActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useTimedReset } from "@app/hooks";
import { useGetGroupById } from "@app/hooks/api/";
import { UsePopUpState } from "@app/hooks/usePopUp";

type Props = {
  groupId: string;
  handlePopUpOpen: (popUpName: keyof UsePopUpState<["groupCreateUpdate"]>, data?: object) => void;
  canEditGroup?: boolean;
};

export const GroupDetailsSection = ({ groupId, handlePopUpOpen, canEditGroup = true }: Props) => {
  const { data } = useGetGroupById(groupId);
  const { currentOrg, isSubOrganization } = useOrganization();

  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });

  const [, isCopyingSlug, setCopyTextSlug] = useTimedReset<string>({
    initialState: "Copy slug to clipboard"
  });

  return data ? (
    <Card className="w-full @4xl:max-w-[24rem] @4xl:shrink-0">
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
        <CardDescription>用户组详情</CardDescription>
        {canEditGroup && (
          <CardAction>
            <OrgPermissionCan I={OrgPermissionGroupActions.Edit} a={OrgPermissionSubjects.Groups}>
              {(isAllowed) => (
                <IconButton
                  isDisabled={!isAllowed}
                  onClick={() => {
                    handlePopUpOpen("groupCreateUpdate", {
                      groupId,
                      name: data.group.name,
                      slug: data.group.slug,
                      role: data.group.roleId || data.group.role
                    });
                  }}
                  size="xs"
                  variant="outline"
                >
                  <PencilIcon />
                </IconButton>
              )}
            </OrgPermissionCan>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{data.group.name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>ID</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              {data.group.id}
              <Tooltip hoverable delayDuration={50}>
                <TooltipTrigger asChild>
                  <IconButton
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(data.group.id))) return;
                      setCopyTextId("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                  >
                    {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>复制用户组 ID 到剪贴板</TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>标识</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              {data.group.slug}
              <Tooltip hoverable delayDuration={50}>
                <TooltipTrigger asChild>
                  <IconButton
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(data.group.slug))) return;
                      setCopyTextSlug("Copied");
                    }}
                    variant="ghost"
                    size="xs"
                  >
                    {isCopyingSlug ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>复制 Slug 到剪贴板</TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>组织角色</DetailLabel>
            <DetailValue>{data.group.role}</DetailValue>
          </Detail>
          {isSubOrganization && currentOrg && (
            <Detail>
              <DetailLabel>管理者</DetailLabel>
              <DetailValue>
                {data.group.orgId === currentOrg.id ? (
                  <Badge variant="sub-org">
                    <SubOrgIcon />
                    子组织
                  </Badge>
                ) : (
                  <Badge variant="org">
                    <OrgIcon />
                    根组织
                  </Badge>
                )}
              </DetailValue>
            </Detail>
          )}
          <Detail>
            <DetailLabel>已创建</DetailLabel>
            <DetailValue>{format(data.group.createdAt, "PPpp")}</DetailValue>
          </Detail>
        </DetailGroup>
      </CardContent>
    </Card>
  ) : (
    <div />
  );
};

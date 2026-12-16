import { subject } from "@casl/ability";
import { format } from "date-fns";
import { CheckIcon, ClipboardListIcon, EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";

import { copyToClipboardOrNotify } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionCertificatePolicyActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { useTimedReset } from "@app/hooks";
import { TCertificatePolicy } from "@app/hooks/api/certificatePolicies";

type Props = {
  policy: TCertificatePolicy;
  onEdit: () => void;
  onDelete: () => void;
};

export const PolicyDetailsSection = ({ policy, onEdit, onDelete }: Props) => {
  const [, isCopyingId, setCopyTextId] = useTimedReset<string>({
    initialState: "Copy ID to clipboard"
  });

  return (
    <Card className="w-full">
      <CardHeader className="border-b">
        <CardTitle>详情</CardTitle>
        <CardDescription>证书策略详情</CardDescription>
        <CardAction>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton variant="ghost" size="xs" aria-label="策略选项">
                <EllipsisIcon />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-40" align="end" sideOffset={2}>
              <ProjectPermissionCan
                I={ProjectPermissionCertificatePolicyActions.Edit}
                a={subject(ProjectPermissionSub.CertificatePolicies, { name: policy.name })}
              >
                {(canEdit) => (
                  <DropdownMenuItem isDisabled={!canEdit} onClick={onEdit}>
                    <PencilIcon />
                    编辑策略
                  </DropdownMenuItem>
                )}
              </ProjectPermissionCan>
              <ProjectPermissionCan
                I={ProjectPermissionCertificatePolicyActions.Delete}
                a={subject(ProjectPermissionSub.CertificatePolicies, { name: policy.name })}
              >
                {(canDelete) => (
                  <DropdownMenuItem variant="danger" isDisabled={!canDelete} onClick={onDelete}>
                    <Trash2Icon />
                    删除策略
                  </DropdownMenuItem>
                )}
              </ProjectPermissionCan>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DetailGroup>
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{policy.name}</DetailValue>
          </Detail>

          <Detail>
            <DetailLabel>策略 ID</DetailLabel>
            <DetailValue className="flex items-center gap-x-1">
              <span className="break-all">{policy.id}</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    variant="ghost"
                    size="xs"
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(policy.id))) return;
                      setCopyTextId("Copied");
                    }}
                  >
                    {isCopyingId ? <CheckIcon /> : <ClipboardListIcon className="text-label" />}
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>{isCopyingId ? "已复制" : "复制 ID 到剪贴板"}</TooltipContent>
              </Tooltip>
            </DetailValue>
          </Detail>

          {policy.description && (
            <Detail>
              <DetailLabel>描述</DetailLabel>
              <DetailValue>{policy.description}</DetailValue>
            </Detail>
          )}

          {policy.createdAt && (
            <Detail>
              <DetailLabel>已创建</DetailLabel>
              <DetailValue>
                {format(new Date(policy.createdAt), "MMM d, yyyy 'at' h:mm a")}
              </DetailValue>
            </Detail>
          )}

          {policy.updatedAt && (
            <Detail>
              <DetailLabel>最后更新</DetailLabel>
              <DetailValue>
                {format(new Date(policy.updatedAt), "MMM d, yyyy 'at' h:mm a")}
              </DetailValue>
            </Detail>
          )}
        </DetailGroup>
      </CardContent>
    </Card>
  );
};

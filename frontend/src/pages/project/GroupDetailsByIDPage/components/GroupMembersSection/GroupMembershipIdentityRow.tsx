import { EllipsisIcon, HardDriveIcon } from "lucide-react";

import { ProjectPermissionCan } from "@app/components/permissions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  TableCell,
  TableRow
} from "@app/components/v3";
import { ProjectPermissionIdentityActions, ProjectPermissionSub } from "@app/context";
import { TGroupMemberMachineIdentity } from "@app/hooks/api/groups/types";

type Props = {
  identity: TGroupMemberMachineIdentity;
  canAssumePrivileges: boolean;
  onAssumePrivileges: (identityId: string) => void;
};

export const GroupMembershipIdentityRow = ({
  identity: {
    machineIdentity: { name },
    joinedGroupAt,
    id
  },
  canAssumePrivileges,
  onAssumePrivileges
}: Props) => {
  return (
    <TableRow>
      <TableCell>
        <HardDriveIcon size={14} className="text-muted" />
      </TableCell>
      <TableCell isTruncatable>{name}</TableCell>
      <TableCell>{new Date(joinedGroupAt).toLocaleDateString()}</TableCell>
      {canAssumePrivileges && (
        <TableCell>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton
                variant="ghost"
                size="xs"
                aria-label={`机器身份 ${name} 的操作`}
              >
                <EllipsisIcon />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <ProjectPermissionCan
                I={ProjectPermissionIdentityActions.AssumePrivileges}
                a={ProjectPermissionSub.Identity}
              >
                {(isAllowed) => {
                  return (
                    <DropdownMenuItem
                      onClick={() => onAssumePrivileges(id)}
                      isDisabled={!isAllowed}
                    >
                      临时提权
                    </DropdownMenuItem>
                  );
                }}
              </ProjectPermissionCan>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      )}
    </TableRow>
  );
};

import { useEffect, useState } from "react";

import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useProject, useUser } from "@app/context";
import { useUpdatePamProductUserMember } from "@app/hooks/api/pam";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import { TWorkspaceUser } from "@app/hooks/api/users/types";

import { ProductRoleOptionList } from "./ProductRoleOptionList";

type Props = {
  member: TWorkspaceUser | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export const MemberRoleModal = ({ member, isOpen, onOpenChange }: Props) => {
  const { currentProject } = useProject();
  const { user } = useUser();
  const updateRole = useUpdatePamProductUserMember();

  const currentRole = member?.roles?.[0]?.role ?? ProjectMembershipRole.Member;
  const [selectedRole, setSelectedRole] = useState<string>(currentRole);

  useEffect(() => {
    if (member) {
      setSelectedRole(member.roles?.[0]?.role ?? ProjectMembershipRole.Member);
    }
  }, [member]);

  if (!member) return null;

  const isSelf = member.user.id === user?.id;

  const displayName =
    member.user.firstName || member.user.lastName
      ? `${member.user.firstName ?? ""} ${member.user.lastName ?? ""}`.trim()
      : member.user.username;

  const hasChanges = selectedRole !== currentRole;

  const handleSave = () => {
    updateRole.mutate(
      {
        projectId: currentProject.id,
        userId: member.user.id,
        role: selectedRole
      },
      {
        onSuccess: () => {
          createNotification({ text: "角色已更新", type: "success" });
          onOpenChange(false);
        }
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>编辑角色</DialogTitle>
          <DialogDescription>更新以下对象的产品角色 {displayName}.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {isSelf ? (
            <p className="text-sm text-muted">
              您不能修改自己的成员身份。请联系管理员进行更改。
            </p>
          ) : (
            <ProjectPermissionCan I={ProjectPermissionActions.Edit} a={ProjectPermissionSub.Member}>
              {(isAllowed) => (
                <ProductRoleOptionList
                  value={selectedRole}
                  onChange={setSelectedRole}
                  isDisabled={!isAllowed}
                />
              )}
            </ProjectPermissionCan>
          )}
        </div>

        {!isSelf && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button
              variant="pam"
              isDisabled={!hasChanges}
              isPending={updateRole.isPending}
              onClick={handleSave}
            >
              保存
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

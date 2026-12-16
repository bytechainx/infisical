import { PlusIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { OrgPermissionGroupActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import {
  useOidcManageGroupMembershipsEnabled,
  useRemoveIdentityFromGroup,
  useRemoveUserFromGroup
} from "@app/hooks/api";
import { GroupMemberType } from "@app/hooks/api/groups/types";
import { usePopUp } from "@app/hooks/usePopUp";

import { AddGroupMembersModal } from "../AddGroupMemberModal";
import { GroupMembersTable } from "./GroupMembersTable";

type Props = {
  groupId: string;
  groupSlug: string;
  isLinkedGroup?: boolean;
};

type RemoveMemberData =
  | { memberType: GroupMemberType.USER; username: string }
  | { memberType: GroupMemberType.MACHINE_IDENTITY; identityId: string; name: string };

export const GroupMembersSection = ({ groupId, groupSlug, isLinkedGroup = false }: Props) => {
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "addGroupMembers",
    "removeMemberFromGroup"
  ] as const);

  const { currentOrg } = useOrganization();

  const { data: isOidcManageGroupMembershipsEnabled = false } =
    useOidcManageGroupMembershipsEnabled(currentOrg.id);

  const { mutateAsync: removeUserFromGroupMutateAsync } = useRemoveUserFromGroup();
  const { mutateAsync: removeIdentityFromGroupMutateAsync } = useRemoveIdentityFromGroup();

  const handleRemoveMemberFromGroup = async (memberData: RemoveMemberData) => {
    if (memberData.memberType === GroupMemberType.USER) {
      await removeUserFromGroupMutateAsync({
        groupId,
        username: memberData.username,
        slug: groupSlug
      });

      createNotification({
        text: `已成功从用户组中移除用户 ${memberData.username}`,
        type: "success"
      });
    } else {
      await removeIdentityFromGroupMutateAsync({
        groupId,
        identityId: memberData.identityId,
        slug: groupSlug
      });

      createNotification({
        text: `已成功从用户组中移除身份 ${memberData.name}`,
        type: "success"
      });
    }

    handlePopUpToggle("removeMemberFromGroup", false);
  };

  const getMemberName = (memberData: RemoveMemberData) => {
    if (!memberData) return "";
    if (memberData.memberType === GroupMemberType.USER) {
      return memberData.username;
    }
    return memberData.name;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>用户组成员</CardTitle>
          <CardDescription>管理此用户组的成员</CardDescription>
          <CardAction>
            {!isLinkedGroup && (
              <OrgPermissionCan I={OrgPermissionGroupActions.Edit} a={OrgPermissionSubjects.Groups}>
                {(isAllowed) => (
                  <Button
                    isDisabled={!isAllowed}
                    onClick={() => {
                      handlePopUpOpen("addGroupMembers", {
                        groupId,
                        slug: groupSlug
                      });
                    }}
                    size="xs"
                    variant="outline"
                  >
                    <PlusIcon />
                    添加成员
                  </Button>
                )}
              </OrgPermissionCan>
            )}
          </CardAction>
        </CardHeader>
        <CardContent>
          <GroupMembersTable
            groupId={groupId}
            groupSlug={groupSlug}
            handlePopUpOpen={handlePopUpOpen}
            isLinkedGroup={isLinkedGroup}
          />
        </CardContent>
      </Card>
      <AddGroupMembersModal
        popUp={popUp}
        handlePopUpToggle={handlePopUpToggle}
        isOidcManageGroupMembershipsEnabled={isOidcManageGroupMembershipsEnabled}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.removeMemberFromGroup.isOpen}
        title={`确定要将 ${getMemberName(popUp?.removeMemberFromGroup?.data)} 从用户组中移除吗？`}
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("removeMemberFromGroup", isOpen)}
        confirmKey="confirm"
        onConfirm={() => {
          const memberData = popUp?.removeMemberFromGroup?.data as RemoveMemberData;
          return handleRemoveMemberFromGroup(memberData);
        }}
      />
    </>
  );
};

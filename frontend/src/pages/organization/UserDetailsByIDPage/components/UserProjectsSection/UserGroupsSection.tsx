import { useCallback } from "react";

import { createNotification } from "@app/components/notifications";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmationAlertDialog
} from "@app/components/v3";
import { useRemoveUserFromGroup } from "@app/hooks/api";
import { OrgUser } from "@app/hooks/api/users/types";
import { usePopUp } from "@app/hooks/usePopUp";

import { UserGroupsTable } from "./UserGroupsTable";

type Props = {
  orgMembership: OrgUser;
};

export const UserGroupsSection = ({ orgMembership }: Props) => {
  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "removeUserFromGroup"
  ] as const);

  const { mutateAsync: removeUserFromGroup } = useRemoveUserFromGroup();

  const handleRemoveUserFromGroup = useCallback(
    async (groupId: string, groupSlug: string) => {
      await removeUserFromGroup({
        groupId,
        slug: groupSlug,
        username: orgMembership.user.username
      });

      createNotification({
        type: "success",
        text: "已成功从用户组移除用户"
      });

      handlePopUpClose("removeUserFromGroup");
    },
    [orgMembership, handlePopUpClose, createNotification]
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>组</CardTitle>
          <CardDescription>管理用户组成员资格</CardDescription>
        </CardHeader>
        <CardContent>
          <UserGroupsTable orgMembership={orgMembership} handlePopUpOpen={handlePopUpOpen} />
        </CardContent>
      </Card>

      <ConfirmationAlertDialog
        isOpen={popUp.removeUserFromGroup.isOpen}
        title="确定要将用户从用户组中取消分配吗？"
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("removeUserFromGroup", isOpen)}
        confirmKey="confirm"
        onConfirm={() => {
          const popupData = popUp?.removeUserFromGroup?.data as {
            groupId: string;
            groupSlug: string;
          };

          return handleRemoveUserFromGroup(popupData.groupId, popupData.groupSlug);
        }}
      />
    </>
  );
};

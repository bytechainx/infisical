import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
  Toggle
} from "@app/components/v3";
import { OrgPermissionActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useUpdateOrg } from "@app/hooks/api";

export const SecretSharingAllowShareToAnyone = () => {
  const { currentOrg } = useOrganization();
  const { mutateAsync } = useUpdateOrg();

  const handleSecretSharingToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;

    await mutateAsync({
      orgId: currentOrg.id,
      allowSecretSharingOutsideOrganization: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} 向此组织外部成员共享密钥`,
      type: "success"
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          允许将密钥共享给此组织外部的成员
        </CardTitle>
        <CardDescription>
          启用后，团队成员将能够向此组织外部的成员共享密钥
        </CardDescription>
        <CardAction>
          <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Settings}>
            {(isAllowed) => (
              <Toggle
                variant="project"
                id="enable-secret-sharing-outside-org"
                onCheckedChange={(value) => handleSecretSharingToggle(value)}
                checked={currentOrg?.allowSecretSharingOutsideOrganization ?? false}
                disabled={!isAllowed}
              />
            )}
          </OrgPermissionCan>
        </CardAction>
      </CardHeader>
    </Card>
  );
};

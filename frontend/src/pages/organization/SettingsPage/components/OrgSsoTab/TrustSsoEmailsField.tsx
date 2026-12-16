import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import { Field, FieldContent, FieldDescription, FieldTitle, Toggle } from "@app/components/v3";
import { OrgPermissionSsoActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { isInfisicalCloud } from "@app/helpers/platform";
import { useUpdateOrgSsoSettings } from "@app/hooks/api";

export const TrustSsoEmailsField = () => {
  const { currentOrg } = useOrganization();
  const { mutateAsync } = useUpdateOrgSsoSettings();

  if (isInfisicalCloud()) return null;

  const handleToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;

    await mutateAsync({ trustSsoEmails: value });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} 跳过邮箱验证`,
      type: "success"
    });
  };

  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldTitle>跳过邮箱验证</FieldTitle>
        <FieldDescription>
          首次通过 SAML 或 OIDC 登录的成员不会收到验证码。仅当您的身份提供商验证其发送的每个电子邮件地址时，才开启此选项。
        </FieldDescription>
      </FieldContent>
      <OrgPermissionCan I={OrgPermissionSsoActions.Edit} a={OrgPermissionSubjects.Sso}>
        {(isAllowed) => (
          <Toggle
            id="trust-sso-emails"
            variant="org"
            checked={currentOrg?.trustSsoEmails ?? false}
            onCheckedChange={handleToggle}
            disabled={!isAllowed}
          />
        )}
      </OrgPermissionCan>
    </Field>
  );
};

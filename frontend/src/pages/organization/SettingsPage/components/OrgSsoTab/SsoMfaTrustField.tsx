import { MfaEnforcementUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Badge,
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionSsoActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useUpdateOrgSsoSettings } from "@app/hooks/api";
import { SsoMfaTrust } from "@app/hooks/api/organization/types";
import { usePopUp } from "@app/hooks/usePopUp";

export const SsoMfaTrustField = () => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["upgradePlan"] as const);
  const { mutateAsync } = useUpdateOrgSsoSettings();
  const isTrustOn = currentOrg?.ssoMfaTrust === SsoMfaTrust.Signal;

  const handleToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    if (value && !subscription?.enforceMfa) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await mutateAsync({
      ssoMfaTrust: value ? SsoMfaTrust.Signal : SsoMfaTrust.None
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} IdP MFA 信任`,
      type: "success"
    });
  };

  return (
    <>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>
            信任 IdP MFA
            {!currentOrg?.enforceMfa && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="shaded">无效果</Badge>
                </TooltipTrigger>
                <TooltipContent>
                  在“安全”设置中开启“强制 MFA”后生效。在此之前，每次登录仍按常规方式提示。
                </TooltipContent>
              </Tooltip>
            )}
          </FieldTitle>
          <FieldDescription>
            对于已在 IdP 完成 MFA 的 SAML 和 OIDC 登录，跳过 Infisical MFA 验证提示。
          </FieldDescription>
        </FieldContent>
        <OrgPermissionCan I={OrgPermissionSsoActions.Edit} a={OrgPermissionSubjects.Sso}>
          {(isAllowed) => (
            <Toggle
              id="trust-idp-mfa"
              variant="org"
              checked={isTrustOn}
              onCheckedChange={handleToggle}
              disabled={!isAllowed}
            />
          )}
        </OrgPermissionCan>
      </Field>
      <UpgradeGate
        paywallKey="organization.org-sso-mfa"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...MfaEnforcementUpgradeIntent,
          isEnterpriseFeature: false
        }}
      />
    </>
  );
};

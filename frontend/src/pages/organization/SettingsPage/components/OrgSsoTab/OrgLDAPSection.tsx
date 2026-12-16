import type { JSX } from "react";
import { ArrowLeftRight, MoreHorizontal, Pencil } from "lucide-react";

import { LdapUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  IconButton,
  Toggle
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useGetLDAPConfig, useUpdateLDAPConfig } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { LDAPGroupMapModal } from "./LDAPGroupMapModal";
import { LDAPModal } from "./LDAPModal";

type Props = {
  onSwitchProvider?: () => void;
};

export const OrgLDAPSection = ({ onSwitchProvider }: Props): JSX.Element => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();

  const { data } = useGetLDAPConfig(currentOrg?.id ?? "");

  const { mutateAsync } = useUpdateLDAPConfig();
  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "addLDAP",
    "ldapGroupMap",
    "deleteLdapGroupMap",
    "upgradePlan"
  ] as const);

  const handleLDAPToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    if (!subscription?.ldap) {
      handlePopUpOpen("upgradePlan", {
        isEnterpriseFeature: true
      });
      return;
    }

    await mutateAsync({
      organizationId: currentOrg?.id,
      isActive: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} LDAP`,
      type: "success"
    });
  };

  const addLDAPBtnClick = () => {
    if (subscription?.ldap) {
      handlePopUpOpen("addLDAP");
    } else {
      handlePopUpOpen("upgradePlan", {
        isEnterpriseFeature: true
      });
    }
  };

  const openLDAPGroupMapModal = () => {
    if (!subscription?.ldap) {
      handlePopUpOpen("upgradePlan", {
        isEnterpriseFeature: true
      });
      return;
    }

    handlePopUpOpen("ldapGroupMap");
  };

  const isGoogleOAuthEnabled = currentOrg.googleSsoAuthEnforced;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>LDAP</CardTitle>
          <CardDescription>管理 LDAP 身份验证配置。</CardDescription>
          <CardAction>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton variant="ghost" size="sm" aria-label="LDAP 配置选项">
                  <MoreHorizontal />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <OrgPermissionCan I={OrgPermissionActions.Create} a={OrgPermissionSubjects.Ldap}>
                  {(isAllowed) => (
                    <DropdownMenuItem isDisabled={!isAllowed} onClick={addLDAPBtnClick}>
                      <Pencil />
                      编辑配置
                    </DropdownMenuItem>
                  )}
                </OrgPermissionCan>
                {onSwitchProvider && (
                  <OrgPermissionCan I={OrgPermissionActions.Delete} a={OrgPermissionSubjects.Ldap}>
                    {(isAllowed) => (
                      <DropdownMenuItem isDisabled={!isAllowed} onClick={onSwitchProvider}>
                        <ArrowLeftRight />
                        切换方式
                      </DropdownMenuItem>
                    )}
                  </OrgPermissionCan>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {data && (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>启用 LDAP</FieldTitle>
                  <FieldDescription>
                    允许成员使用 LDAP 登录 Infisical。
                  </FieldDescription>
                </FieldContent>
                <OrgPermissionCan
                  I={OrgPermissionActions.Edit}
                  a={OrgPermissionSubjects.Ldap}
                  tooltipProps={{
                    className: "max-w-sm",
                    side: "left"
                  }}
                  allowedLabel={
                    isGoogleOAuthEnabled
                      ? "You cannot enable LDAP SSO while Google OAuth is enforced. Disable Google OAuth enforcement to enable LDAP SSO."
                      : undefined
                  }
                  renderTooltip={isGoogleOAuthEnabled}
                >
                  {(isAllowed) => (
                    <div>
                      <Toggle
                        id="enable-ldap-sso"
                        variant="org"
                        checked={data.isActive}
                        onCheckedChange={(value) => handleLDAPToggle(value)}
                        disabled={!isAllowed || isGoogleOAuthEnabled}
                      />
                    </div>
                  )}
                </OrgPermissionCan>
              </Field>
            )}
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>LDAP 用户组映射</FieldTitle>
                <FieldDescription>
                  管理 LDAP 用户组如何映射到 Infisical 中的内部用户组。
                </FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Create} a={OrgPermissionSubjects.Ldap}>
                {(isAllowed) => (
                  <Button variant="outline" isDisabled={!isAllowed} onClick={openLDAPGroupMapModal}>
                    配置
                  </Button>
                )}
              </OrgPermissionCan>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <LDAPModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <LDAPGroupMapModal
        popUp={popUp}
        handlePopUpOpen={handlePopUpOpen}
        handlePopUpToggle={handlePopUpToggle}
      />
      <UpgradeGate
        paywallKey="organization.org-ldap.section"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...LdapUpgradeIntent,
          isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
        }}
      />
    </>
  );
};

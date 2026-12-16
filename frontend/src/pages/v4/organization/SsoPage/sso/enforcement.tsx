import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle
} from "@infisical/cipher/ui/field";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { TooltipText } from "@infisical/cipher/ui/tooltip";
import { Link } from "@tanstack/react-router";

import {
  SsoEnforcementUpgradeIntent,
  MfaEnforcementUpgradeIntent
} from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionSsoActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { isInfisicalCloud } from "@app/helpers/platform";
import { SsoMfaTrust } from "@app/hooks/api/organization/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { Gate, RESTRICTED } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";
import { orgHref, useGo } from "../../../links";

export type EnforcementSectionProps = {
  isSamlConfigured: boolean;
  isOidcConfigured: boolean;
  isLdapConfigured: boolean;
  isGoogleConfigured: boolean;
  isSamlActive: boolean;
  isOidcActive: boolean;
  isLdapActive: boolean;
};

enum EnforceAuthType {
  SAML = "saml",
  GOOGLE = "google",
  OIDC = "oidc",
  LDAP = "ldap"
}

const enforcementLabels: Record<EnforceAuthType, string> = {
  [EnforceAuthType.SAML]: "SAML",
  [EnforceAuthType.GOOGLE]: "Google",
  [EnforceAuthType.OIDC]: "OIDC",
  [EnforceAuthType.LDAP]: "LDAP"
};

const upgradeDescriptions: Record<string, string> = {
  "enforce SAML SSO": "Require SAML single sign-on for organization members.",
  "enforce LDAP": "Require LDAP sign-in for organization members.",
  "enforce Google OAuth": "Require Google sign-in for organization members.",
  "OIDC SSO": "Authenticate organization members with OIDC single sign-on.",
  "Admin SSO Bypass": "Allow organization admins to sign in without single sign-on."
};

type SettingKey = EnforceAuthType | "bypass" | "mfaTrust" | "trustSsoEmails";

const SettingRow = ({
  id,
  title,
  badge,
  description,
  checked,
  pending,
  disabledReason,
  onChange
}: {
  id: string;
  title: string;
  badge?: React.ReactNode;
  description: React.ReactNode;
  checked: boolean;
  pending: boolean;
  disabledReason?: string;
  onChange: (value: boolean) => void;
}) => (
  <Field orientation="horizontal">
    <FieldContent>
      <FieldTitle>
        <span id={`${id}-title`}>{title}</span>
        {badge}
      </FieldTitle>
      <FieldDescription>{description}</FieldDescription>
    </FieldContent>
    <Gate allowed={!disabledReason} reason={disabledReason}>
      <Switch
        id={id}
        aria-labelledby={`${id}-title`}
        checked={checked}
        disabled={Boolean(disabledReason) || pending}
        onChange={onChange}
      />
    </Gate>
  </Field>
);

export const EnforcementSection = ({
  isSamlConfigured,
  isOidcConfigured,
  isLdapConfigured,
  isGoogleConfigured,
  isSamlActive,
  isOidcActive,
  isLdapActive
}: EnforcementSectionProps) => {
  const orgId = useOrgId();
  const go = useGo();
  const org = useV4Adapter("org");
  const { data: currentOrg } = org.useOrganization(orgId);
  const { data: subscription } = useV4Adapter("sso").useSubscription(orgId);
  const updateSsoSettings = org.useUpdateSsoSettings();
  const logout = org.useLogout();
  const { permission } = useOrgPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();

  const [pendingKey, setPendingKey] = useState<SettingKey | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [bypassEnabledInModal, setBypassEnabledInModal] = useState(false);
  const [enforcementTypeInModal, setEnforcementTypeInModal] = useState<EnforceAuthType | null>(
    null
  );

  const canEditSso = permission.can(OrgPermissionSsoActions.Edit, OrgPermissionSubjects.Sso);

  const openUpgrade = (featureName: string, planName: string) =>
    openUpgradeGate({
      paywallKey: "organization.org-general-auth",
      intent: {
        ...SsoEnforcementUpgradeIntent,
        description: upgradeDescriptions[featureName] ?? SsoEnforcementUpgradeIntent.description,
        isEnterpriseFeature: planName === "Enterprise"
      }
    });

  const closeConfirmation = () => {
    setBypassEnabledInModal(currentOrg?.bypassOrgAuthEnabled ?? false);
    setEnforcementTypeInModal(null);
  };

  const runSetting = async (key: SettingKey, action: () => Promise<void>) => {
    setPendingKey(key);
    try {
      await action();
    } catch (error) {
      failed("Failed to update organization authentication settings", error);
    } finally {
      setPendingKey(null);
    }
  };

  const handleEnforceSsoConfirm = async () => {
    if (!currentOrg?.id || !enforcementTypeInModal) return;
    setConfirmPending(true);
    try {
      // One request, so a rejected enforcement does not leave bypass switched on.
      const bypassChange =
        bypassEnabledInModal && !currentOrg.bypassOrgAuthEnabled
          ? { bypassOrgAuthEnabled: true }
          : {};

      if (enforcementTypeInModal === EnforceAuthType.SAML) {
        await updateSsoSettings.mutateAsync({
          orgId: currentOrg.id,
          authEnforced: true,
          ...bypassChange
        });
        saved("Successfully enabled org-level SAML SSO enforcement");
        setConfirmPending(false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);
        await logout.mutateAsync();
        window.open(`/api/v1/sso/redirect/saml2/organizations/${currentOrg.slug}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.GOOGLE) {
        await updateSsoSettings.mutateAsync({
          orgId: currentOrg.id,
          googleSsoAuthEnforced: true,
          ...bypassChange
        });
        saved("Successfully enabled org-level Google SSO enforcement");
        setConfirmPending(false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);
        await logout.mutateAsync();
        window.open(`/api/v1/sso/redirect/google?org_slug=${currentOrg.slug}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.LDAP) {
        await updateSsoSettings.mutateAsync({
          orgId: currentOrg.id,
          authEnforced: true,
          ...bypassChange
        });
        saved("Successfully enabled org-level LDAP enforcement");
        setConfirmPending(false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);
        await logout.mutateAsync();
        window.open(`/login/ldap?organizationSlug=${encodeURIComponent(currentOrg.slug)}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.OIDC) {
        await updateSsoSettings.mutateAsync({
          orgId: currentOrg.id,
          authEnforced: true,
          ...bypassChange
        });
        saved("Successfully enabled org-level OIDC SSO enforcement");
        setConfirmPending(false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);
        await logout.mutateAsync();
        window.open(`/api/v1/sso/oidc/login?orgSlug=${currentOrg.slug}`);
        window.close();
      }
    } catch (error) {
      failed("Failed to enable SSO enforcement", error);
    } finally {
      setConfirmPending(false);
    }
  };

  const handleEnforceOrgAuthToggle = async (value: boolean, type: EnforceAuthType) => {
    if (!currentOrg?.id) return;

    if (type === EnforceAuthType.SAML) {
      if (value && !subscription?.samlSSO) {
        openUpgrade("enforce SAML SSO", "Pro");
        return;
      }
      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.SAML);
        return;
      }
      await runSetting(type, async () => {
        await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, authEnforced: value });
        saved("Successfully disabled org-level SAML SSO enforcement");
      });
      return;
    }

    if (type === EnforceAuthType.GOOGLE) {
      if (value && !subscription?.enforceGoogleSSO) {
        openUpgrade("enforce Google OAuth", "Advanced");
        return;
      }
      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.GOOGLE);
        return;
      }
      await runSetting(type, async () => {
        await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, googleSsoAuthEnforced: value });
        saved("Successfully disabled org-level Google SSO enforcement");
      });
      return;
    }

    if (type === EnforceAuthType.LDAP) {
      if (value && !subscription?.ldap) {
        openUpgrade("enforce LDAP", "Enterprise");
        return;
      }
      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.LDAP);
        return;
      }
      await runSetting(type, async () => {
        await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, authEnforced: value });
        saved("Successfully disabled org-level LDAP enforcement");
      });
      return;
    }

    if (value && !subscription?.oidcSSO) {
      openUpgrade("OIDC SSO", "Enterprise");
      return;
    }
    if (value) {
      setBypassEnabledInModal(true);
      setEnforcementTypeInModal(EnforceAuthType.OIDC);
      return;
    }
    await runSetting(type, async () => {
      await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, authEnforced: value });
      saved("Successfully disabled org-level OIDC SSO enforcement");
    });
  };

  const handleEnableBypassOrgAuthToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    if (!subscription?.samlSSO) {
      openUpgrade("Admin SSO Bypass", "Pro");
      return;
    }
    await runSetting("bypass", async () => {
      await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, bypassOrgAuthEnabled: value });
      saved(`Successfully ${value ? "enabled" : "disabled"} admin bypassing of org-level auth`);
    });
  };

  const handleMfaTrustToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    if (value && !subscription?.enforceMfa) {
      openUpgradeGate({
        paywallKey: "organization.org-sso-mfa",
        intent: { ...MfaEnforcementUpgradeIntent, isEnterpriseFeature: false }
      });
      return;
    }
    await runSetting("mfaTrust", async () => {
      await updateSsoSettings.mutateAsync({
        orgId: currentOrg.id,
        ssoMfaTrust: value ? SsoMfaTrust.Signal : SsoMfaTrust.None
      });
      saved(`Successfully ${value ? "enabled" : "disabled"} IdP MFA trust`);
    });
  };

  const handleTrustSsoEmailsToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;
    await runSetting("trustSsoEmails", async () => {
      await updateSsoSettings.mutateAsync({ orgId: currentOrg.id, trustSsoEmails: value });
      saved(`Successfully ${value ? "enabled" : "disabled"} skipping email verification`);
    });
  };

  const restricted = canEditSso ? undefined : RESTRICTED;
  const isAuthEnforced = currentOrg?.authEnforced ?? false;
  const isGoogleOAuthEnforced = currentOrg?.googleSsoAuthEnforced ?? false;
  const isBypassEnabled = currentOrg?.bypassOrgAuthEnabled ?? false;
  const isAnySsoEnforced = isAuthEnforced || isGoogleOAuthEnforced;
  const enforcementLabel = enforcementLabels[enforcementTypeInModal ?? EnforceAuthType.GOOGLE];

  return (
    <>
      <Card
        variant="framed"
        title={
          <Inline gap={8} wrap={false}>
            强制执行
            {isAnySsoEnforced && <Badge tone="ok">启用</Badge>}
          </Inline>
        }
      >
        <FieldGroup>
          {isSamlConfigured && !isGoogleOAuthEnforced && (
            <SettingRow
              id="enforce-saml-auth"
              title="强制执行 SAML SSO"
              description="成员仅可通过 SAML 登录。"
              checked={isAuthEnforced}
              pending={pendingKey === EnforceAuthType.SAML}
              disabledReason={restricted}
              onChange={(value) => handleEnforceOrgAuthToggle(value, EnforceAuthType.SAML)}
            />
          )}
          {isOidcConfigured && !isGoogleOAuthEnforced && (
            <SettingRow
              id="enforce-oidc-auth"
              title="强制执行 OIDC SSO"
              description="成员仅可通过 OIDC 登录。"
              checked={isAuthEnforced}
              pending={pendingKey === EnforceAuthType.OIDC}
              disabledReason={restricted}
              onChange={(value) => handleEnforceOrgAuthToggle(value, EnforceAuthType.OIDC)}
            />
          )}
          {isLdapConfigured && !isGoogleOAuthEnforced && (
            <SettingRow
              id="enforce-ldap-auth"
              title="强制执行 LDAP"
              description="成员仅可通过 LDAP 登录。"
              checked={isAuthEnforced}
              pending={pendingKey === EnforceAuthType.LDAP}
              disabledReason={restricted}
              onChange={(value) => handleEnforceOrgAuthToggle(value, EnforceAuthType.LDAP)}
            />
          )}
          {isGoogleConfigured && !isSamlActive && !isOidcActive && !isLdapActive && (
            <SettingRow
              id="enforce-google-sso"
              title="强制执行 Google OAuth"
              description="成员仅可通过 Google OAuth 登录。"
              checked={isGoogleOAuthEnforced}
              pending={pendingKey === EnforceAuthType.GOOGLE}
              disabledReason={
                restricted ??
                (isAuthEnforced ? "Turn off SAML, OIDC or LDAP enforcement first" : undefined)
              }
              onChange={(value) => handleEnforceOrgAuthToggle(value, EnforceAuthType.GOOGLE)}
            />
          )}
          <Stack gap={12}>
            <SettingRow
              id="allow-admin-bypass"
              title="管理员 SSO 绕过"
              description={
                <>
                  管理员可通过密码登录，地址为{" "}
                  <span>
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono no-underline hover:underline"
                      href={`${window.location.origin}/login/admin`}
                    >
                      /login/admin
                    </a>
                  </span>{" "}
                  如果您的 IdP 无法访问。
                </>
              }
              checked={isBypassEnabled}
              pending={pendingKey === "bypass"}
              disabledReason={restricted}
              onChange={handleEnableBypassOrgAuthToggle}
            />
            {isAnySsoEnforced && isBypassEnabled && !currentOrg?.enforceMfa && (
              <Alert tone="warn">
                <AlertDescription>
                  组织 MFA 已关闭，因此绕过验证仅需密码。{" "}
                  <Button asChild variant="link" underline="hover">
                    <Link {...go.link(orgHref(orgId, "/settings?selectedTab=tab-org-security"))}>
                      强制启用 MFA
                    </Link>
                  </Button>
                </AlertDescription>
              </Alert>
            )}
          </Stack>
          <SettingRow
            id="trust-idp-mfa"
            title="信任 IdP MFA"
            badge={
              !currentOrg?.enforceMfa && (
                <TooltipText content="在“安全”设置中开启“强制 MFA”后生效。在此之前，每次登录仍按常规方式提示。">
                  <Badge tone="soft">无效果</Badge>
                </TooltipText>
              )
            }
            description="对于已在 IdP 完成 MFA 的 SAML 和 OIDC 登录，跳过 Infisical MFA 验证提示。"
            checked={currentOrg?.ssoMfaTrust === SsoMfaTrust.Signal}
            pending={pendingKey === "mfaTrust"}
            disabledReason={restricted}
            onChange={handleMfaTrustToggle}
          />
          {!isInfisicalCloud() && (
            <SettingRow
              id="trust-sso-emails"
              title="跳过邮箱验证"
              description="首次通过 SAML 或 OIDC 登录的成员不会收到验证码。仅当您的身份提供商验证其发送的每个电子邮件地址时，才开启此选项。"
              checked={currentOrg?.trustSsoEmails ?? false}
              pending={pendingKey === "trustSsoEmails"}
              disabledReason={restricted}
              onChange={handleTrustSsoEmailsToggle}
            />
          )}
        </FieldGroup>
      </Card>

      {upgradeGate}

      <Dialog
        open={Boolean(enforcementTypeInModal)}
        onOpenChange={(open) => !open && closeConfirmation()}
      >
        <DialogContent pending={confirmPending}>
          <DialogHeader>
            <DialogTitle>强制执行 {enforcementLabel} SSO</DialogTitle>
          </DialogHeader>
          <Stack gap={16}>
            <Alert tone="warn">
              <AlertTitle>
                此操作将强制执行 {enforcementLabel} SSO 认证
              </AlertTitle>
              <AlertDescription>
                <Stack gap={8}>
                  <div>
                    所有用户都必须通过以下方式进行身份验证： {enforcementLabel} 使用 SSO 访问此组织。其他认证方式将被禁用。
                  </div>
                  <div className="font-medium">
                    在继续之前，请确保您的 {enforcementLabel} 提供商可用且配置正确，以避免访问问题。
                  </div>
                  {enforcementTypeInModal !== EnforceAuthType.GOOGLE && (
                    <div>
                      这还将为您的已验证域名禁用邮箱和密码注册，并跳过 SSO 登录的邮箱验证。继续前，请确保应急管理员已拥有密码及 SSO 绕过访问权限。禁用注册后，将无法再为该域名创建新的密码账户。
                    </div>
                  )}
                </Stack>
              </AlertDescription>
            </Alert>
            {!isBypassEnabled && (
              <Switch
                layout="row"
                label="启用管理员 SSO 绕过"
                description={`如果组织管理员在使用其 ${enforcementLabel} 提供商时遇到任何问题，允许其绕过 SSO 登录强制执行。`}
                checked={bypassEnabledInModal}
                onChange={setBypassEnabledInModal}
              />
            )}
          </Stack>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button loading={confirmPending} onClick={handleEnforceSsoConfirm}>
              启用强制执行
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

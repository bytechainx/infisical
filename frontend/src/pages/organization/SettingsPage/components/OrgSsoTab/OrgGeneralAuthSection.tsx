import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { twMerge } from "tailwind-merge";

import { SsoEnforcementUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useLogoutUser, useUpdateOrgSsoSettings } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { SsoMfaTrustField } from "./SsoMfaTrustField";
import { TrustSsoEmailsField } from "./TrustSsoEmailsField";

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

export const OrgGeneralAuthSection = ({
  isSamlConfigured,
  isOidcConfigured,
  isLdapConfigured,
  isGoogleConfigured,
  isSamlActive,
  isOidcActive,
  isLdapActive
}: {
  isSamlConfigured: boolean;
  isOidcConfigured: boolean;
  isLdapConfigured: boolean;
  isGoogleConfigured: boolean;
  isSamlActive: boolean;
  isOidcActive: boolean;
  isLdapActive: boolean;
}) => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "upgradePlan",
    "enforceSamlSsoConfirmation"
  ] as const);

  const { mutateAsync } = useUpdateOrgSsoSettings();

  const logout = useLogoutUser();
  const [bypassEnabledInModal, setBypassEnabledInModal] = useState(false);
  const [enforcementTypeInModal, setEnforcementTypeInModal] = useState<EnforceAuthType | null>(
    null
  );

  const handleEnforceSsoConfirm = async () => {
    if (!currentOrg?.id || !enforcementTypeInModal) return;

    try {
      // One request, so a rejected enforcement does not leave bypass switched on.
      const bypassChange =
        bypassEnabledInModal && !currentOrg?.bypassOrgAuthEnabled
          ? { bypassOrgAuthEnabled: true }
          : {};

      if (enforcementTypeInModal === EnforceAuthType.SAML) {
        await mutateAsync({ authEnforced: true, ...bypassChange });

        createNotification({
          text: "已成功启用组织级 SAML SSO 强制策略",
          type: "success"
        });

        handlePopUpToggle("enforceSamlSsoConfirmation", false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);

        await logout.mutateAsync();
        window.open(`/api/v1/sso/redirect/saml2/organizations/${currentOrg.slug}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.GOOGLE) {
        await mutateAsync({ googleSsoAuthEnforced: true, ...bypassChange });

        createNotification({
          text: "已成功启用组织级 Google SSO 强制策略",
          type: "success"
        });

        handlePopUpToggle("enforceSamlSsoConfirmation", false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);

        await logout.mutateAsync();
        window.open(`/api/v1/sso/redirect/google?org_slug=${currentOrg.slug}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.LDAP) {
        await mutateAsync({ authEnforced: true, ...bypassChange });

        createNotification({
          text: "已成功启用组织级 LDAP 强制策略",
          type: "success"
        });

        handlePopUpToggle("enforceSamlSsoConfirmation", false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);

        await logout.mutateAsync();
        window.open(`/login/ldap?organizationSlug=${encodeURIComponent(currentOrg.slug)}`);
        window.close();
      } else if (enforcementTypeInModal === EnforceAuthType.OIDC) {
        await mutateAsync({ authEnforced: true, ...bypassChange });

        createNotification({
          text: "已成功启用组织级 OIDC SSO 强制策略",
          type: "success"
        });

        handlePopUpToggle("enforceSamlSsoConfirmation", false);
        setBypassEnabledInModal(false);
        setEnforcementTypeInModal(null);

        await logout.mutateAsync();
        window.open(`/api/v1/sso/oidc/login?orgSlug=${currentOrg.slug}`);
        window.close();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEnforceOrgAuthToggle = async (value: boolean, type: EnforceAuthType) => {
    if (!currentOrg?.id) return;

    if (type === EnforceAuthType.SAML) {
      if (value && !subscription?.samlSSO) {
        handlePopUpOpen("upgradePlan", { featureName: "enforce SAML SSO", planName: "Pro" });
        return;
      }

      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.SAML);
        handlePopUpOpen("enforceSamlSsoConfirmation");
        return;
      }

      await mutateAsync({ authEnforced: value });

      createNotification({
        text: "已成功禁用组织级 SAML SSO 强制策略",
        type: "success"
      });
      return;
    }
    // turning off sso enforcment can be supported without plan
    if (type === EnforceAuthType.GOOGLE) {
      if (value && !subscription?.enforceGoogleSSO) {
        handlePopUpOpen("upgradePlan", {
          featureName: "enforce Google OAuth",
          planName: "Advanced"
        });
        return;
      }

      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.GOOGLE);
        handlePopUpOpen("enforceSamlSsoConfirmation");
        return;
      }

      await mutateAsync({ googleSsoAuthEnforced: value });

      createNotification({
        text: "已成功禁用组织级 Google SSO 强制策略",
        type: "success"
      });
    } else if (type === EnforceAuthType.OIDC) {
      if (value && !subscription?.oidcSSO) {
        handlePopUpOpen("upgradePlan", { featureName: "OIDC SSO", planName: "Enterprise" });
        return;
      }

      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.OIDC);
        handlePopUpOpen("enforceSamlSsoConfirmation");
        return;
      }

      await mutateAsync({ authEnforced: value });

      createNotification({
        text: "已成功禁用组织级 OIDC SSO 强制策略",
        type: "success"
      });
    } else if (type === EnforceAuthType.LDAP) {
      if (value && !subscription?.ldap) {
        handlePopUpOpen("upgradePlan", { featureName: "enforce LDAP", planName: "Enterprise" });
        return;
      }

      if (value) {
        setBypassEnabledInModal(true);
        setEnforcementTypeInModal(EnforceAuthType.LDAP);
        handlePopUpOpen("enforceSamlSsoConfirmation");
        return;
      }

      await mutateAsync({ authEnforced: value });

      createNotification({
        text: "已成功禁用组织级 LDAP 强制策略",
        type: "success"
      });
    } else {
      createNotification({
        text: `无效的身份验证强制类型 ${type}`,
        type: "error"
      });
    }
  };

  const handleEnableBypassOrgAuthToggle = async (value: boolean) => {
    try {
      if (!currentOrg?.id) return;
      if (!subscription?.samlSSO) {
        handlePopUpOpen("upgradePlan", { featureName: "Admin SSO Bypass", planName: "Pro" });
        return;
      }

      await mutateAsync({ bypassOrgAuthEnabled: value });

      createNotification({
        text: `已成功 ${value ? "enabled" : "disabled"} 管理员绕过组织级认证`,
        type: "success"
      });
    } catch (err) {
      console.error(err);
    }
  };

  const isGoogleOAuthEnforced = currentOrg.googleSsoAuthEnforced;
  const isAnySsoEnforced = Boolean(currentOrg?.authEnforced || isGoogleOAuthEnforced);
  const enforcementLabel = enforcementLabels[enforcementTypeInModal ?? EnforceAuthType.GOOGLE];

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <ShieldCheck className="size-4 text-accent" />
            强制执行
            {isAnySsoEnforced && <Badge variant="success">启用</Badge>}
          </CardTitle>
          <CardDescription>要求所有成员通过您的 IdP 登录。</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field
              orientation="horizontal"
              className={twMerge((!isSamlConfigured || isGoogleOAuthEnforced) && "hidden")}
            >
              <FieldContent>
                <FieldTitle>强制执行 SAML SSO</FieldTitle>
                <FieldDescription>成员仅可通过 SAML 登录。</FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                {(isAllowed) => (
                  <Toggle
                    id="enforce-saml-auth"
                    variant="org"
                    checked={currentOrg?.authEnforced ?? false}
                    onCheckedChange={(value) =>
                      handleEnforceOrgAuthToggle(value, EnforceAuthType.SAML)
                    }
                    disabled={!isAllowed || currentOrg?.googleSsoAuthEnforced}
                  />
                )}
              </OrgPermissionCan>
            </Field>

            <Field
              orientation="horizontal"
              className={twMerge((!isOidcConfigured || isGoogleOAuthEnforced) && "hidden")}
            >
              <FieldContent>
                <FieldTitle>强制执行 OIDC SSO</FieldTitle>
                <FieldDescription>成员仅可通过 OIDC 登录。</FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                {(isAllowed) => (
                  <Toggle
                    id="enforce-oidc-auth"
                    variant="org"
                    checked={currentOrg?.authEnforced ?? false}
                    onCheckedChange={(value) =>
                      handleEnforceOrgAuthToggle(value, EnforceAuthType.OIDC)
                    }
                    disabled={!isAllowed}
                  />
                )}
              </OrgPermissionCan>
            </Field>

            <Field
              orientation="horizontal"
              className={twMerge((!isLdapConfigured || isGoogleOAuthEnforced) && "hidden")}
            >
              <FieldContent>
                <FieldTitle>强制执行 LDAP</FieldTitle>
                <FieldDescription>成员仅可通过 LDAP 登录。</FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                {(isAllowed) => (
                  <Toggle
                    id="enforce-ldap-auth"
                    variant="org"
                    checked={currentOrg?.authEnforced ?? false}
                    onCheckedChange={(value) =>
                      handleEnforceOrgAuthToggle(value, EnforceAuthType.LDAP)
                    }
                    disabled={!isAllowed}
                  />
                )}
              </OrgPermissionCan>
            </Field>

            <Field
              orientation="horizontal"
              className={twMerge(
                (!isGoogleConfigured || isSamlActive || isOidcActive || isLdapActive) && "hidden"
              )}
            >
              <FieldContent>
                <FieldTitle>强制执行 Google OAuth</FieldTitle>
                <FieldDescription>成员仅可通过 Google OAuth 登录。</FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                {(isAllowed) => (
                  <Toggle
                    id="enforce-google-sso"
                    variant="org"
                    checked={currentOrg?.googleSsoAuthEnforced ?? false}
                    onCheckedChange={(value) =>
                      handleEnforceOrgAuthToggle(value, EnforceAuthType.GOOGLE)
                    }
                    disabled={!isAllowed || currentOrg?.authEnforced}
                  />
                )}
              </OrgPermissionCan>
            </Field>

            <div className="ml-1 border-l border-border pl-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>管理员 SSO 绕过</FieldTitle>
                  <FieldDescription>
                    管理员可通过密码登录，地址为{" "}
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono underline underline-offset-2 hover:text-foreground"
                      href={`${window.location.origin}/login/admin`}
                    >
                      /login/admin
                    </a>{" "}
                    如果您的 IdP 无法访问。
                  </FieldDescription>
                </FieldContent>
                <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                  {(isAllowed) => (
                    <Toggle
                      id="allow-admin-bypass"
                      variant="org"
                      checked={currentOrg?.bypassOrgAuthEnabled ?? false}
                      onCheckedChange={(value) => handleEnableBypassOrgAuthToggle(value)}
                      disabled={!isAllowed}
                    />
                  )}
                </OrgPermissionCan>
              </Field>
              {isAnySsoEnforced && currentOrg?.bypassOrgAuthEnabled && !currentOrg?.enforceMfa && (
                <Alert variant="warning" className="mt-3">
                  <AlertTriangle />
                  <AlertDescription>
                    组织 MFA 已关闭，因此绕过验证仅需密码。{" "}
                    <Link
                      to="/organizations/$orgId/settings"
                      params={{ orgId: currentOrg.id }}
                      search={{ selectedTab: "tab-org-security" }}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      强制启用 MFA
                    </Link>
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <SsoMfaTrustField />
            <TrustSsoEmailsField />
          </FieldGroup>
        </CardContent>
      </Card>

      <UpgradeGate
        paywallKey="organization.org-general-auth"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...SsoEnforcementUpgradeIntent,
          description:
            upgradeDescriptions[popUp.upgradePlan.data?.featureName ?? ""] ??
            SsoEnforcementUpgradeIntent.description,
          isEnterpriseFeature: popUp.upgradePlan.data?.planName === "Enterprise"
        }}
      />

      <Dialog
        open={popUp.enforceSamlSsoConfirmation.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("enforceSamlSsoConfirmation", isOpen);
          setBypassEnabledInModal(currentOrg?.bypassOrgAuthEnabled ?? false);
          if (!isOpen) {
            setEnforcementTypeInModal(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>强制执行 {enforcementLabel} SSO</DialogTitle>
          </DialogHeader>

          <Alert variant="warning">
            <AlertTriangle />
            <AlertTitle>此操作将强制执行 {enforcementLabel} SSO 认证</AlertTitle>
            <AlertDescription>
              <p>
                所有用户都必须通过以下方式进行身份验证： {enforcementLabel} 使用 SSO 访问此组织。其他认证方式将被禁用。
              </p>
              <p className="font-medium">
                在继续之前，请确保您的 {enforcementLabel} 提供商可用且配置正确，以避免访问问题。
              </p>
              {enforcementTypeInModal !== EnforceAuthType.GOOGLE && (
                <p>
                  这还将为您的已验证域名禁用邮箱和密码注册，并跳过 SSO 登录的邮箱验证。继续前，请确保应急管理员已拥有密码及 SSO 绕过访问权限 —— 禁用注册后，将无法再为该域名创建新的密码账户。
                </p>
              )}
            </AlertDescription>
          </Alert>

          {!currentOrg?.bypassOrgAuthEnabled && (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>启用管理员 SSO 绕过</FieldTitle>
                <FieldDescription>
                  允许组织管理员绕过强制 SSO 登录，如果其 {enforcementLabel} 提供程序。
                </FieldDescription>
              </FieldContent>
              <Toggle
                id="bypass-enabled-modal"
                variant="org"
                checked={bypassEnabledInModal}
                onCheckedChange={setBypassEnabledInModal}
              />
            </Field>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button
                variant="ghost"
                onClick={() => {
                  handlePopUpToggle("enforceSamlSsoConfirmation", false);
                  setBypassEnabledInModal(currentOrg?.bypassOrgAuthEnabled ?? false);
                  setEnforcementTypeInModal(null);
                }}
              >
                取消
              </Button>
            </DialogClose>
            <Button variant="org" onClick={handleEnforceSsoConfirm}>
              启用强制执行
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

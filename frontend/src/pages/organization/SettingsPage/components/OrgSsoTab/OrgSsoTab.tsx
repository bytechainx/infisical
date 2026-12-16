import { useState } from "react";
import { ArrowLeftRight, IdCardIcon, Info, Plus } from "lucide-react";

import {
  LdapUpgradeIntent,
  OidcSsoUpgradeIntent,
  SamlSsoUpgradeIntent,
  UpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DocumentationLinkBadge,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  PageLoader,
  RadioGroup,
  RadioGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionEmailDomainActions,
  OrgPermissionSsoActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission,
  useServerConfig,
  useSubscription
} from "@app/context";
import { withPermission } from "@app/hoc";
import { usePopUp } from "@app/hooks";
import {
  useCreateSSOConfig,
  useDeleteLDAPConfig,
  useDeleteSSOConfig,
  useGetEmailDomains,
  useGetLDAPConfig,
  useGetOIDCConfig,
  useGetSSOConfig
} from "@app/hooks/api";
import { LoginMethod } from "@app/hooks/api/admin/types";
import { useDeleteOIDCConfig } from "@app/hooks/api/oidcConfig/mutations";

import { LDAPModal } from "./LDAPModal";
import { OIDCModal } from "./OIDCModal";
import { OrgEmailDomainsSection } from "./OrgEmailDomainsSection";
import { OrgGeneralAuthSection } from "./OrgGeneralAuthSection";
import { OrgLDAPSection } from "./OrgLDAPSection";
import { OrgOIDCSection } from "./OrgOIDCSection";
import { OrgSSOSection } from "./OrgSSOSection";
import { SSOModal } from "./SSOModal";

const EmailDomainAlert = () => (
  <Alert variant="info">
    <Info />
    <AlertTitle>需要验证邮箱域名</AlertTitle>
    <AlertDescription>
      在配置身份提供商之前，您必须至少验证一个邮箱域名。请在上方“邮箱域名”部分添加一个域名。
    </AlertDescription>
  </Alert>
);

export const OrgSsoTab = withPermission(
  () => {
    const {
      config: { enabledLoginMethods }
    } = useServerConfig();
    const { currentOrg } = useOrganization();
    const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
      "addLDAP",
      "addSSO",
      "addOIDC",
      "upgradePlan",
      "addDomain",
      "verifyDomain"
    ] as const);

    const [isChooserOpen, setIsChooserOpen] = useState(false);
    const [selectedProvider, setSelectedProvider] = useState<string>("");
    const [chooserExclude, setChooserExclude] = useState<"saml" | "oidc" | "ldap" | null>(null);
    const [pendingSwitch, setPendingSwitch] = useState<{
      from: "saml" | "oidc" | "ldap";
      to: "saml" | "oidc" | "ldap";
    } | null>(null);

    const { mutateAsync: deleteSamlAsync, isPending: isDeletingSaml } = useDeleteSSOConfig();
    const { mutateAsync: createSamlAsync, isPending: isCreatingSamlConfig } = useCreateSSOConfig();
    const { mutateAsync: deleteOidcAsync, isPending: isDeletingOidc } = useDeleteOIDCConfig();
    const { mutateAsync: deleteLdapAsync, isPending: isDeletingLdap } = useDeleteLDAPConfig();
    const isSwitching = isDeletingSaml || isDeletingOidc || isDeletingLdap;

    const { subscription } = useSubscription();
    const { permission } = useOrgPermission();

    const { data: emailDomains, isPending } = useGetEmailDomains(
      subscription?.emailDomainVerification ? currentOrg?.id : ""
    );

    const { data: oidcConfig, isPending: isLoadingOidcConfig } = useGetOIDCConfig(
      currentOrg?.id ?? ""
    );
    const { data: samlConfig, isPending: isLoadingSamlConfig } = useGetSSOConfig(
      currentOrg?.id ?? ""
    );

    const { data: ldapConfig, isPending: isLoadingLdapConfig } = useGetLDAPConfig(
      currentOrg?.id ?? ""
    );
    const areConfigsLoading = isLoadingOidcConfig || isLoadingSamlConfig || isLoadingLdapConfig;

    const shouldDisplaySection = (method: LoginMethod[] | LoginMethod) => {
      if (Array.isArray(method)) {
        return method.some((m) => !enabledLoginMethods || enabledLoginMethods.includes(m));
      }

      return !enabledLoginMethods || enabledLoginMethods.includes(method);
    };

    const isOidcConfigured = Boolean(oidcConfig && (oidcConfig.discoveryURL || oidcConfig.issuer));
    const isSamlConfigured =
      samlConfig && (samlConfig.entryPoint || samlConfig.issuer || samlConfig.cert);
    const isLdapConfigured = ldapConfig && ldapConfig.url;
    const isGoogleConfigured = shouldDisplaySection(LoginMethod.GOOGLE);

    const shouldShowCreateIdentityProviderView =
      !isOidcConfigured && !isSamlConfigured && !isLdapConfigured;

    const showEmailDomainAlert =
      Boolean(subscription?.emailDomainVerification) && !isPending && !emailDomains?.length;

    const hasUnverifiedEmailDomainsOnly =
      Boolean(subscription?.emailDomainVerification) &&
      !isPending &&
      Boolean(emailDomains?.length) &&
      !emailDomains?.some((d) => d.status === "verified");

    const canSeeEmailDomainAlert =
      showEmailDomainAlert &&
      permission.can(OrgPermissionEmailDomainActions.Read, OrgPermissionSubjects.EmailDomains);

    const anyProviderAvailable =
      shouldDisplaySection(LoginMethod.SAML) ||
      shouldDisplaySection(LoginMethod.OIDC) ||
      shouldDisplaySection(LoginMethod.LDAP);

    let ssoUpgradeIntent:
      | typeof SamlSsoUpgradeIntent
      | typeof OidcSsoUpgradeIntent
      | typeof LdapUpgradeIntent = SamlSsoUpgradeIntent;
    if (popUp.upgradePlan.data?.featureName === "OIDC SSO") {
      ssoUpgradeIntent = OidcSsoUpgradeIntent;
    } else if (popUp.upgradePlan.data?.featureName === "LDAP") {
      ssoUpgradeIntent = LdapUpgradeIntent;
    }

    const handleConnectSaml = async () => {
      if (!subscription?.samlSSO) {
        handlePopUpOpen("upgradePlan", {
          featureName: "SAML SSO",
          paywallKey: "organization.org-sso.chooser"
        });
        return;
      }
      if (!currentOrg) return;
      if (!samlConfig) {
        await createSamlAsync({
          organizationId: currentOrg.id,
          authProvider: "okta-saml",
          isActive: false,
          entryPoint: "",
          issuer: "",
          cert: ""
        });
      }
      handlePopUpOpen("addSSO");
    };

    const handleConnectOidc = () => {
      if (!subscription?.oidcSSO) {
        handlePopUpOpen("upgradePlan", {
          featureName: "OIDC SSO",
          isEnterpriseFeature: true,
          paywallKey: "organization.org-oidc.chooser"
        });
        return;
      }
      handlePopUpOpen("addOIDC");
    };

    const handleConnectLdap = () => {
      if (!subscription?.ldap) {
        handlePopUpOpen("upgradePlan", {
          featureName: "LDAP",
          isEnterpriseFeature: true,
          paywallKey: "organization.org-ldap.chooser"
        });
        return;
      }
      handlePopUpOpen("addLDAP");
    };

    const closeChooser = () => {
      setIsChooserOpen(false);
      setSelectedProvider("");
      setChooserExclude(null);
    };

    const openProviderChooser = (exclude: "saml" | "oidc" | "ldap" | null = null) => {
      setChooserExclude(exclude);
      setSelectedProvider("");
      setIsChooserOpen(true);
    };

    const openSelectedProvider = (provider: string) => {
      if (provider === "saml") handleConnectSaml();
      else if (provider === "oidc") handleConnectOidc();
      else if (provider === "ldap") handleConnectLdap();
    };

    const isProviderEntitled = (provider: "saml" | "oidc" | "ldap") => {
      if (provider === "saml") return Boolean(subscription?.samlSSO);
      if (provider === "oidc") return Boolean(subscription?.oidcSSO);
      return Boolean(subscription?.ldap);
    };

    const handleConnectSelected = () => {
      if (!selectedProvider) return;
      const exclude = chooserExclude;
      const target = selectedProvider;
      closeChooser();

      if (exclude && (target === "saml" || target === "oidc" || target === "ldap")) {
        if (!isProviderEntitled(target)) {
          openSelectedProvider(target);
          return;
        }
        setPendingSwitch({ from: exclude, to: target });
        return;
      }

      openSelectedProvider(target);
    };

    const providerLabel = (provider: "saml" | "oidc" | "ldap") => {
      if (provider === "saml") return "SAML";
      if (provider === "oidc") return "OIDC";
      return "LDAP";
    };

    const handleConfirmSwitch = async () => {
      if (!pendingSwitch || !currentOrg) return;
      const { from, to } = pendingSwitch;

      if (!isProviderEntitled(to)) {
        setPendingSwitch(null);
        openSelectedProvider(to);
        return;
      }

      if (from === "saml") {
        await deleteSamlAsync({ organizationId: currentOrg.id });
      } else if (from === "oidc") {
        await deleteOidcAsync({ organizationId: currentOrg.id });
      } else {
        await deleteLdapAsync({ organizationId: currentOrg.id });
      }

      createNotification({
        text: `已从 ${providerLabel(from)} 切换至 ${providerLabel(to)}。`,
        type: "success"
      });

      setPendingSwitch(null);
      openSelectedProvider(to);
    };

    const createIdentityProviderView = (
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <IdCardIcon className="size-4 text-accent" />
            连接身份提供商
          </CardTitle>
          <CardDescription>
            连接您的身份提供商，通过 SAML、OIDC 和 LDAP 等选项简化用户管理。
          </CardDescription>
        </CardHeader>
        <CardContent>
          {anyProviderAvailable ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>未连接任何身份提供商</EmptyTitle>
                <EmptyDescription>
                  {showEmailDomainAlert
                    ? "请先验证域名再添加连接。"
                    : "连接 SAML、OIDC 或 LDAP 以验证成员身份。"}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {showEmailDomainAlert && (
                  <OrgPermissionCan
                    I={OrgPermissionEmailDomainActions.Create}
                    a={OrgPermissionSubjects.EmailDomains}
                  >
                    {(isAllowed) => (
                      <Button
                        variant="org"
                        isDisabled={!isAllowed}
                        onClick={() => handlePopUpOpen("addDomain")}
                      >
                        <Plus />
                        添加域名
                      </Button>
                    )}
                  </OrgPermissionCan>
                )}
                {!showEmailDomainAlert && hasUnverifiedEmailDomainsOnly && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button variant="org" isDisabled>
                          <Plus />
                          添加提供商
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>邮箱域名待验证</TooltipContent>
                  </Tooltip>
                )}
                {!showEmailDomainAlert && !hasUnverifiedEmailDomainsOnly && (
                  <Button variant="org" onClick={() => openProviderChooser()}>
                    <Plus />
                    添加提供商
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>单点登录 (SSO) 已禁用</EmptyTitle>
                <EmptyDescription>请联系您的服务器管理员。</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </CardContent>
      </Card>
    );

    if (areConfigsLoading) {
      return <PageLoader />;
    }

    const showEnforcement = shouldDisplaySection([
      LoginMethod.SAML,
      LoginMethod.GOOGLE,
      LoginMethod.OIDC,
      LoginMethod.LDAP
    ]);

    return (
      <>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            {shouldShowCreateIdentityProviderView ? (
              createIdentityProviderView
            ) : (
              <>
                {canSeeEmailDomainAlert && <EmailDomainAlert />}
                {isSamlConfigured && shouldDisplaySection(LoginMethod.SAML) && (
                  <OrgSSOSection onSwitchProvider={() => openProviderChooser("saml")} />
                )}
                {isOidcConfigured && shouldDisplaySection(LoginMethod.OIDC) && (
                  <OrgOIDCSection onSwitchProvider={() => openProviderChooser("oidc")} />
                )}
                {isLdapConfigured && shouldDisplaySection(LoginMethod.LDAP) && (
                  <OrgLDAPSection onSwitchProvider={() => openProviderChooser("ldap")} />
                )}
              </>
            )}
            <OrgEmailDomainsSection
              popUp={popUp}
              handlePopUpOpen={handlePopUpOpen}
              handlePopUpClose={handlePopUpClose}
              handlePopUpToggle={handlePopUpToggle}
            />
          </div>
          {showEnforcement && (
            <div className="flex flex-col gap-4">
              <OrgGeneralAuthSection
                isSamlConfigured={isSamlConfigured}
                isOidcConfigured={isOidcConfigured}
                isLdapConfigured={Boolean(isLdapConfigured)}
                isGoogleConfigured={isGoogleConfigured}
                isSamlActive={Boolean(samlConfig?.isActive)}
                isOidcActive={Boolean(oidcConfig?.isActive)}
                isLdapActive={Boolean(ldapConfig?.isActive)}
              />
            </div>
          )}
        </div>
        {anyProviderAvailable && (
          <>
            <SSOModal
              hideDelete
              popUp={popUp}
              handlePopUpClose={handlePopUpClose}
              handlePopUpToggle={handlePopUpToggle}
            />
            <OIDCModal
              hideDelete
              popUp={popUp}
              handlePopUpClose={handlePopUpClose}
              handlePopUpToggle={handlePopUpToggle}
            />
            <LDAPModal
              hideDelete
              popUp={popUp}
              handlePopUpClose={handlePopUpClose}
              handlePopUpToggle={handlePopUpToggle}
            />
            <Dialog
              open={isChooserOpen}
              onOpenChange={(open) => {
                if (open) {
                  setIsChooserOpen(true);
                } else {
                  closeChooser();
                }
              }}
            >
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-x-2">
                    {chooserExclude ? "切换身份提供商" : "添加身份提供商"}
                    <DocumentationLinkBadge href="https://infisical.com/docs/integrations/user-authentication" />
                  </DialogTitle>
                  <DialogDescription>选择要配置的协议。</DialogDescription>
                </DialogHeader>
                <RadioGroup value={selectedProvider} onValueChange={setSelectedProvider}>
                  {shouldDisplaySection(LoginMethod.SAML) && chooserExclude !== "saml" && (
                    <FieldLabel htmlFor="provider-saml" variant="org">
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>SAML</FieldTitle>
                          <FieldDescription>
                            标准企业 SSO —— Okta、Azure、Google Workspace。
                          </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="saml" id="provider-saml" />
                      </Field>
                    </FieldLabel>
                  )}
                  {shouldDisplaySection(LoginMethod.OIDC) && chooserExclude !== "oidc" && (
                    <FieldLabel htmlFor="provider-oidc" variant="org">
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>OIDC</FieldTitle>
                          <FieldDescription>
                            基于 OAuth 的身份层 — Auth0、Keycloak、自定义 IDP。
                          </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="oidc" id="provider-oidc" />
                      </Field>
                    </FieldLabel>
                  )}
                  {shouldDisplaySection(LoginMethod.LDAP) && chooserExclude !== "ldap" && (
                    <FieldLabel htmlFor="provider-ldap" variant="org">
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>LDAP</FieldTitle>
                          <FieldDescription>
                            用于本地部署身份存储的目录协议。
                          </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="ldap" id="provider-ldap" />
                      </Field>
                    </FieldLabel>
                  )}
                </RadioGroup>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="ghost">取消</Button>
                  </DialogClose>
                  <Button
                    variant="org"
                    isPending={isCreatingSamlConfig}
                    isDisabled={!selectedProvider}
                    onClick={handleConnectSelected}
                  >
                    继续
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <AlertDialog
              open={pendingSwitch !== null}
              onOpenChange={(open) => {
                if (!open) setPendingSwitch(null);
              }}
              isPending={isSwitching}
            >
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogMedia>
                    <ArrowLeftRight />
                  </AlertDialogMedia>
                  <AlertDialogTitle>
                    {pendingSwitch
                      ? `确定要切换到 ${providerLabel(pendingSwitch.to)} 吗？`
                      : "确定要切换身份提供商吗？"}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {pendingSwitch ? (
                      <>
                        这将删除您当前的 {providerLabel(pendingSwitch.from)}{" "}
                        配置。成员将无法再通过以下方式登录：{" "}
                        {providerLabel(pendingSwitch.from)} 或 SSO，直到{" "}
                        {providerLabel(pendingSwitch.to)} 已配置并激活。
                      </>
                    ) : null}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>取消</AlertDialogCancel>
                  <AlertDialogAction
                    variant="danger"
                    isPending={isSwitching}
                    onClick={(event) => {
                      event.preventDefault();
                      handleConfirmSwitch().catch(() => undefined);
                    }}
                  >
                    切换
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
        <UpgradeGate
          paywallKey={popUp.upgradePlan.data?.paywallKey ?? "organization.org-sso.chooser"}
          isOpen={popUp.upgradePlan.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
          intent={{
            ...ssoUpgradeIntent,
            isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
          }}
        />
      </>
    );
  },
  {
    action: OrgPermissionSsoActions.Read,
    subject: OrgPermissionSubjects.Sso,
    accessRestrictedMode: "dialog"
  }
);

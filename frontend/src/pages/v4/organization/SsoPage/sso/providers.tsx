import { type ReactNode, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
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
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { Field, FieldContent, FieldDescription, FieldTitle } from "@infisical/cipher/ui/field";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@infisical/cipher/ui/hover-card";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";
import { Switch } from "@infisical/cipher/ui/switch";
import { ArrowLeftRightIcon } from "lucide-react";

import {
  LdapUpgradeIntent,
  OidcSsoUpgradeIntent,
  SamlSsoUpgradeIntent
} from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import { OrgPermissionActions, OrgPermissionSsoActions, OrgPermissionSubjects } from "@app/context";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { OauthGrantType } from "@app/hooks/api/oauthClients/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { Gate, RESTRICTED } from "../../../access/ui";
import { ProviderLabel } from "../../../components/provider-label";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";
import { LdapConfigDialog } from "./ldap-dialog";
import { LdapGroupMapsDialog } from "./ldap-group-maps-dialog";
import { OidcConfigDialog } from "./oidc-dialog";
import { SamlConfigDialog } from "./saml-dialog";
import { ssoAuthProviders } from "./saml-providers";

export type SsoProvider = "saml" | "oidc" | "ldap";

export const providerLabel = (provider: SsoProvider) => {
  if (provider === "saml") return "SAML";
  if (provider === "oidc") return "OIDC";
  return "LDAP";
};

const GROUP_SYNC_SUPPORTED_PROVIDERS: string[] = ["google-saml"];

const SSO_DOCS = "https://infisical.com/docs/documentation/platform/sso/overview";

const SettingRow = ({
  title,
  description,
  label,
  checked,
  disabledReason,
  onChange
}: {
  title: ReactNode;
  description: string;
  label: string;
  checked: boolean;
  disabledReason?: string;
  onChange: (checked: boolean) => Promise<void>;
}) => {
  const [pending, setPending] = useState(false);
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldTitle>{title}</FieldTitle>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
      <Gate allowed={!disabledReason} reason={disabledReason}>
        <Switch
          aria-label={label}
          checked={checked}
          disabled={Boolean(disabledReason) || pending}
          onChange={async (next) => {
            setPending(true);
            try {
              await onChange(next);
            } finally {
              setPending(false);
            }
          }}
        />
      </Gate>
    </Field>
  );
};

const InfoHoverCard = ({ label, children }: { label: string; children: ReactNode }) => (
  <HoverCard openDelay={150} closeDelay={150}>
    <HoverCardTrigger asChild>
      <Button type="button" variant="ghost" size="icon-xs" icon="info" iconOnly>
        {label}
      </Button>
    </HoverCardTrigger>
    <HoverCardContent className="w-96">
      <Stack gap={12}>{children}</Stack>
    </HoverCardContent>
  </HoverCard>
);

const ProviderMenu = ({
  provider,
  canEdit,
  onEdit,
  onSwitchProvider
}: {
  provider: SsoProvider;
  canEdit: boolean;
  onEdit: () => void;
  onSwitchProvider?: () => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon-sm" icon="more" iconOnly>
        {`${providerLabel(provider)} 配置选项`}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem disabledReason={canEdit ? undefined : RESTRICTED} onSelect={onEdit}>
        <Icon name="pencil" />
        编辑配置
      </DropdownMenuItem>
      {onSwitchProvider && (
        <DropdownMenuItem onSelect={onSwitchProvider}>
          <Icon icon={ArrowLeftRightIcon} />
          切换方式
        </DropdownMenuItem>
      )}
    </DropdownMenuContent>
  </DropdownMenu>
);

const hostOf = (url?: string | null) => {
  if (!url) return undefined;
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
};

const configuredBadge = (
  <Badge tone="ok" dot>
    已配置
  </Badge>
);

const googleEnforcedReason = (provider: string) =>
  `You cannot enable ${provider} SSO while Google OAuth is enforced. Disable Google OAuth enforcement to enable ${provider} SSO.`;

const toggleReason = (canEdit: boolean, isGoogleOAuthEnabled: boolean, provider: string) => {
  if (!canEdit) return RESTRICTED;
  if (isGoogleOAuthEnabled) return googleEnforcedReason(provider);
  return undefined;
};

type SectionProps = { onSwitchProvider?: () => void };

export const SamlSection = ({ onSwitchProvider }: SectionProps) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data, isPending } = sso.useSamlConfig(orgId);
  const { data: subscription } = sso.useSubscription(orgId);
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const updateConfig = sso.useUpdateSamlConfig();
  const createConfig = sso.useCreateSamlConfig();
  const { permission } = useOrgPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const canCreate = permission.can(OrgPermissionSsoActions.Create, OrgPermissionSubjects.Sso);
  const canEdit = permission.can(OrgPermissionSsoActions.Edit, OrgPermissionSubjects.Sso);
  const isGoogleOAuthEnabled = Boolean(organization?.googleSsoAuthEnforced);

  const openUpgrade = (isEnterpriseFeature: boolean) =>
    openUpgradeGate({
      intent: { ...SamlSsoUpgradeIntent, isEnterpriseFeature },
      paywallKey: "organization.org-sso.section"
    });

  const handleSamlSSOToggle = async (value: boolean) => {
    if (!subscription?.samlSSO) {
      openUpgrade(false);
      return;
    }
    try {
      await updateConfig.mutateAsync({ organizationId: orgId, isActive: value });
      saved(`SAML SSO ${value ? "enabled" : "disabled"}`);
    } catch (error) {
      failed(`Failed to ${value ? "enable" : "disable"} SAML SSO`, error);
    }
  };

  const handleSamlGroupManagement = async (value: boolean) => {
    if (!subscription?.samlSSO || !subscription?.groups) {
      openUpgrade(true);
      return;
    }
    try {
      await updateConfig.mutateAsync({ organizationId: orgId, enableGroupSync: value });
      saved(`SAML group membership mapping ${value ? "enabled" : "disabled"}`);
    } catch (error) {
      failed(`Failed to ${value ? "enable" : "disable"} SAML group membership mapping`, error);
    }
  };

  const addSSOBtnClick = async () => {
    if (!subscription?.samlSSO) {
      openUpgrade(false);
      return;
    }
    try {
      if (!data) {
        await createConfig.mutateAsync({
          organizationId: orgId,
          authProvider: "okta-saml",
          isActive: false,
          entryPoint: "",
          issuer: "",
          cert: ""
        });
      }
      setIsConfigOpen(true);
    } catch (error) {
      failed("Failed to start the SAML configuration", error);
    }
  };

  const isConfigured = Boolean(data && (data.entryPoint || data.issuer || data.cert));
  const samlProvider = ssoAuthProviders.find(({ value }) => value === data?.authProvider);

  return (
    <>
      <Card
        variant="framed"
        title="SAML"
        badges={isConfigured && configuredBadge}
        action={
          !isPending && (
            <ProviderMenu
              provider="saml"
              canEdit={canCreate}
              onEdit={addSSOBtnClick}
              onSwitchProvider={onSwitchProvider}
            />
          )
        }
      >
        <Stack gap={16}>
          {isConfigured && samlProvider && (
            <DataList
              variant="props"
              items={[
                [
                  "Identity provider",
                  samlProvider.connection ? (
                    <ProviderLabel kind="app-connection" value={samlProvider.connection}>
                      {samlProvider.name}
                    </ProviderLabel>
                  ) : (
                    samlProvider.name
                  )
                ]
              ]}
            />
          )}
          <SettingRow
            title="启用 SAML"
            label="启用 SAML"
            description="允许成员使用 SAML 登录 Infisical。"
            checked={data ? data.isActive : false}
            disabledReason={toggleReason(canEdit, isGoogleOAuthEnabled, "SAML")}
            onChange={handleSamlSSOToggle}
          />
          {data && GROUP_SYNC_SUPPORTED_PROVIDERS.includes(data.authProvider) && (
            <SettingRow
              title={
                <Inline gap={4} wrap={false}>
                  SAML 用户组成员身份映射
                  <InfoHoverCard label="关于 SAML 用户组成员映射">
                    <p>
                      启用此功能后，Infisical 将自动在 SAML 提供商与 Infisical 之间同步用户组成员关系。用户将被添加到与其 SAML 组名匹配的 Infisical 用户组中。
                    </p>
                    <p>
                      要使用此功能，您必须在 SAML 响应中将用户组声明包含为 "groups" 属性。
                    </p>
                    <Alert tone="warn">
                      <AlertDescription>
                        SAML 提供商中的用户组成员变更仅在用户通过 SAML 登录时才会与 Infisical 同步。在 SAML 提供商中将用户移出用户组后，需待其下次通过 SAML 登录才会在 Infisical 中生效。请启用“强制 SAML SSO”以确保此行为生效。
                      </AlertDescription>
                    </Alert>
                  </InfoHoverCard>
                  <DocumentationLink href={SSO_DOCS} subject="SAML group membership mapping" />
                </Inline>
              }
              label="SAML 用户组成员身份映射"
              description="Infisical 将根据 SAML 提供商管理用户组成员身份。"
              checked={data.enableGroupSync ?? false}
              disabledReason={canEdit ? undefined : RESTRICTED}
              onChange={handleSamlGroupManagement}
            />
          )}
        </Stack>
      </Card>
      <SamlConfigDialog open={isConfigOpen} onOpenChange={setIsConfigOpen} />
      {upgradeGate}
    </>
  );
};

const TokenExchangeDependentsAlert = () => {
  const orgId = useOrgId();
  const { data: oauthClients } = useV4Adapter("sso").useOauthClients(orgId);

  const hasTokenExchangeClient = (oauthClients ?? []).some((client) =>
    client.grantTypes.includes(OauthGrantType.TokenExchange)
  );

  if (!hasTokenExchangeClient) return null;

  return (
    <Alert tone="info">
      <AlertDescription>
        OAuth 应用依赖此配置。禁用 OIDC 将导致应用无法交换令牌。
      </AlertDescription>
    </Alert>
  );
};

export const OidcSection = ({ onSwitchProvider }: SectionProps) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data, isPending } = sso.useOidcConfig(orgId);
  const { data: subscription } = sso.useSubscription(orgId);
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const updateConfig = sso.useUpdateOidcConfig();
  const { permission } = useOrgPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const canCreate = permission.can(OrgPermissionSsoActions.Create, OrgPermissionSubjects.Sso);
  const canEdit = permission.can(OrgPermissionSsoActions.Edit, OrgPermissionSubjects.Sso);
  const canReadOauthClients = permission.can(
    OrgPermissionActions.Read,
    OrgPermissionSubjects.OauthClients
  );
  const isGoogleOAuthEnabled = Boolean(organization?.googleSsoAuthEnforced);

  const openUpgrade = () =>
    openUpgradeGate({
      intent: { ...OidcSsoUpgradeIntent, isEnterpriseFeature: true },
      paywallKey: "organization.org-oidc.section"
    });

  const handleOIDCToggle = async (value: boolean) => {
    if (!subscription?.oidcSSO) {
      openUpgrade();
      return;
    }
    try {
      await updateConfig.mutateAsync({ organizationId: orgId, isActive: value });
      saved(`OIDC SSO ${value ? "enabled" : "disabled"}`);
    } catch (error) {
      failed(`Failed to ${value ? "enable" : "disable"} OIDC SSO`, error);
    }
  };

  const handleOIDCGroupManagement = async (value: boolean) => {
    if (!subscription?.oidcSSO) {
      openUpgrade();
      return;
    }
    try {
      await updateConfig.mutateAsync({ organizationId: orgId, manageGroupMemberships: value });
      saved(`OIDC group membership mapping ${value ? "enabled" : "disabled"}`);
    } catch (error) {
      failed(`Failed to ${value ? "enable" : "disable"} OIDC group membership mapping`, error);
    }
  };

  const addOidcButtonClick = () => {
    if (subscription?.oidcSSO) {
      setIsConfigOpen(true);
    } else {
      openUpgrade();
    }
  };

  const oidcHost = hostOf(
    data?.configurationType === "custom" ? data.issuer : data?.discoveryURL || data?.issuer
  );

  return (
    <>
      <Card
        variant="framed"
        title="OIDC"
        badges={oidcHost && configuredBadge}
        action={
          !isPending && (
            <ProviderMenu
              provider="oidc"
              canEdit={canCreate}
              onEdit={addOidcButtonClick}
              onSwitchProvider={onSwitchProvider}
            />
          )
        }
      >
        <Stack gap={16}>
          {canReadOauthClients && <TokenExchangeDependentsAlert />}
          {oidcHost && (
            <DataList variant="props" items={[["Issuer", <code key="issuer">{oidcHost}</code>]]} />
          )}
          {data && (
            <SettingRow
              title="启用 OIDC"
              label="启用 OIDC"
              description="允许成员使用 OIDC 登录 Infisical。"
              checked={data.isActive}
              disabledReason={toggleReason(canEdit, isGoogleOAuthEnabled, "OIDC")}
              onChange={handleOIDCToggle}
            />
          )}
          <SettingRow
            title={
              <Inline gap={4} wrap={false}>
                OIDC 用户组成员关系映射
                <InfoHoverCard label="关于 OIDC 用户组成员映射">
                  <p>
                    每次登录时从您的 OIDC 提供商同步用户组成员关系。用户将加入与其 OIDC 组名匹配的用户组，并退出不匹配的用户组。开启此项后，手动用户组管理将被禁用。
                  </p>
                  <p>需要在 OIDC 令牌中包含用户组声明。</p>
                  <Alert tone="warn">
                    <AlertTitle>
                      更改仅在用户下次通过 OIDC 登录时生效。
                    </AlertTitle>
                    <AlertDescription>强制执行 OIDC SSO 以缩小此差距。</AlertDescription>
                  </Alert>
                </InfoHoverCard>
                <DocumentationLink href={SSO_DOCS} subject="OIDC group membership mapping" />
              </Inline>
            }
            label="OIDC 用户组成员关系映射"
            description="Infisical 将根据 OIDC 提供商管理用户组成员身份。"
            checked={data?.manageGroupMemberships ?? false}
            disabledReason={canEdit ? undefined : RESTRICTED}
            onChange={handleOIDCGroupManagement}
          />
        </Stack>
      </Card>
      <OidcConfigDialog open={isConfigOpen} onOpenChange={setIsConfigOpen} />
      {upgradeGate}
    </>
  );
};

export const LdapSection = ({ onSwitchProvider }: SectionProps) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data } = sso.useLdapConfig(orgId);
  const { data: subscription } = sso.useSubscription(orgId);
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const updateConfig = sso.useUpdateLdapConfig();
  const createConfig = sso.useCreateLdapConfig();
  const { permission } = useOrgPermission();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isGroupMapOpen, setIsGroupMapOpen] = useState(false);

  const canCreate = permission.can(OrgPermissionActions.Create, OrgPermissionSubjects.Ldap);
  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.Ldap);
  const isGoogleOAuthEnabled = Boolean(organization?.googleSsoAuthEnforced);

  const openUpgrade = () =>
    openUpgradeGate({
      intent: { ...LdapUpgradeIntent, isEnterpriseFeature: true },
      paywallKey: "organization.org-ldap.section"
    });

  const handleLDAPToggle = async (value: boolean) => {
    if (!subscription?.ldap) {
      openUpgrade();
      return;
    }
    try {
      await updateConfig.mutateAsync({ organizationId: orgId, isActive: value });
      saved(`LDAP ${value ? "enabled" : "disabled"}`);
    } catch (error) {
      failed(`Failed to ${value ? "enable" : "disable"} LDAP`, error);
    }
  };

  const addLDAPBtnClick = async () => {
    if (!subscription?.ldap) {
      openUpgrade();
      return;
    }
    try {
      if (!data) {
        await createConfig.mutateAsync({
          organizationId: orgId,
          isActive: false,
          url: "",
          bindDN: "",
          bindPass: "",
          uniqueUserAttribute: "",
          searchBase: "",
          searchFilter: "",
          groupSearchBase: "",
          groupSearchFilter: ""
        });
      }
      setIsConfigOpen(true);
    } catch (error) {
      failed("Failed to start the LDAP configuration", error);
    }
  };

  const openLDAPGroupMapModal = () => {
    if (!subscription?.ldap) {
      openUpgrade();
      return;
    }
    setIsGroupMapOpen(true);
  };

  return (
    <>
      <Card
        variant="framed"
        title={<ProviderLabel kind="app-connection" value={AppConnection.LDAP} />}
        badges={data?.url && configuredBadge}
        action={
          <ProviderMenu
            provider="ldap"
            canEdit={canCreate}
            onEdit={addLDAPBtnClick}
            onSwitchProvider={onSwitchProvider}
          />
        }
      >
        <Stack gap={16}>
          {data?.url && (
            <DataList
              variant="props"
              items={[["Server", <code key="server">{hostOf(data.url)}</code>]]}
            />
          )}
          {data && (
            <SettingRow
              title="启用 LDAP"
              label="启用 LDAP"
              description="允许成员使用 LDAP 登录 Infisical。"
              checked={data.isActive}
              disabledReason={toggleReason(canEdit, isGoogleOAuthEnabled, "LDAP")}
              onChange={handleLDAPToggle}
            />
          )}
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>LDAP 用户组映射</FieldTitle>
              <FieldDescription>
                管理 LDAP 用户组如何映射到 Infisical 中的内部用户组。
              </FieldDescription>
            </FieldContent>
            <Button
              variant="outline"
              disabledReason={canCreate ? undefined : RESTRICTED}
              onClick={openLDAPGroupMapModal}
            >
              配置
            </Button>
          </Field>
        </Stack>
      </Card>
      <LdapConfigDialog open={isConfigOpen} onOpenChange={setIsConfigOpen} />
      <LdapGroupMapsDialog open={isGroupMapOpen} onOpenChange={setIsGroupMapOpen} />
      {upgradeGate}
    </>
  );
};

const providerOptions: { value: SsoProvider; description: string }[] = [
  {
    value: "saml",
    description: "标准企业 SSO，例如 Okta、Azure 或 Google Workspace。"
  },
  {
    value: "oidc",
    description: "基于 OAuth 的身份层，例如 Auth0、Keycloak 或自定义 IdP。"
  },
  { value: "ldap", description: "用于本地部署身份存储的目录协议。" }
];

export const ProviderChooserDialog = ({
  open,
  onOpenChange,
  exclude,
  isAvailable,
  pending,
  onContinue
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exclude: SsoProvider | null;
  isAvailable: (provider: SsoProvider) => boolean;
  pending: boolean;
  onContinue: (provider: SsoProvider) => void;
}) => {
  const [selected, setSelected] = useState<SsoProvider | "">("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setSelected("");
      }}
    >
      <DialogContent pending={pending}>
        <DialogHeader>
          <DialogTitle
            badges={
              <DocumentationLink
                href="https://infisical.com/docs/integrations/user-authentication"
                subject="identity providers"
              />
            }
          >
            {exclude ? "切换身份提供商" : "添加身份提供商"}
          </DialogTitle>
        </DialogHeader>
        <RadioGroup
          aria-label="身份提供商协议"
          value={selected}
          onValueChange={(value) => setSelected(value as SsoProvider)}
        >
          {providerOptions
            .filter(({ value }) => isAvailable(value) && exclude !== value)
            .map(({ value, description }) => (
              <RadioGroupCard
                key={value}
                value={value}
                title={providerLabel(value)}
                description={description}
              />
            ))}
        </RadioGroup>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">取消</Button>
          </DialogClose>
          <Button
            loading={pending}
            disabledReason={selected ? undefined : "Choose a protocol first"}
            onClick={() => {
              if (!selected) return;
              onContinue(selected);
              setSelected("");
            }}
          >
            继续
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const SwitchProviderDialog = ({
  pendingSwitch,
  onOpenChange,
  onConfirm
}: {
  pendingSwitch: { from: SsoProvider; to: SsoProvider } | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
}) => {
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={pendingSwitch !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent icon="sync" pending={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {pendingSwitch
              ? `确定要切换到 ${providerLabel(pendingSwitch.to)} 吗？`
              : "确定要切换身份提供商吗？"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingSwitch
              ? `此操作将清除您当前的 ${providerLabel(pendingSwitch.from)} 配置。在重新配置并激活 ${providerLabel(pendingSwitch.to)} 之前，成员将无法再通过 ${providerLabel(pendingSwitch.from)} 或 SSO 登录。`
              : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <Button
            variant="destructive"
            loading={pending}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
              } finally {
                setPending(false);
              }
            }}
          >
            切换
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

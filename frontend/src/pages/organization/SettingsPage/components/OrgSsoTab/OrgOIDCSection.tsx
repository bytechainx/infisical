import type { JSX } from "react";
import { AlertTriangle, ArrowLeftRight, Info, MoreHorizontal, Pencil } from "lucide-react";

import { OidcSsoUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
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
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Toggle
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission,
  useSubscription
} from "@app/context";
import { OauthGrantType, useGetOauthClients, useGetOIDCConfig } from "@app/hooks/api";
import { useUpdateOIDCConfig } from "@app/hooks/api/oidcConfig/mutations";
import { usePopUp } from "@app/hooks/usePopUp";

import { OIDCModal } from "./OIDCModal";

type Props = {
  onSwitchProvider?: () => void;
};

const TokenExchangeDependentsAlert = () => {
  const { currentOrg } = useOrganization();
  const { data: oauthClients } = useGetOauthClients(currentOrg?.id ?? "");

  const hasTokenExchangeClient = (oauthClients ?? []).some((client) =>
    client.grantTypes.includes(OauthGrantType.TokenExchange)
  );

  if (!hasTokenExchangeClient) return null;

  return (
    <Alert>
      <Info />
      <AlertDescription className="text-xs">
        <p>
          OAuth 应用依赖此配置。禁用 OIDC 将导致应用无法交换令牌。
        </p>
      </AlertDescription>
    </Alert>
  );
};

export const OrgOIDCSection = ({ onSwitchProvider }: Props): JSX.Element => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();
  const { permission } = useOrgPermission();

  const { data, isPending } = useGetOIDCConfig(currentOrg?.id ?? "");
  const { mutateAsync } = useUpdateOIDCConfig();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "addOIDC",
    "upgradePlan"
  ] as const);

  const handleOIDCToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;

    if (!subscription?.oidcSSO) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await mutateAsync({
      organizationId: currentOrg?.id,
      isActive: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} OIDC SSO`,
      type: "success"
    });
  };

  const handleOIDCGroupManagement = async (value: boolean) => {
    if (!currentOrg?.id) return;

    if (!subscription?.oidcSSO) {
      handlePopUpOpen("upgradePlan");
      return;
    }

    await mutateAsync({
      organizationId: currentOrg?.id,
      manageGroupMemberships: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} OIDC 用户组成员映射`,
      type: "success"
    });
  };

  const addOidcButtonClick = async () => {
    if (subscription?.oidcSSO && currentOrg) {
      handlePopUpOpen("addOIDC");
    } else {
      handlePopUpOpen("upgradePlan");
    }
  };

  const isGoogleOAuthEnabled = currentOrg.googleSsoAuthEnforced;
  const canReadOauthClients = permission.can(
    OrgPermissionActions.Read,
    OrgPermissionSubjects.OauthClients
  );

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>OIDC</CardTitle>
          <CardDescription>管理 OIDC 身份验证配置。</CardDescription>
          {!isPending && (
            <CardAction>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton variant="ghost" size="sm" aria-label="OIDC 配置选项">
                    <MoreHorizontal />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <OrgPermissionCan I={OrgPermissionActions.Create} a={OrgPermissionSubjects.Sso}>
                    {(isAllowed) => (
                      <DropdownMenuItem isDisabled={!isAllowed} onClick={addOidcButtonClick}>
                        <Pencil />
                        编辑配置
                      </DropdownMenuItem>
                    )}
                  </OrgPermissionCan>
                  {onSwitchProvider && (
                    <OrgPermissionCan I={OrgPermissionActions.Delete} a={OrgPermissionSubjects.Sso}>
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
          )}
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {canReadOauthClients && <TokenExchangeDependentsAlert />}
            {data && (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>启用 OIDC</FieldTitle>
                  <FieldDescription>
                    允许成员使用 OIDC 登录 Infisical。
                  </FieldDescription>
                </FieldContent>
                {!isPending && (
                  <OrgPermissionCan
                    I={OrgPermissionActions.Edit}
                    a={OrgPermissionSubjects.Sso}
                    tooltipProps={{
                      className: "max-w-sm",
                      side: "left"
                    }}
                    allowedLabel={
                      isGoogleOAuthEnabled
                        ? "You cannot enable OIDC SSO while Google OAuth is enforced. Disable Google OAuth enforcement to enable OIDC SSO."
                        : undefined
                    }
                    renderTooltip={isGoogleOAuthEnabled}
                  >
                    {(isAllowed) => (
                      <div>
                        <Toggle
                          id="enable-oidc-sso"
                          variant="org"
                          checked={data.isActive}
                          onCheckedChange={(value) => handleOIDCToggle(value)}
                          disabled={!isAllowed || isGoogleOAuthEnabled}
                        />
                      </div>
                    )}
                  </OrgPermissionCan>
                )}
              </Field>
            )}
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>
                  OIDC 用户组成员关系映射
                  <HoverCard openDelay={150} closeDelay={150}>
                    <HoverCardTrigger asChild>
                      <Info className="text-muted" />
                    </HoverCardTrigger>
                    <HoverCardContent className="w-lg">
                      <p>
                        每次登录时从您的 OIDC 提供商同步用户组成员关系。用户将加入与其 OIDC 组名匹配的用户组，并退出不匹配的用户组。开启此项后，手动用户组管理将被禁用。
                      </p>
                      <p className="mt-3">
                        需要在 OIDC 令牌中包含用户组声明。{" "}
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline underline-offset-2 hover:text-foreground"
                          href="https://infisical.com/docs/documentation/platform/sso/overview"
                        >
                          有关详细信息，请参阅您的 OIDC 提供方文档。
                        </a>
                      </p>
                      <Alert variant="warning" className="mt-3">
                        <AlertTriangle />
                        <AlertTitle>
                          更改仅在用户下次通过 OIDC 登录时生效。
                        </AlertTitle>
                        <AlertDescription>
                          强制执行 OIDC SSO 以缩小此差距。
                        </AlertDescription>
                      </Alert>
                    </HoverCardContent>
                  </HoverCard>
                </FieldTitle>
                <FieldDescription>
                  Infisical 将根据 OIDC 提供商管理用户组成员身份。
                </FieldDescription>
              </FieldContent>
              <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                {(isAllowed) => (
                  <Toggle
                    id="enforce-org-auth"
                    variant="org"
                    checked={data?.manageGroupMemberships ?? false}
                    onCheckedChange={(value) => handleOIDCGroupManagement(value)}
                    disabled={!isAllowed}
                  />
                )}
              </OrgPermissionCan>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <OIDCModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <UpgradeGate
        paywallKey="organization.org-oidc.section"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...OidcSsoUpgradeIntent,
          isEnterpriseFeature: true
        }}
      />
    </>
  );
};

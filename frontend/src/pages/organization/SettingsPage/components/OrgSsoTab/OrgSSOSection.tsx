import type { JSX } from "react";
import { AlertTriangle, ArrowLeftRight, Info, MoreHorizontal, Pencil } from "lucide-react";

import { SamlSsoUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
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
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useCreateSSOConfig, useGetSSOConfig, useUpdateSSOConfig } from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { SSOModal } from "./SSOModal";

const GROUP_SYNC_SUPPORTED_PROVIDERS = ["google-saml"] as const;

type Props = {
  onSwitchProvider?: () => void;
};

export const OrgSSOSection = ({ onSwitchProvider }: Props): JSX.Element => {
  const { currentOrg } = useOrganization();
  const { subscription } = useSubscription();

  const { data, isPending } = useGetSSOConfig(currentOrg?.id ?? "");
  const { mutateAsync } = useUpdateSSOConfig();
  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "upgradePlan",
    "addSSO"
  ] as const);

  const { mutateAsync: createMutateAsync } = useCreateSSOConfig();

  const handleSamlSSOToggle = async (value: boolean) => {
    if (!currentOrg?.id) return;

    if (!subscription?.samlSSO) {
      handlePopUpOpen("upgradePlan", {
        text: "Your current plan does not include access to SAML SSO. To unlock this feature, please upgrade to Infisical Pro plan."
      });
      return;
    }

    await mutateAsync({
      organizationId: currentOrg?.id,
      isActive: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} SAML SSO`,
      type: "success"
    });
  };

  const handleSamlGroupManagement = async (value: boolean) => {
    if (!currentOrg?.id) return;

    if (!subscription?.samlSSO || !subscription?.groups) {
      handlePopUpOpen("upgradePlan", {
        isEnterpriseFeature: true,
        text: "Your current plan does not include access to SAML group mapping. To unlock this feature, please upgrade to Infisical Enterprise plan."
      });
      return;
    }

    await mutateAsync({
      organizationId: currentOrg?.id,
      enableGroupSync: value
    });

    createNotification({
      text: `已成功 ${value ? "enabled" : "disabled"} SAML 用户组成员映射`,
      type: "success"
    });
  };

  const addSSOBtnClick = async () => {
    try {
      if (subscription?.samlSSO && currentOrg) {
        if (!data) {
          await createMutateAsync({
            organizationId: currentOrg.id,
            authProvider: "okta-saml",
            isActive: false,
            entryPoint: "",
            issuer: "",
            cert: ""
          });
        }

        handlePopUpOpen("addSSO");
      } else {
        handlePopUpOpen("upgradePlan", {
          text: "Your current plan does not include access to SAML SSO. To unlock this feature, please upgrade to Infisical Pro plan."
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const isGoogleOAuthEnabled = currentOrg.googleSsoAuthEnforced;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>SAML</CardTitle>
          <CardDescription>管理 SAML 身份验证配置。</CardDescription>
          {!isPending && (
            <CardAction>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton variant="ghost" size="sm" aria-label="SAML 配置选项">
                    <MoreHorizontal />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <OrgPermissionCan I={OrgPermissionActions.Create} a={OrgPermissionSubjects.Sso}>
                    {(isAllowed) => (
                      <DropdownMenuItem isDisabled={!isAllowed} onClick={addSSOBtnClick}>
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
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>启用 SAML</FieldTitle>
                <FieldDescription>
                  允许成员使用 SAML 登录 Infisical。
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
                      ? "You cannot enable SAML SSO while Google OAuth is enforced. Disable Google OAuth enforcement to enable SAML SSO."
                      : undefined
                  }
                  renderTooltip={isGoogleOAuthEnabled}
                >
                  {(isAllowed) => (
                    <div>
                      <Toggle
                        id="enable-saml-sso"
                        variant="org"
                        checked={data ? data.isActive : false}
                        onCheckedChange={(value) => handleSamlSSOToggle(value)}
                        disabled={!isAllowed || isGoogleOAuthEnabled}
                      />
                    </div>
                  )}
                </OrgPermissionCan>
              )}
            </Field>
            {data && GROUP_SYNC_SUPPORTED_PROVIDERS.includes(data.authProvider) && (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>
                    SAML 用户组成员身份映射
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-lg">
                        <p>
                          启用此功能后，Infisical 将自动在 SAML 提供商与 Infisical 之间同步用户组成员关系。用户将被添加到与其 SAML 组名匹配的 Infisical 用户组中。
                        </p>
                        <p className="mt-3">
                          要使用此功能，您必须在 SAML 响应中将用户组声明包含为 "groups" 属性。{" "}
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-2 hover:text-foreground"
                            href="https://infisical.com/docs/documentation/platform/sso/overview"
                          >
                            有关详细信息，请参阅您的 SAML 提供方文档。
                          </a>
                        </p>
                        <p className="mt-3 flex items-start gap-1.5 text-warning">
                          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            SAML 提供商中的用户组成员变更仅在用户通过 SAML 登录时才会与 Infisical 同步——在 SAML 提供商中将用户移出用户组后，需待其下次通过 SAML 登录才会在 Infisical 中生效。请启用“强制 SAML SSO”以确保此行为生效。
                          </span>
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </FieldTitle>
                  <FieldDescription>
                    Infisical 将根据 SAML 提供商管理用户组成员身份。
                  </FieldDescription>
                </FieldContent>
                <OrgPermissionCan I={OrgPermissionActions.Edit} a={OrgPermissionSubjects.Sso}>
                  {(isAllowed) => (
                    <Toggle
                      id="enable-saml-group-sync"
                      variant="org"
                      checked={data?.enableGroupSync ?? false}
                      onCheckedChange={(value) => handleSamlGroupManagement(value)}
                      disabled={!isAllowed}
                    />
                  )}
                </OrgPermissionCan>
              </Field>
            )}
          </FieldGroup>
        </CardContent>
      </Card>
      <SSOModal
        popUp={popUp}
        handlePopUpClose={handlePopUpClose}
        handlePopUpToggle={handlePopUpToggle}
      />
      <UpgradeGate
        paywallKey="organization.org-sso.section"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...SamlSsoUpgradeIntent,
          isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
        }}
      />
    </>
  );
};

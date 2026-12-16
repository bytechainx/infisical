import { type ReactNode, useEffect, useRef, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Item } from "@infisical/cipher/ui/item";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText, StatusText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";

import {
  applySignInPrefill,
  buildOAuthVariableSettings,
  isOAuthVariableSignInChanged,
  oauthVariableFormIssues,
  type TOAuthVariableFormValues
} from "@app/components/agent-vault/oauthVariableForm";
import {
  defaultOAuthRedirectUri,
  hostOf,
  isMemberProvidedOAuthService,
  isOAuthAuthorizationMissing,
  isMemberSwitchBackToSaved,
  newOAuthAuthorizationId,
  OAUTH_OWN_APP_REQUIRED_ERROR,
  OAUTH_SIGN_IN_FAILED_REJECTION,
  oauthAuthorizedSettingsOf,
  oauthFormSettingsOf,
  oauthSettingsAfterMemberSwitch,
  storedOAuthCredential
} from "@app/components/agent-vault/service-sheet/serviceSchema";
import {
  AgentVaultOauthStatus,
  AgentVaultServiceType,
  AgentVaultVariableReferenceField
} from "@app/hooks/api/agentVault/enums";
import type {
  TAgentVaultOauthVariableSignInStart,
  TAgentVaultService
} from "@app/hooks/api/agentVault/types";

import { OAUTH_STATUS_TEXT } from "./agent-vault-utils";
import { useOAuthAuthorize } from "./oauth";
import {
  AUTOMATIC_SETUP_CLEARED,
  OAUTH_SETTINGS_ADVANCED,
  OAUTH_SETTINGS_ADVANCED_FIELDS,
  OAuthSettingsFields,
  type TOAuthSettingsErrors
} from "./oauth-settings-fields";
import type { TServiceFormApi } from "./service-form";

type TNotice = "registration" | "manual";
type TTone = "ok" | "warn" | "bad";

const STATUS_ICON = { ok: "check-c", warn: "alert", bad: "alert-c" } as const;

const scopeText = (scopes: string[]) => (scopes.length ? scopes.join(", ") : "None");

const SETTINGS_PREFIX = "oauthSettings.";

/**
 * An HTTP or MCP service's OAuth sign-in: the provider, client and scopes, and either an authorization that a save
 * then keeps, or a sign-in each member makes with them. The service can be saved before it is authorized.
 */
export const ServiceOAuthSignIn = ({
  projectId,
  service,
  api,
  onWaitingChange
}: {
  projectId: string;
  service?: TAgentVaultService;
  api: TServiceFormApi;
  onWaitingChange: (isWaiting: boolean) => void;
}) => {
  const { form, patch, err, setErrors } = api;
  const isMcp = form.serviceType === AgentVaultServiceType.Mcp;
  const mcpServerUrl = isMcp ? form.serverUrl.trim() : "";
  const isMemberProvided = form.memberProvidedFields.includes(
    AgentVaultVariableReferenceField.CredentialValue
  );
  const settings = form.oauthSettings;
  const errors = Object.fromEntries(
    (Object.keys(settings) as (keyof TOAuthVariableFormValues)[]).map((field) => [
      field,
      err(`${SETTINGS_PREFIX}${field}`)
    ])
  ) as TOAuthSettingsErrors;
  const hasManualEndpoint = Boolean(
    settings.authorizationEndpoint.trim() || settings.tokenEndpoint.trim()
  );
  const [isOwnAppChosen, setIsOwnApp] = useState(() => Boolean(settings.clientId.trim()));
  // A save the provider refused for want of a client of the admin's own.
  const isOwnAppRequiredBySave = Boolean(err(OAUTH_OWN_APP_REQUIRED_ERROR));
  const isOwnApp = isOwnAppChosen || hasManualEndpoint || isOwnAppRequiredBySave;
  const [advanced, setAdvanced] = useState(() =>
    settings.authorizationEndpoint ||
    settings.tokenEndpoint ||
    settings.redirectUri ||
    settings.tokenEndpointAuthMethod
      ? OAUTH_SETTINGS_ADVANCED
      : ""
  );
  const hasAdvancedError = OAUTH_SETTINGS_ADVANCED_FIELDS.some((field) => Boolean(errors[field]));
  useEffect(() => {
    if (hasAdvancedError) setAdvanced(OAUTH_SETTINGS_ADVANCED);
  }, [hasAdvancedError]);
  const [notice, setNotice] = useState<TNotice | null>(null);
  // What the sign-in was started with, so an edit made while it is open doesn't count as authorized.
  const startedWith = useRef("");

  const stored = storedOAuthCredential(service, mcpServerUrl);
  const storedSettings = stored?.settings ?? null;
  const isStoredConnected = Boolean(stored && stored.status !== AgentVaultOauthStatus.NotConnected);
  const isSignInChanged = Boolean(
    storedSettings && isOAuthVariableSignInChanged(storedSettings, settings)
  );
  const isNewlyAuthorized = Boolean(newOAuthAuthorizationId(form));
  const isServerUrlChanged = isOAuthAuthorizationMissing(form, service);

  const setSettings = (values: Partial<TOAuthVariableFormValues>) => {
    patch({ oauthSettings: { ...settings, ...values } });
    setErrors((current) => {
      const next = { ...current };
      Object.keys(values).forEach((field) => {
        next[`${SETTINGS_PREFIX}${field}`] = undefined;
      });
      return next;
    });
  };

  const {
    state,
    isWaiting,
    redirectUri: startRedirectUri,
    isOAuthAdvertised,
    authorizeWithSettings,
    cancel
  } = useOAuthAuthorize({
    onAuthorized: (authorization) => {
      setNotice(null);
      patch({
        oauthAuthorizationRejection: "",
        oauthAuthorizedSettings: startedWith.current,
        oauthScopes: authorization.scopes,
        oauthAuthorizationId: authorization.id
      });
    },
    onFailed: () => patch({ oauthAuthorizationRejection: OAUTH_SIGN_IN_FAILED_REJECTION })
  });

  useEffect(() => {
    onWaitingChange(isWaiting);
  }, [isWaiting, onWaitingChange]);
  useEffect(() => () => onWaitingChange(false), [onWaitingChange]);

  const changeMemberProvided = (isOn: boolean) => {
    cancel();
    setNotice(null);
    const nextSettings = oauthSettingsAfterMemberSwitch(service, isOn, settings);
    patch({
      memberProvidedFields: isOn ? [AgentVaultVariableReferenceField.CredentialValue] : [],
      oauthAuthorizationId: "",
      oauthAuthorizationRejection: "",
      oauthSettings: nextSettings
    });
    if (isMemberSwitchBackToSaved(service, isOn))
      setIsOwnApp(Boolean(nextSettings.clientId.trim()));
    setErrors({});
  };

  const applyNotReady = (start: TAgentVaultOauthVariableSignInStart) => {
    if (start.manualSetupRequired) {
      if (start.prefill) setSettings(applySignInPrefill(settings, start.prefill));
      setIsOwnApp(true);
      setAdvanced(OAUTH_SETTINGS_ADVANCED);
      setNotice("manual");
      return;
    }
    if (start.registrationRequired) {
      setIsOwnApp(true);
      setNotice("registration");
    }
  };

  // The popup has to open synchronously in this click, so the settings are checked here rather than on save.
  const handleAuthorize = () => {
    const issues = oauthVariableFormIssues(settings, { serverUrlOfService: isMcp });
    if (issues.length) {
      setErrors((current) => ({
        ...current,
        ...Object.fromEntries(
          issues.map(({ field, message }) => [`${SETTINGS_PREFIX}${field}`, message])
        )
      }));
      return;
    }
    const clientSecret = settings.clientId.trim() ? settings.clientSecret : "";
    startedWith.current = oauthAuthorizedSettingsOf(form);
    patch({ oauthAuthorizationId: "" });
    authorizeWithSettings(
      {
        projectId,
        serviceType: isMcp ? AgentVaultServiceType.Mcp : AgentVaultServiceType.Http,
        settings: buildOAuthVariableSettings(settings),
        ...(isMcp ? { serverUrl: mcpServerUrl } : {}),
        ...(service ? { serviceId: service.id } : {}),
        ...(clientSecret ? { clientSecret } : {})
      },
      applyNotReady
    );
  };

  const host = hostOf(
    isMcp ? mcpServerUrl : settings.serverUrl.trim() || settings.authorizationEndpoint.trim()
  );
  const isAppRedirect = !isMemberProvided && Boolean(settings.redirectUri.trim());
  const hasProvider = isMcp
    ? Boolean(mcpServerUrl)
    : Boolean(settings.serverUrl.trim() || settings.authorizationEndpoint.trim());
  const canStartSignIn = !isAppRedirect && hasProvider;
  const registerUri =
    (isMemberProvided ? "" : settings.redirectUri.trim()) ||
    startRedirectUri ||
    defaultOAuthRedirectUri();
  const savedClientId = isMemberProvided
    ? oauthFormSettingsOf(isMemberProvidedOAuthService(service) ? service : null).clientId
    : (storedSettings?.clientId ?? "");
  const hasStoredSecret =
    Boolean(savedClientId) &&
    settings.clientId.trim() === savedClientId &&
    (isMemberProvided || !isSignInChanged);

  const status = ((): { title: string; tone?: TTone; detail: ReactNode } => {
    if (state.status === "failed")
      return {
        title: "无法授权",
        tone: "bad",
        detail:
          stored && isStoredConnected && isSignInChanged
            ? `${state.message} The sign-in settings changed, so saving signs the service out.`
            : state.message
      };
    if (isNewlyAuthorized)
      return {
        title: isStoredConnected ? "已重新授权" : "已授权",
        tone: "ok",
        detail: <SmallText muted>作用域： {scopeText(form.oauthScopes)}</SmallText>
      };
    if (isWaiting)
      // The saved login keeps working until the new one replaces it.
      return {
        title:
          OAUTH_STATUS_TEXT[
            stored && isStoredConnected ? stored.status : AgentVaultOauthStatus.NotConnected
          ],
        detail: "Continue in the window that opened."
      };
    if (isServerUrlChanged)
      return {
        title: "重新授权",
        tone: "warn",
        detail:
          "The server URL changed, so authorize the server again. Its sign-in is for the old URL."
      };
    if (isAppRedirect && !isStoredConnected)
      return {
        title: OAUTH_STATUS_TEXT[AgentVaultOauthStatus.NotConnected],
        detail: "Sign in from your app. Its redirect URI finishes the sign-in there."
      };
    if (stored && isStoredConnected && isSignInChanged)
      return {
        title: "保存后将注销该服务",
        tone: "warn",
        detail:
          "The sign-in settings changed, so the current authorization stops working. Authorize again, or save and authorize later."
      };
    if (!stored || !isStoredConnected)
      return {
        title: OAUTH_STATUS_TEXT[AgentVaultOauthStatus.NotConnected],
        detail:
          "Sessions can't use this service until it is authorized. You can save it first and authorize it later."
      };
    const granted = new Set(stored.grantedScopes);
    const requested = stored.requiredScopes.filter((scope) => !granted.has(scope));
    const scopes = (
      <Stack gap={2}>
        <SmallText muted>作用域： {scopeText(stored.grantedScopes)}</SmallText>
        {requested.length > 0 && <SmallText muted>已请求： {requested.join(", ")}</SmallText>}
      </Stack>
    );
    if (stored.status === AgentVaultOauthStatus.NeedsReauthorization)
      return {
        title: OAUTH_STATUS_TEXT[stored.status],
        tone: "bad",
        detail: stored.lastError ?? `${host} no longer accepts this authorization.`
      };
    if (stored.status === AgentVaultOauthStatus.NeedsAdditionalScopes)
      return {
        title: OAUTH_STATUS_TEXT[stored.status],
        tone: "warn",
        detail: (
          <Stack gap={2}>
            <SmallText muted>
              代理请求了尚未授予的权限范围。请重新授权以添加这些范围。
            </SmallText>
            {scopes}
          </Stack>
        )
      };
    return {
      title: OAUTH_STATUS_TEXT[stored.status],
      tone: "ok",
      detail: (
        <Stack gap={2}>
          {stored.lastError && (
            <Tooltip content={stored.lastError}>
              <SmallText muted tabIndex={0}>
                上次令牌刷新失败。
              </SmallText>
            </Tooltip>
          )}
          {scopes}
        </Stack>
      )
    };
  })();

  const isProblem =
    state.status === "failed" ||
    (!isNewlyAuthorized && stored?.status !== AgentVaultOauthStatus.Connected);
  let authorizeLabel = "Authorize";
  if (state.status === "failed") authorizeLabel = "Try again";
  else if (isNewlyAuthorized || (isStoredConnected && !isSignInChanged))
    authorizeLabel = "Reauthorize";

  let authorizeAction: ReactNode = null;
  if (isWaiting)
    authorizeAction = (
      <Inline gap={8}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading
          loadingLabel="Waiting for sign-in"
        >
          {authorizeLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={cancel}>
          取消
        </Button>
      </Inline>
    );
  else if (!isAppRedirect)
    authorizeAction = (
      <Button
        type="button"
        variant={isProblem ? "primary" : "outline"}
        size="sm"
        disabledReason={(() => {
          if (canStartSignIn) return undefined;
          return isMcp
            ? "Enter the server URL on the Details step first."
            : "Enter the server URL, or the authorization and token URLs under Advanced OAuth options.";
        })()}
        onClick={handleAuthorize}
      >
        {authorizeLabel}
      </Button>
    );

  return (
    <>
      <Switch
        label="每位成员连接各自的账户"
        description={
          isMemberProvided
            ? "会话使用发起人（或被代为发起会话的用户）的账户。成员从“服务”页面进行连接。"
            : "每个会话都使用您在此处授权的账户。"
        }
        checked={isMemberProvided}
        disabled={isWaiting}
        onChange={changeMemberProvided}
      />
      <OAuthSettingsFields
        values={settings}
        errors={errors}
        onChange={(field, value) => setSettings({ [field]: value })}
        isOwnApp={isOwnApp}
        onOwnAppChange={(own) => {
          setIsOwnApp(own);
          if (!own) setSettings(AUTOMATIC_SETUP_CLEARED);
        }}
        advanced={advanced}
        onAdvancedChange={setAdvanced}
        disabled={isWaiting}
        registerUri={registerUri}
        hasStoredSecret={hasStoredSecret}
        showServerUrl={!isMcp}
        showRedirectUri={!isMemberProvided}
        serverUrlPlaceholder="https://api.example.com"
        serverUrlDescription="The API's server or its sign-in provider. Infisical finds the sign-in endpoints from it."
      />
      {isMemberProvided && err("oauthAuthorizationId") && (
        <Alert tone="bad" title="成员无法使用这些设置登录">
          {err("oauthAuthorizationId")}
        </Alert>
      )}
      {!isMemberProvided && (
        <Field label="授权" error={err("oauthAuthorizationId")}>
          <Stack gap={12}>
            {notice === "registration" && !isWaiting && isOAuthAdvertised && (
              <Alert tone="warn" title={`${host} 需要您自己的 OAuth 应用`}>
                它不允许 Infisical 注册客户端。请输入您的 OAuth 应用客户端 ID 和客户端密钥，然后重新授权。
              </Alert>
            )}
            {notice === "registration" && !isWaiting && !isOAuthAdvertised && (
              <Alert tone="warn" title={`${host} 似乎未使用 OAuth`}>
                服务器已响应，但未发送 OAuth 质询且未提供 OAuth 元数据。请检查服务器 URL。如果服务器确实使用 OAuth，请输入 OAuth 应用的客户端 ID 和客户端密钥，然后重新授权。
              </Alert>
            )}
            {notice === "manual" && !isWaiting && (
              <Alert tone="warn" title={`检查 ${host} 的登录端点`}>
                Infisical 无法确认这些信息，因此已将其填入高级 OAuth 选项中供您核对。请输入您的 OAuth 应用客户端 ID，然后重新授权。
              </Alert>
            )}
            <Item
              variant="outline"
              title={
                status.tone ? (
                  <StatusText tone={status.tone} icon={STATUS_ICON[status.tone]}>
                    {status.title}
                  </StatusText>
                ) : (
                  status.title
                )
              }
              description={status.detail}
              actions={authorizeAction}
            />
            {form.oauthAuthorizationRejection &&
              isStoredConnected &&
              !isSignInChanged &&
              !isWaiting && (
                <div>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => {
                      cancel();
                      patch({ oauthAuthorizationRejection: "" });
                      setErrors((current) => ({ ...current, oauthAuthorizationId: undefined }));
                    }}
                  >
                    保留当前登录
                  </Button>
                </div>
              )}
          </Stack>
        </Field>
      )}
    </>
  );
};

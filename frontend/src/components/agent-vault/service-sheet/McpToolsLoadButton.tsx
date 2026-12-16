import { ReactNode, useEffect, useId, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { RefreshCwIcon } from "lucide-react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Item,
  ItemActions,
  ItemContent,
  Spinner
} from "@app/components/v3";
import { AgentVaultCredentialType, AgentVaultServiceType } from "@app/hooks/api/agentVault";
import {
  TAgentVaultOauthVariableSignInStart,
  TAgentVaultService,
  TCreateAgentVaultOauthAuthorizationDTO
} from "@app/hooks/api/agentVault/types";

import {
  applySignInPrefill,
  buildOAuthVariableSettings,
  isOAuthVariableSignInChanged,
  TOAuthVariableFormValues
} from "../oauthVariableForm";
import { TMcpToolsOwnCredential } from "./serviceRequest";
import { hostOf, serverUrlOf, storedMemberOAuthSettings, TServiceForm } from "./serviceSchema";
import { useOAuthAuthorize } from "./useOAuthAuthorize";

const NOT_SAVED = "Used once to read the tool list. Infisical doesn't save it.";

type Props = {
  projectId: string;
  service?: TAgentVaultService | null;
  label: string;
  isLoading: boolean;
  // Resolves to why the load failed, or null once the list is loaded.
  onLoad: (own: TMcpToolsOwnCredential) => Promise<string | null>;
  onGoToDetails: () => void;
  onGoToOwnApp: (message?: string) => void;
  onSignInChange?: (isSigningIn: boolean) => void;
};

/**
 * Loads the tool list of a service whose members each provide their own credential, with a token or sign-in of the
 * admin's own, entered in a dialog. It goes only to the list call and is never saved.
 */
export const McpToolsLoadButton = ({
  projectId,
  service,
  label,
  isLoading,
  onLoad,
  onGoToDetails,
  onGoToOwnApp,
  onSignInChange
}: Props) => {
  const { control, getValues, setValue } = useFormContext<TServiceForm>();
  const [credentialType, serverUrl, oauthSettings] = useWatch({
    control,
    name: ["credentialType", "serverUrl", "oauthSettings"]
  });
  const trimmedUrl = serverUrl.trim();
  const host = hostOf(trimmedUrl);
  const isOAuth = credentialType === AgentVaultCredentialType.OAuth;

  const tokenInputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [token, setToken] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setupNeeded, setSetupNeeded] = useState<"client" | "endpoints" | null>(null);

  const load = async (own: TMcpToolsOwnCredential) => {
    setLoadError(null);
    const error = await onLoad(own);
    if (error) {
      setLoadError(error);
      return;
    }
    setToken("");
    setIsOpen(false);
  };

  const { state, isOAuthAdvertised, authorizeWithSettings, cancel } = useOAuthAuthorize({
    onAuthorized: (authorization) => {
      load({ authorizationId: authorization.id }).catch(() => undefined);
    }
  });
  const isWaiting = state.status === "starting" || state.status === "pending";

  useEffect(() => {
    onSignInChange?.(isWaiting);
  }, [isWaiting, onSignInChange]);
  useEffect(() => () => onSignInChange?.(false), [onSignInChange]);

  const typedSettings = { ...oauthSettings, redirectUri: "" };
  const savedSettings = storedMemberOAuthSettings(service);
  const isSavedClientKept = Boolean(
    savedSettings?.clientId &&
    !typedSettings.clientSecret &&
    !isOAuthVariableSignInChanged(savedSettings, typedSettings)
  );
  // The saved secret is sent only for the server the service was saved with, so a new URL needs it typed again.
  const isSecretNeededAgain = isSavedClientKept && serverUrlOf(service) !== trimmedUrl;

  // A saved admin-entered client signs the admin in the way it signs in a member, since only the server holds its
  // secret. Otherwise the settings on the Credential step are the ones the save stores, and a refused registration
  // comes back as registrationRequired, which a member's sign-in can't offer.
  const signInParams = (): TCreateAgentVaultOauthAuthorizationDTO => {
    if (service && isSavedClientKept && !isSecretNeededAgain) {
      return { projectId, serverUrl: trimmedUrl, serviceId: service.id, personal: true };
    }
    const clientSecret = typedSettings.clientId.trim() ? typedSettings.clientSecret : "";
    return {
      projectId,
      serverUrl: trimmedUrl,
      serviceType: AgentVaultServiceType.Mcp,
      settings: buildOAuthVariableSettings(typedSettings),
      ...(clientSecret ? { clientSecret } : {})
    };
  };

  // Endpoints Infisical couldn't confirm come back filled in, for the admin to check on the Credential step.
  const applyNotReady = (start: TAgentVaultOauthVariableSignInStart) => {
    if (!start.manualSetupRequired) {
      setSetupNeeded("client");
      return;
    }
    if (start.prefill) {
      Object.entries(applySignInPrefill(getValues("oauthSettings"), start.prefill)).forEach(
        ([field, value]) =>
          setValue(`oauthSettings.${field as keyof TOAuthVariableFormValues}`, value, {
            shouldDirty: true
          })
      );
    }
    setSetupNeeded("endpoints");
  };

  const signIn = () => {
    setLoadError(null);
    setSetupNeeded(null);
    authorizeWithSettings(signInParams(), applyNotReady);
  };

  const loadWithToken = () => {
    if (token && !isLoading) load({ token }).catch(() => undefined);
  };

  const changeOpen = (nextOpen: boolean) => {
    if (!nextOpen) cancel();
    setIsOpen(nextOpen);
    setToken("");
    setLoadError(null);
    setSetupNeeded(null);
  };

  const isBusy = isLoading || isWaiting;

  let signInAction: ReactNode;
  if (isLoading) {
    signInAction = (
      <Button type="button" variant="outline" size="sm" isDisabled>
        <Spinner size="xs" variant="av" />
        正在加载工具...
      </Button>
    );
  } else if (isWaiting) {
    signInAction = (
      <Button type="button" variant="outline" size="sm" className="shrink-0" isDisabled>
        <Spinner size="xs" variant="av" />
        等待登录...
      </Button>
    );
  } else {
    signInAction = (
      <Button type="button" variant="av" size="sm" className="shrink-0" onClick={signIn}>
        {state.status === "failed" || loadError ? "重试" : "登录"}
      </Button>
    );
  }

  const hasClientId = Boolean(typedSettings.clientId.trim());
  let credentialStepMessage: string | undefined;
  if (!isOAuthAdvertised) {
    credentialStepMessage = `${host} doesn't look like it uses OAuth. If the server does use OAuth, enter your OAuth app's client ID and secret above, then go back to the Tools step and load the tools again.`;
  } else if (setupNeeded === "endpoints") {
    credentialStepMessage = `Infisical couldn't confirm ${host}'s sign-in endpoints, so they are filled in under Advanced OAuth Options for you to check.${hasClientId ? "" : " Enter your OAuth app's client ID too."} Then go back to the Tools step and load the tools again.`;
  }

  const signInProblem = state.status === "failed" ? state.message : loadError;
  const signInDetail = isWaiting ? "Continue in the window that opened." : NOT_SAVED;

  return (
    <>
      <Button
        type="button"
        variant="text"
        size="xs"
        className="text-muted"
        isDisabled={!trimmedUrl}
        onClick={() => changeOpen(true)}
      >
        <RefreshCwIcon />
        {label}
      </Button>

      <Dialog open={isOpen} onOpenChange={changeOpen}>
        <DialogContent isPending={isLoading}>
          <DialogHeader>
            <DialogTitle className="truncate" title={`从 ${host} 加载工具`}>
              加载工具来源 {host}
            </DialogTitle>
            <DialogDescription>
              {isOAuth
                ? `使用您的 ${host} 账户登录以加载可供选择的工具。`
                : `输入 ${host} 的令牌以加载可供选择的工具。`}
            </DialogDescription>
          </DialogHeader>

          {isOAuth ? (
            <div className="flex flex-col gap-3">
              <Item variant="outline">
                <ItemContent className="min-w-0">
                  <span className="truncate text-sm text-foreground" title={host}>
                    {host}
                  </span>
                  {signInProblem ? (
                    <span className="text-xs text-danger">{signInProblem}</span>
                  ) : (
                    <span className="text-xs text-muted">{signInDetail}</span>
                  )}
                </ItemContent>
                <ItemActions>{signInAction}</ItemActions>
              </Item>
              {isSecretNeededAgain && !setupNeeded && !isWaiting && (
                <div className="flex flex-col items-start gap-2 text-xs text-muted">
                  服务器 URL 已更改，因此不会向其发送已保存的客户端密钥。如果您的 OAuth 应用有客户端密钥，请在“凭证”步骤中重新输入，然后重新加载工具。
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      changeOpen(false);
                      onGoToOwnApp(
                        "The server URL changed, so the saved client secret won't be sent to it. If your OAuth app has a client secret, enter it again. Then go back to the Tools step and load the tools again."
                      );
                    }}
                  >
                    前往凭据步骤
                  </Button>
                </div>
              )}
              {setupNeeded && !isWaiting && (
                <div className="flex flex-col items-start gap-2 text-xs text-muted">
                  {isOAuthAdvertised && setupNeeded === "endpoints" && (
                    <>
                      Infisical 无法确认 {host}的登录端点，因此已为您自动填入凭证步骤中的“高级 OAuth 选项”下，供您核对。{hasClientId ? "" : "请同时在那里输入您的 OAuth 应用客户端 ID。"} 然后重新加载工具。
                    </>
                  )}
                  {isOAuthAdvertised && setupNeeded === "client" && (
                    <>
                      {host} 不允许 Infisical 为登录注册客户端。请在“凭据”步骤中输入您的 OAuth 应用的客户端 ID，然后重新加载工具。
                    </>
                  )}
                  {!isOAuthAdvertised && (
                    <>
                      {host} 似乎未使用 OAuth。请检查“详情”步骤中的服务器 URL。如果服务器确实使用 OAuth，请在“凭据”步骤中输入您的 OAuth 应用的客户端 ID，然后重新加载工具。
                    </>
                  )}
                  <div className="flex gap-2">
                    {!isOAuthAdvertised && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          changeOpen(false);
                          onGoToDetails();
                        }}
                      >
                        前往详情步骤
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        changeOpen(false);
                        onGoToOwnApp(credentialStepMessage);
                      }}
                    >
                      前往凭据步骤
                    </Button>
                  </div>
                </div>
              )}
              <DialogFooter>
                {isWaiting ? (
                  <Button type="button" variant="outline" onClick={cancel}>
                    取消登录
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    isDisabled={isLoading}
                    onClick={() => changeOpen(false)}
                  >
                    关闭
                  </Button>
                )}
              </DialogFooter>
            </div>
          ) : (
            <>
              <Field data-invalid={Boolean(loadError)}>
                <FieldLabel htmlFor={tokenInputId}>您的令牌</FieldLabel>
                <FieldContent>
                  <Input
                    id={tokenInputId}
                    type="password"
                    value={token}
                    isError={Boolean(loadError)}
                    onChange={(event) => {
                      setToken(event.target.value);
                      setLoadError(null);
                    }}
                    // A form here would submit the service sheet's form too, since React events cross the portal.
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      loadWithToken();
                    }}
                    maxLength={8192}
                    autoComplete="new-password"
                    spellCheck={false}
                  />
                  <FieldDescription>{NOT_SAVED}</FieldDescription>
                  <FieldError>{loadError}</FieldError>
                </FieldContent>
              </Field>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={isBusy}
                  onClick={() => changeOpen(false)}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  variant="av"
                  isDisabled={!token || isBusy}
                  isPending={isLoading}
                  onClick={loadWithToken}
                >
                  加载工具
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

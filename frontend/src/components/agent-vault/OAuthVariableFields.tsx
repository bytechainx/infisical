import { ReactNode, useEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CheckIcon, CircleAlertIcon, CircleXIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Field,
  FieldContent,
  FieldLabel,
  Spinner
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultVariableActions,
  ProjectPermissionSub,
  useProjectPermission
} from "@app/context";
import { AgentVaultOauthStatus, useRefreshAgentVaultVariables } from "@app/hooks/api/agentVault";
import {
  TAgentVaultOauthVariableSignInStart,
  TAgentVaultVariable
} from "@app/hooks/api/agentVault/types";

import { OAuthSettingsFields, useOAuthSettingsLayout } from "./OAuthSettingsFields";
import {
  applySignInPrefill,
  isOAuthClientSecretRequired,
  isOAuthVariableSignInChanged,
  OAUTH_CLIENT_SECRET_REQUIRED_MESSAGE,
  TOAuthVariableFormValues,
  TVariableFormValues
} from "./oauthVariableForm";
import { Scopes, Status } from "./service-sheet/OAuthStatus";
import {
  defaultOAuthRedirectUri,
  hostOf,
  OAUTH_STATUS_LABELS
} from "./service-sheet/serviceSchema";
import { useOAuthAuthorize } from "./service-sheet/useOAuthAuthorize";

type TNotice = "registration" | "manual";

type Props = {
  /** The variable as last saved, or null before the first save. */
  variable: TAgentVaultVariable | null;
  /** Validates the form at once, marking each problem on its field, and returns its values or null. */
  getValidValues: () => TVariableFormValues | null;
  /** Saves what the form holds, creating the variable the first time, and returns the saved variable. */
  persist: (values: TVariableFormValues) => Promise<TAgentVaultVariable>;
  projectId: string;
  onSignInChange: (isSigningIn: boolean) => void;
  /** A sign-in finished here, so the variable as last saved is now connected. */
  onAuthorized: () => void;
  /** Hands the sign-in action to the form's footer, which starts it: the window has to open in the same click. */
  registerAuthorize: (authorize: () => void) => void;
  /** Whether a sign-in can start here: the caller may edit variables, the server is set, and no app hosts the callback. */
  onCanAuthorizeChange: (canStart: boolean) => void;
  /** A sign-in started elsewhere that needs more settings before it can go ahead. */
  initialSignInStart?: TAgentVaultOauthVariableSignInStart | null;
};

export const OAuthVariableFields = ({
  variable,
  getValidValues,
  persist,
  projectId,
  onSignInChange,
  onAuthorized,
  registerAuthorize,
  onCanAuthorizeChange,
  initialSignInStart
}: Props) => {
  const { control, setValue, getValues, resetField, setError } =
    useFormContext<TVariableFormValues>();
  const formValues = useWatch({ control }) as TVariableFormValues;
  const { serverUrl, authorizationEndpoint, redirectUri } = formValues;
  const { permission } = useProjectPermission();
  // Starting a sign-in writes the variable's tokens, which the API allows only to whoever can edit variables.
  const canAuthorize = permission.can(
    ProjectPermissionAgentVaultVariableActions.Edit,
    ProjectPermissionSub.AgentVaultVariables
  );
  const layout = useOAuthSettingsLayout("");
  const [notice, setNotice] = useState<TNotice | null>(null);
  const [authorizedScopes, setAuthorizedScopes] = useState<string[] | null>(null);
  const sentSecretRef = useRef("");
  const refreshVariables = useRefreshAgentVaultVariables(projectId);

  const {
    state,
    redirectUri: startRedirectUri,
    authorizeVariable,
    cancel
  } = useOAuthAuthorize({
    onAuthorized: (authorization) => {
      setNotice(null);
      setAuthorizedScopes(authorization.scopes);
      // The sign-in saved the secret it was sent, so the field goes back to keeping the saved one.
      if (sentSecretRef.current && getValues("clientSecret") === sentSecretRef.current) {
        resetField("clientSecret", { defaultValue: "" });
      }
      onAuthorized();
      refreshVariables();
    }
  });
  const isWaiting = state.status === "starting" || state.status === "pending";

  useEffect(() => {
    onSignInChange(isWaiting);
  }, [isWaiting, onSignInChange]);
  useEffect(() => () => onSignInChange(false), [onSignInChange]);

  const applyNotReady = (start: TAgentVaultOauthVariableSignInStart) => {
    if (start.manualSetupRequired) {
      if (start.prefill) {
        Object.entries(applySignInPrefill(getValues(), start.prefill)).forEach(([field, value]) =>
          setValue(field as keyof TOAuthVariableFormValues, value, { shouldDirty: true })
        );
      }
      layout.showOwnApp();
      layout.showAdvanced();
      setNotice("manual");
      return;
    }
    if (start.registrationRequired) {
      layout.showOwnApp();
      setNotice("registration");
    }
  };

  // Applied once, on open: the answer belongs to the sign-in that opened the dialog.
  const initialStartRef = useRef(initialSignInStart);
  useEffect(() => {
    if (initialStartRef.current) applyNotReady(initialStartRef.current);
  }, []);

  // Checked here rather than on submit: the sign-in window has to open synchronously in this click.
  const handleAuthorize = () => {
    const values = getValidValues();
    if (!values) return;
    if (variable?.oauth && isOAuthClientSecretRequired(variable.oauth, values)) {
      setError(
        "clientSecret",
        { message: OAUTH_CLIENT_SECRET_REQUIRED_MESSAGE },
        { shouldFocus: true }
      );
      return;
    }
    setAuthorizedScopes(null);
    const clientSecret = values.clientId.trim() ? values.clientSecret : "";
    sentSecretRef.current = clientSecret;
    authorizeVariable(async () => {
      const saved = await persist(values);
      return { variableId: saved.id, ...(clientSecret ? { clientSecret } : {}) };
    }, applyNotReady);
  };

  useEffect(() => {
    registerAuthorize(handleAuthorize);
  });

  const host = hostOf(serverUrl.trim() || authorizationEndpoint.trim());
  const oauth = variable?.oauth ?? null;
  const connection = oauth?.connection ?? null;
  // A sign-in from here would return to the app that hosts the callback, not to Infisical.
  const isAppRedirect = Boolean(redirectUri.trim());
  const canStartSignIn =
    canAuthorize && !isAppRedirect && Boolean(serverUrl.trim() || authorizationEndpoint.trim());
  useEffect(() => {
    onCanAuthorizeChange(canStartSignIn);
  }, [canStartSignIn, onCanAuthorizeChange]);
  // The API takes a client secret only with a sign-in, which can't start here for an app's redirect URI.
  const typedSecret = formValues.clientSecret;
  useEffect(() => {
    if (isAppRedirect && typedSecret) setValue("clientSecret", "", { shouldDirty: true });
  }, [isAppRedirect, typedSecret, setValue]);
  const registerUri = redirectUri.trim() || startRedirectUri || defaultOAuthRedirectUri();
  const hasStoredSecret =
    Boolean(oauth?.clientId) &&
    (authorizedScopes !== null || oauth?.status !== AgentVaultOauthStatus.NotConnected) &&
    !(oauth && isOAuthVariableSignInChanged(oauth, formValues));

  const renderStatus = (): { head: ReactNode; details?: ReactNode } | null => {
    if (state.status === "failed") {
      return {
        head: (
          <Status icon={<CircleXIcon />} tone="danger" title="无法授权">
            {state.message}
          </Status>
        )
      };
    }
    if (authorizedScopes !== null) {
      return {
        head: <Status icon={<CheckIcon />} title={connection ? "已重新授权" : "已授权"} />,
        details: <Scopes granted={authorizedScopes} requested={[]} />
      };
    }
    if (!oauth || !connection) return null;
    const requested = connection.requiredScopes.filter(
      (scope) => !connection.grantedScopes.includes(scope)
    );
    let head: ReactNode;
    if (oauth.status === AgentVaultOauthStatus.NeedsReauthorization) {
      head = (
        <Status
          icon={<CircleXIcon />}
          tone="danger"
          title={OAUTH_STATUS_LABELS[AgentVaultOauthStatus.NeedsReauthorization]}
        >
          {connection.lastError ?? `${host} 不再接受此授权。`}
        </Status>
      );
    } else if (oauth.status === AgentVaultOauthStatus.NeedsAdditionalScopes) {
      head = (
        <Status
          icon={<CircleAlertIcon />}
          tone="warning"
          title={OAUTH_STATUS_LABELS[AgentVaultOauthStatus.NeedsAdditionalScopes]}
        >
          代理请求了尚未授予的权限范围。请重新授权以添加这些范围。
        </Status>
      );
    } else {
      head = (
        <Status icon={<CheckIcon />} title={OAUTH_STATUS_LABELS[AgentVaultOauthStatus.Connected]} />
      );
    }
    return {
      head,
      details: <Scopes granted={connection.grantedScopes} requested={requested} />
    };
  };

  let authorizeAction: ReactNode = null;
  if (isWaiting) {
    authorizeAction = (
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="sm" isDisabled>
          <Spinner size="xs" className="m-0 shrink-0" variant="av" />
          等待登录...
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={cancel}>
          取消
        </Button>
      </div>
    );
  } else if (isAppRedirect) {
    authorizeAction = (
      <span className="max-w-xs shrink-0 text-right text-xs text-muted">
        请从您的应用登录。其重定向 URI 将在那里完成登录。
      </span>
    );
  }

  const status = renderStatus();

  return (
    <>
      <OAuthSettingsFields
        prefix=""
        layout={layout}
        isWaiting={isWaiting}
        registerUri={registerUri}
        hasStoredSecret={hasStoredSecret}
        serverUrlPlaceholder="https://mcp.example.com/mcp"
        serverUrlDescription="The server to sign in to. Infisical finds its sign-in endpoints from it."
      />

      <Field>
        <FieldLabel>授权</FieldLabel>
        <FieldContent>
          <div className="flex flex-col gap-3">
            {notice === "registration" && !isWaiting && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>{host} 需要您自己的 OAuth 应用</AlertTitle>
                <AlertDescription>
                  它不允许 Infisical 注册客户端。请输入您的 OAuth 应用客户端 ID 和客户端密钥，然后重新授权。
                </AlertDescription>
              </Alert>
            )}
            {notice === "manual" && !isWaiting && (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>检查 {host}的登录端点</AlertTitle>
                <AlertDescription>
                  Infisical 无法确认这些信息，因此已将其填入高级 OAuth 选项中供您核对。请输入您的 OAuth 应用客户端 ID，然后重新授权。
                </AlertDescription>
              </Alert>
            )}
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {status ? (
                  <>
                    {status.head}
                    {status.details && <div className="pl-5">{status.details}</div>}
                  </>
                ) : (
                  <Status title={OAUTH_STATUS_LABELS[AgentVaultOauthStatus.NotConnected]}>
                    {isWaiting
                      ? "请在已打开的窗口中继续。"
                      : "在获得授权之前，使用它的服务无法连接。"}
                  </Status>
                )}
                {connection?.lastError &&
                  oauth?.status === AgentVaultOauthStatus.NeedsAdditionalScopes &&
                  authorizedScopes === null && (
                    <span className="flex items-center gap-1.5 pl-5 text-xs text-muted">
                      <InfoIcon className="size-3 shrink-0" />
                      {connection.lastError}
                    </span>
                  )}
              </div>
              {authorizeAction}
            </div>
          </div>
        </FieldContent>
      </Field>
    </>
  );
};

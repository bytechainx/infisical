import { type ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, InlineGrow, Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { CopyButton } from "@infisical/cipher/ui/sensitive-editor";
import { SmallText } from "@infisical/cipher/ui/text";

import {
  hasCommaSeparatedScope,
  OAUTH_AUTH_METHOD_LABELS,
  type TOAuthVariableFormValues
} from "@app/components/agent-vault/oauthVariableForm";
import { AgentVaultOauthClientAuthMethod } from "@app/hooks/api/agentVault/enums";

export const OAUTH_SETTINGS_ADVANCED = "advanced";
const AUTOMATIC = "automatic";
const OWN_APP = "own";

export type TOAuthSettingsErrors = Partial<Record<keyof TOAuthVariableFormValues, string>>;

export const OAUTH_SETTINGS_ADVANCED_FIELDS: (keyof TOAuthVariableFormValues)[] = [
  "authorizationEndpoint",
  "tokenEndpoint",
  "issuer",
  "tokenEndpointAuthMethod",
  "clientName",
  "redirectUri"
];

/** The client fields automatic setup leaves empty. */
export const AUTOMATIC_SETUP_CLEARED: Partial<TOAuthVariableFormValues> = {
  clientId: "",
  clientSecret: "",
  tokenEndpointAuthMethod: ""
};

/** The provider, client and scopes an OAuth sign-in uses, shared by OAuth variables and a service's own sign-in. */
export const OAuthSettingsFields = ({
  values,
  errors,
  onChange,
  isOwnApp,
  onOwnAppChange,
  advanced,
  onAdvancedChange,
  disabled,
  registerUri,
  hasStoredSecret,
  serverUrlPlaceholder,
  serverUrlDescription,
  showServerUrl = true,
  showRedirectUri = true
}: {
  values: TOAuthVariableFormValues;
  errors: TOAuthSettingsErrors;
  onChange: <K extends keyof TOAuthVariableFormValues>(
    field: K,
    value: TOAuthVariableFormValues[K]
  ) => void;
  isOwnApp: boolean;
  onOwnAppChange: (isOwnApp: boolean) => void;
  advanced: string;
  onAdvancedChange: (value: string) => void;
  disabled: boolean;
  registerUri: string;
  hasStoredSecret: boolean;
  serverUrlPlaceholder?: string;
  serverUrlDescription?: ReactNode;
  // An MCP service discovers from its own server URL.
  showServerUrl?: boolean;
  // A sign-in each member makes always finishes on Infisical's callback page.
  showRedirectUri?: boolean;
}) => {
  const hasManualEndpoint = Boolean(
    values.authorizationEndpoint.trim() || values.tokenEndpoint.trim()
  );
  const isAppRedirect = Boolean(values.redirectUri.trim());
  return (
    <>
      {showServerUrl && (
        <Field
          label="服务器 URL"
          name="serverUrl"
          description={serverUrlDescription}
          error={errors.serverUrl}
        >
          <Input
            value={values.serverUrl}
            placeholder={serverUrlPlaceholder}
            autoComplete="off"
            spellCheck={false}
            invalid={Boolean(errors.serverUrl)}
            disabled={disabled}
            onChange={(event) => onChange("serverUrl", event.target.value)}
          />
        </Field>
      )}
      <Field
        label="范围"
        name="scopes"
        optional
        description={
          hasCommaSeparatedScope(values.scopes)
            ? "请使用空格分隔作用域，不要使用逗号。"
            : "请使用空格分隔作用域。留空则使用服务器的默认作用域。"
        }
        error={errors.scopes}
      >
        <Input
          value={values.scopes}
          placeholder="read write"
          autoComplete="off"
          spellCheck={false}
          invalid={Boolean(errors.scopes)}
          disabled={disabled}
          onChange={(event) => onChange("scopes", event.target.value)}
        />
      </Field>
      <Field
        label="OAuth 应用"
        description={
          hasManualEndpoint
            ? "清空授权和令牌 URL 以使用自动设置。"
            : undefined
        }
      >
        <Select
          label="OAuth 应用"
          value={isOwnApp ? OWN_APP : AUTOMATIC}
          disabled={disabled}
          options={[
            { value: AUTOMATIC, label: "自动设置", disabled: hasManualEndpoint },
            { value: OWN_APP, label: "您自己的 OAuth 应用" }
          ]}
          onChange={(value) => onOwnAppChange(value === OWN_APP)}
        />
      </Field>
      {isOwnApp && (
        <>
          <Field label="重定向 URI" description="将此地址添加为 OAuth 应用中的重定向 URI。">
            <Inline gap={8}>
              <InlineGrow>
                <Input mono readOnly value={registerUri} aria-label="重定向 URI" />
              </InlineGrow>
              <CopyButton value={registerUri} label="复制重定向 URI" iconOnly />
            </Inline>
          </Field>
          <Inline gap={12} align="start" wrap>
            <InlineGrow>
              <Field label="客户端 ID" name="clientId" error={errors.clientId}>
                <Input
                  mono
                  maxLength={2048}
                  autoComplete="off"
                  spellCheck={false}
                  value={values.clientId}
                  invalid={Boolean(errors.clientId)}
                  disabled={disabled}
                  onChange={(event) => onChange("clientId", event.target.value)}
                />
              </Field>
            </InlineGrow>
            <InlineGrow>
              <Field label="客户端密钥" name="clientSecret" optional error={errors.clientSecret}>
                <Input
                  type="password"
                  maxLength={4096}
                  autoComplete="new-password"
                  placeholder={hasStoredSecret ? "留空以保留已保存的密钥" : undefined}
                  value={values.clientSecret}
                  invalid={Boolean(errors.clientSecret)}
                  disabledReason={
                    isAppRedirect
                      ? "Send the client secret when you start the sign-in through the API."
                      : undefined
                  }
                  disabled={disabled}
                  onChange={(event) => onChange("clientSecret", event.target.value)}
                />
              </Field>
            </InlineGrow>
          </Inline>
        </>
      )}
      <Accordion type="single" collapsible value={advanced} onValueChange={onAdvancedChange}>
        <AccordionItem value={OAUTH_SETTINGS_ADVANCED}>
          <AccordionTrigger>高级 OAuth 选项</AccordionTrigger>
          <AccordionContent>
            <Stack gap={16}>
              <SmallText muted>
                仅当 Infisical 无法自动发现服务器时，才需设置授权 URL 和令牌 URL。此时两者均为必填项，且需提供客户端 ID 及至少一个作用域。
              </SmallText>
              <Field
                label="授权 URL"
                name="authorizationEndpoint"
                error={errors.authorizationEndpoint}
              >
                <Input
                  value={values.authorizationEndpoint}
                  placeholder="https://auth.example.com/authorize"
                  autoComplete="off"
                  spellCheck={false}
                  invalid={Boolean(errors.authorizationEndpoint)}
                  disabled={disabled}
                  onChange={(event) => onChange("authorizationEndpoint", event.target.value)}
                />
              </Field>
              <Field label="令牌 URL" name="tokenEndpoint" error={errors.tokenEndpoint}>
                <Input
                  value={values.tokenEndpoint}
                  placeholder="https://auth.example.com/token"
                  autoComplete="off"
                  spellCheck={false}
                  invalid={Boolean(errors.tokenEndpoint)}
                  disabled={disabled}
                  onChange={(event) => onChange("tokenEndpoint", event.target.value)}
                />
              </Field>
              <Field
                label="颁发者"
                name="issuer"
                optional
                description="默认为授权 URL 的源地址。"
                error={errors.issuer}
              >
                <Input
                  value={values.issuer}
                  placeholder="https://auth.example.com"
                  autoComplete="off"
                  spellCheck={false}
                  invalid={Boolean(errors.issuer)}
                  disabled={disabled}
                  onChange={(event) => onChange("issuer", event.target.value)}
                />
              </Field>
              {isOwnApp ? (
                <Field
                  label="令牌认证方式"
                  name="tokenEndpointAuthMethod"
                  description="客户端如何向令牌 URL 进行身份验证。"
                  error={errors.tokenEndpointAuthMethod}
                >
                  <Select
                    label="令牌认证方式"
                    value={values.tokenEndpointAuthMethod || AUTOMATIC}
                    invalid={Boolean(errors.tokenEndpointAuthMethod)}
                    disabled={disabled}
                    options={[
                      { value: AUTOMATIC, label: "自动" },
                      ...Object.values(AgentVaultOauthClientAuthMethod).map((method) => ({
                        value: method,
                        label: OAUTH_AUTH_METHOD_LABELS[method]
                      }))
                    ]}
                    onChange={(value) =>
                      onChange(
                        "tokenEndpointAuthMethod",
                        value === AUTOMATIC ? "" : (value as AgentVaultOauthClientAuthMethod)
                      )
                    }
                  />
                </Field>
              ) : (
                <Field
                  label="客户端名称"
                  name="clientName"
                  optional
                  description="服务器请求批准登录时显示的名称。默认为项目名称。"
                  error={errors.clientName}
                >
                  <Input
                    value={values.clientName}
                    maxLength={128}
                    autoComplete="off"
                    invalid={Boolean(errors.clientName)}
                    disabled={disabled}
                    onChange={(event) => onChange("clientName", event.target.value)}
                  />
                </Field>
              )}
              {showRedirectUri && (
                <Field
                  label="自定义重定向 URI"
                  name="redirectUri"
                  optional
                  description="仅适用于由您自己的应用完成登录的场景。之后无法从此处发起。"
                  error={errors.redirectUri}
                >
                  <Input
                    value={values.redirectUri}
                    placeholder="https://app.example.com/oauth/callback"
                    autoComplete="off"
                    spellCheck={false}
                    invalid={Boolean(errors.redirectUri)}
                    disabled={disabled}
                    onChange={(event) => onChange("redirectUri", event.target.value)}
                  />
                </Field>
              )}
            </Stack>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  );
};

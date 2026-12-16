import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle
} from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { RadioGroup, RadioGroupItem } from "@infisical/cipher/ui/radio-group";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { Link } from "@tanstack/react-router";
import { z } from "zod";

import { OauthGrantType, type TOauthClient } from "@app/hooks/api/oauthClients/types";

import { useOrgId } from "../../access/permissions";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";

import styles from "./oauth-applications.module.css";

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);

const isValidRedirectUri = (uri: string) => {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === "https:") return true;
    if (parsed.protocol === "http:") {
      return LOOPBACK_HOSTNAMES.has(parsed.hostname.replace(/^\[|\]$/g, ""));
    }
    return false;
  } catch {
    return false;
  }
};

const splitRedirectUris = (value: string) =>
  value
    .split("\n")
    .map((uri) => uri.trim())
    .filter(Boolean);

const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 86400;
const MIN_ACCESS_TOKEN_TTL_SECONDS = 60;
const MAX_ACCESS_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60;

const TTL_UNITS = [
  { value: "s", label: "秒", seconds: 1 },
  { value: "m", label: "分钟", seconds: 60 },
  { value: "h", label: "小时", seconds: 60 * 60 },
  { value: "d", label: "天", seconds: 24 * 60 * 60 },
  { value: "w", label: "周", seconds: 7 * 24 * 60 * 60 }
] as const;

type TTtlUnit = (typeof TTL_UNITS)[number]["value"];

const TTL_UNIT_VALUES = TTL_UNITS.map(({ value }) => value) as [TTtlUnit, ...TTtlUnit[]];

const ttlToSeconds = (value: number, unit: TTtlUnit) =>
  value * (TTL_UNITS.find((entry) => entry.value === unit)?.seconds ?? 1);

const secondsToTtl = (totalSeconds: number): { value: number; unit: TTtlUnit } => {
  const unit =
    [...TTL_UNITS].reverse().find((entry) => totalSeconds % entry.seconds === 0) ?? TTL_UNITS[0];
  return { value: totalSeconds / unit.seconds, unit: unit.value };
};

// The API lets a client hold several grants, but the UI sticks to one flow per application: the two
// share no config and delegate differently, so an application needing both goes through the API.
enum OauthClientFlow {
  AuthorizationCode = "authorization-code",
  TokenExchange = "token-exchange"
}

const oauthClientFormSchema = z
  .object({
    name: z.string().trim().min(1, "名称为必填项").max(64),
    description: z.string().trim().max(256).optional(),
    flow: z.nativeEnum(OauthClientFlow),
    redirectUris: z.string().trim(),
    requirePkce: z.boolean(),
    accessTokenTtlValue: z
      .number({ invalid_type_error: "生命周期值为必填项" })
      .int()
      .min(1, "值不能小于 1"),
    accessTokenTtlUnit: z.enum(TTL_UNIT_VALUES, {
      invalid_type_error: "Please select a valid time unit"
    }),
    tokenExchangeAudience: z.string().trim().max(255),
    tokenExchangeIdpSatisfiesMfa: z.boolean()
  })
  .superRefine((data, ctx) => {
    if (data.flow === OauthClientFlow.AuthorizationCode) {
      const uris = splitRedirectUris(data.redirectUris);

      if (!uris.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["redirectUris"],
          message: "At least one redirect URI is required"
        });
      }

      const invalidUri = uris.find((uri) => !isValidRedirectUri(uri));
      if (invalidUri) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["redirectUris"],
          message: `Invalid redirect URI: ${invalidUri}`
        });
      }
    }

    const ttlSeconds = ttlToSeconds(data.accessTokenTtlValue, data.accessTokenTtlUnit);
    if (ttlSeconds < MIN_ACCESS_TOKEN_TTL_SECONDS || ttlSeconds > MAX_ACCESS_TOKEN_TTL_SECONDS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accessTokenTtlValue"],
        message: "Access token lifetime must be between 1 minute and 90 days"
      });
    }

    if (data.flow === OauthClientFlow.TokenExchange && !data.tokenExchangeAudience) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tokenExchangeAudience"],
        message: "An audience is required"
      });
    }
  });

type TOauthClientForm = z.infer<typeof oauthClientFormSchema>;

const FLOW_OPTIONS = [
  {
    value: OauthClientFlow.AuthorizationCode,
    title: "授权码",
    rfc: "RFC 6749",
    description:
      "用户在浏览器中登录并批准该应用。令牌的权限仅限于其同意的范围。"
  },
  {
    value: OauthClientFlow.TokenExchange,
    title: "令牌交换",
    rfc: "RFC 8693",
    description:
      "该应用提交来自您身份提供商的用户令牌，并获取该用户的 Infisical 令牌。无需浏览器或授权确认页面，且该令牌拥有该用户的全部权限。"
  }
] as const;

const toFormValues = (client?: TOauthClient): TOauthClientForm => {
  const ttl = secondsToTtl(client?.accessTokenTTL ?? DEFAULT_ACCESS_TOKEN_TTL_SECONDS);
  return {
    name: client?.name ?? "",
    description: client?.description ?? "",
    flow: client?.grantTypes?.includes(OauthGrantType.TokenExchange)
      ? OauthClientFlow.TokenExchange
      : OauthClientFlow.AuthorizationCode,
    redirectUris: client?.redirectUris?.join("\n") ?? "",
    requirePkce: client?.requirePkce ?? false,
    accessTokenTtlValue: ttl.value,
    accessTokenTtlUnit: ttl.unit,
    tokenExchangeAudience: client?.tokenExchangeAudience ?? "",
    tokenExchangeIdpSatisfiesMfa: client?.tokenExchangeIdpSatisfiesMfa ?? false
  };
};

export const OauthClientSheet = ({
  open,
  client,
  onOpenChange,
  onCreated
}: {
  open: boolean;
  client?: TOauthClient;
  onOpenChange: (open: boolean) => void;
  onCreated: (client: TOauthClient, clientSecret: string) => void;
}) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data: oidcConfig, isPending: isOidcConfigPending } = sso.useOidcConfig(orgId);
  const hasActiveOidcSso = Boolean(oidcConfig?.isActive);
  const createOauthClient = sso.useCreateOauthClient();
  const updateOauthClient = sso.useUpdateOauthClient();
  const isEditing = Boolean(client);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<TOauthClientForm>({
    resolver: zodResolver(oauthClientFormSchema),
    defaultValues: toFormValues()
  });

  const flow = useWatch({ control, name: "flow" });
  const isMissingOidcSso =
    flow === OauthClientFlow.TokenExchange && !isOidcConfigPending && !hasActiveOidcSso;

  useEffect(() => {
    if (open) reset(toFormValues(client));
  }, [open]);

  const onFormSubmit = async (form: TOauthClientForm) => {
    const isTokenExchange = form.flow === OauthClientFlow.TokenExchange;

    const payload = {
      name: form.name,
      grantTypes: isTokenExchange
        ? [OauthGrantType.TokenExchange]
        : [OauthGrantType.AuthorizationCode, OauthGrantType.RefreshToken],
      redirectUris: isTokenExchange ? [] : splitRedirectUris(form.redirectUris),
      requirePkce: isTokenExchange ? false : form.requirePkce,
      accessTokenTTL: ttlToSeconds(form.accessTokenTtlValue, form.accessTokenTtlUnit),
      tokenExchangeIdpSatisfiesMfa: isTokenExchange ? form.tokenExchangeIdpSatisfiesMfa : false
    };

    try {
      if (client) {
        await updateOauthClient.mutateAsync({
          ...payload,
          clientDbId: client.id,
          description: form.description || null,
          tokenExchangeAudience: isTokenExchange ? form.tokenExchangeAudience : null
        });
        saved("Successfully updated OAuth application");
      } else {
        const created = await createOauthClient.mutateAsync({
          ...payload,
          description: form.description || undefined,
          tokenExchangeAudience: isTokenExchange ? form.tokenExchangeAudience : undefined
        });
        saved("Successfully created OAuth application");
        onCreated(created.client, created.clientSecret);
      }
      onOpenChange(false);
      reset();
    } catch (error) {
      failed(
        client ? "Failed to update OAuth application" : "Failed to create OAuth application",
        error
      );
    }
  };

  const ssoLink = (
    <Button variant="link" underline="hover" asChild>
      <Link to={v4Path("/organizations/$orgId/sso")} params={{ orgId }}>
        SSO 与预配
      </Link>
    </Button>
  );

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <SheetContent size="md" pending={isSubmitting}>
        <form noValidate onSubmit={handleSubmit(onFormSubmit)}>
          <SheetHeader>
            <SheetTitle>
              {isEditing ? "编辑 OAuth 应用" : "添加 OAuth 应用"}
            </SheetTitle>
          </SheetHeader>
          <SheetBody>
            <Stack gap={24}>
              <Controller
                control={control}
                name="name"
                render={({ field, fieldState: { error } }) => (
                  <Field label="名称" error={error?.message} wide>
                    <Input
                      {...field}
                      placeholder="例如 Coder"
                      autoComplete="off"
                      invalid={Boolean(error)}
                    />
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="description"
                render={({ field, fieldState: { error } }) => (
                  <Field label="描述" optional error={error?.message} wide>
                    <Input
                      {...field}
                      placeholder="此应用的用途"
                      invalid={Boolean(error)}
                    />
                  </Field>
                )}
              />
              <Stack gap={8}>
                <Grid columns={2} gap={16}>
                  <Controller
                    control={control}
                    name="accessTokenTtlValue"
                    render={({ field, fieldState: { error } }) => (
                      <Field label="访问令牌有效期" error={error?.message} wide>
                        <Input
                          {...field}
                          type="number"
                          min={1}
                          step={1}
                          value={Number.isNaN(field.value) ? "" : field.value}
                          onChange={(event) => field.onChange(parseInt(event.target.value, 10))}
                          invalid={Boolean(error)}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="accessTokenTtlUnit"
                    render={({ field, fieldState: { error } }) => (
                      <Field label="时间单位" error={error?.message} wide>
                        <Select
                          placeholder="选择时间单位"
                          options={TTL_UNITS.map(({ value, label }) => ({ value, label }))}
                          value={field.value}
                          onChange={(value) => field.onChange(value as TTtlUnit)}
                          invalid={Boolean(error)}
                        />
                      </Field>
                    )}
                  />
                </Grid>
                <FieldDescription>
                  颁发给此应用的令牌保持有效的时长。您所在组织的会话时长仍然适用，取两者中较短的时间。
                </FieldDescription>
              </Stack>
              <Controller
                control={control}
                name="flow"
                render={({ field: { value, onChange } }) => (
                  <Field label="流程" group wide>
                    <RadioGroup value={value} onValueChange={onChange} aria-label="流程">
                      {FLOW_OPTIONS.map((option) => (
                        <FieldLabel
                          key={option.value}
                          htmlFor={`oauth-client-flow-${option.value}`}
                        >
                          <Field orientation="horizontal">
                            <FieldContent>
                              <FieldTitle>
                                {option.title}
                                <span className={styles.rfc}>{option.rfc}</span>
                              </FieldTitle>
                              <FieldDescription>{option.description}</FieldDescription>
                            </FieldContent>
                            <RadioGroupItem
                              id={`oauth-client-flow-${option.value}`}
                              value={option.value}
                            />
                          </Field>
                        </FieldLabel>
                      ))}
                    </RadioGroup>
                  </Field>
                )}
              />
              {flow === OauthClientFlow.TokenExchange && !isOidcConfigPending && (
                <Alert tone={hasActiveOidcSso ? "info" : "warn"}>
                  <Icon name={hasActiveOidcSso ? "info" : "alert"} />
                  <AlertDescription>
                    {hasActiveOidcSso ? (
                      <>
                        用户令牌将根据以下位置配置的 OIDC SSO 颁发者进行验证{" "}
                        {ssoLink}。禁用 OIDC SSO 将导致令牌交换停止工作。
                      </>
                    ) : (
                      <>
                        令牌交换会依据您组织的 OIDC SSO 颁发者验证用户令牌。请前往以下位置进行设置： {ssoLink} 首先。
                      </>
                    )}
                  </AlertDescription>
                </Alert>
              )}
              {flow === OauthClientFlow.AuthorizationCode && (
                <>
                  <Controller
                    control={control}
                    name="redirectUris"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        label="重定向 URI"
                        description="每行一个 URI。授权流程仅会重定向至这些精确匹配的 URI。"
                        error={error?.message}
                        wide
                      >
                        <Textarea
                          {...field}
                          mono
                          rows={3}
                          placeholder="https://coder.example.com/external-auth/infisical/callback"
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="requirePkce"
                    render={({ field: { value, onChange } }) => (
                      <Checkbox
                        label="要求 PKCE (S256)"
                        description="拒绝不包含 PKCE 代码质询的授权请求。"
                        checked={value}
                        onCheckedChange={(checked) => onChange(checked === true)}
                      />
                    )}
                  />
                </>
              )}
              {flow === OauthClientFlow.TokenExchange && !isMissingOidcSso && (
                <>
                  <Controller
                    control={control}
                    name="tokenExchangeAudience"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        label="受众"
                        description="您的身份提供商在为此应用签发的令牌中设置的受众 (Audience)。"
                        error={error?.message}
                        wide
                      >
                        <Input
                          {...field}
                          mono
                          placeholder="例如 api://internal-mcp"
                          invalid={Boolean(error)}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="tokenExchangeIdpSatisfiesMfa"
                    render={({ field: { value, onChange } }) => (
                      <Checkbox
                        label="身份提供商强制启用 MFA"
                        description="令牌交换没有可运行的 Infisical MFA 验证质询。开启此项以声明您的身份提供商已强制执行 MFA。"
                        checked={value}
                        onCheckedChange={(checked) => onChange(checked === true)}
                      />
                    )}
                  />
                </>
              )}
            </Stack>
          </SheetBody>
          <SheetFooter>
            <Button
              type="submit"
              loading={isSubmitting}
              disabledReason={
                isMissingOidcSso ? "Token exchange needs OIDC SSO set up first" : undefined
              }
            >
              {isEditing ? "保存更改" : "创建应用"}
            </Button>
            <SheetClose asChild>
              <Button variant="outline">取消</Button>
            </SheetClose>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};

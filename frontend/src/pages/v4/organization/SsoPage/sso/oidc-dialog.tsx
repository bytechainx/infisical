import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Code } from "@infisical/cipher/ui/code";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field, FieldDescription, FieldError, FieldLabel } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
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
import { Tabs } from "@infisical/cipher/ui/tabs";
import { z } from "zod";

import { OrgPermissionSsoActions, OrgPermissionSubjects } from "@app/context";
import { OIDCJWTSignatureAlgorithm } from "@app/hooks/api/oidcConfig/types";
import type { OIDCConfigData } from "@app/hooks/api/oidcConfig/types";
import { SsoMfaTrust } from "@app/hooks/api/organization/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import { FormSection, rejectDuplicateTag } from "./form-section";

enum ConfigurationType {
  CUSTOM = "custom",
  DISCOVERY_URL = "discoveryURL"
}

const SCOPE_PATTERN = /^[\x21\x23-\x5B\x5D-\x7E]+$/;
const SCOPE_ERROR = "A scope can't contain spaces, double quotes or backslashes";

const validateScopeTag = (tag: string, existing: string[]) => {
  if (!SCOPE_PATTERN.test(tag)) return SCOPE_ERROR;
  return existing.includes(tag) ? `${tag} is already listed` : null;
};

const normalizeScopes = (scopes: string[] | null | undefined) =>
  [...new Set((scopes ?? []).map((scope) => scope.trim()).filter(Boolean))].sort().join(" ");

const schema = z
  .object({
    configurationType: z.string(),
    issuer: z.string().optional(),
    discoveryURL: z.string().optional(),
    authorizationEndpoint: z.string().optional(),
    jwksUri: z.string().optional(),
    tokenEndpoint: z.string().optional(),
    userinfoEndpoint: z.string().optional(),
    clientId: z.string().min(1, "客户端 ID 为必填项"),
    clientSecret: z.string().optional(),
    allowedEmailDomains: z.string().optional(),
    jwtSignatureAlgorithm: z.nativeEnum(OIDCJWTSignatureAlgorithm).optional(),
    mfaClaimName: z
      .string()
      .trim()
      .min(1, "声明名称为必填项")
      .max(128, "声明名称过长")
      .default("amr"),
    mfaAmrValues: z
      .array(z.string().trim().min(1).max(64, "值过长"))
      .max(20, "最多 20 个值")
      .optional(),
    groupsClaimName: z.string().trim().max(128, "声明名称过长").default("groups"),
    additionalScopes: z
      .array(
        z.string().trim().min(1).max(128, "作用域过长").regex(SCOPE_PATTERN, SCOPE_ERROR)
      )
      .max(20, "最多 20 个作用域")
      .optional()
  })
  .superRefine((data, ctx) => {
    if (data.configurationType === ConfigurationType.CUSTOM) {
      if (!data.issuer) {
        ctx.addIssue({
          path: ["issuer"],
          message: "Issuer is required",
          code: z.ZodIssueCode.custom
        });
      }
      if (!data.authorizationEndpoint) {
        ctx.addIssue({
          path: ["authorizationEndpoint"],
          message: "Authorization endpoint is required",
          code: z.ZodIssueCode.custom
        });
      }
      if (!data.jwksUri) {
        ctx.addIssue({
          path: ["jwksUri"],
          message: "JWKS URI is required",
          code: z.ZodIssueCode.custom
        });
      }
      if (!data.tokenEndpoint) {
        ctx.addIssue({
          path: ["tokenEndpoint"],
          message: "Token endpoint is required",
          code: z.ZodIssueCode.custom
        });
      }
      if (!data.userinfoEndpoint) {
        ctx.addIssue({
          path: ["userinfoEndpoint"],
          message: "Userinfo endpoint is required",
          code: z.ZodIssueCode.custom
        });
      }
    } else if (!data.discoveryURL) {
      ctx.addIssue({
        path: ["discoveryURL"],
        message: "Discovery URL is required",
        code: z.ZodIssueCode.custom
      });
    }
  });

type OIDCFormData = z.infer<typeof schema>;

const ALGORITHM_OPTIONS = [
  { value: OIDCJWTSignatureAlgorithm.RS256, label: "RS256" },
  { value: OIDCJWTSignatureAlgorithm.RS512, label: "RS512" },
  { value: OIDCJWTSignatureAlgorithm.HS256, label: "HS256" },
  { value: OIDCJWTSignatureAlgorithm.EDDSA, label: "EdDSA" }
];

const defaults: OIDCFormData = {
  configurationType: ConfigurationType.DISCOVERY_URL,
  clientId: "",
  jwtSignatureAlgorithm: OIDCJWTSignatureAlgorithm.RS256,
  mfaClaimName: "amr",
  mfaAmrValues: [],
  groupsClaimName: "groups",
  additionalScopes: []
};

// The stored secret never returns to the form; a blank field on update keeps it.
const toFormValues = (data: OIDCConfigData | null | undefined): OIDCFormData =>
  data
    ? {
        issuer: data.issuer,
        authorizationEndpoint: data.authorizationEndpoint,
        jwksUri: data.jwksUri,
        tokenEndpoint: data.tokenEndpoint,
        userinfoEndpoint: data.userinfoEndpoint,
        discoveryURL: data.discoveryURL,
        clientId: data.clientId,
        clientSecret: "",
        allowedEmailDomains: data.allowedEmailDomains ?? "",
        configurationType: data.configurationType,
        jwtSignatureAlgorithm: data.jwtSignatureAlgorithm,
        mfaClaimName: data.mfaClaimName || "amr",
        mfaAmrValues: data.mfaAmrValues ?? [],
        groupsClaimName: data.groupsClaimName || "groups",
        additionalScopes: data.additionalScopes ?? []
      }
    : defaults;

export const OidcConfigDialog = ({
  open,
  onOpenChange,
  hideDelete
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hideDelete?: boolean;
}) => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { data: org } = useV4Adapter("org").useOrganization(orgId);
  const { data } = sso.useOidcConfig(orgId);
  const create = sso.useCreateOidcConfig();
  const update = sso.useUpdateOidcConfig();
  const remove = sso.useDeleteOidcConfig();
  const { permission } = useOrgPermission();
  const canDelete = permission.can(OrgPermissionSsoActions.Delete, OrgPermissionSubjects.Sso);
  const formId = useId();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [amrValueTagError, setAmrValueTagError] = useState<string | null>(null);
  const [scopeTagError, setScopeTagError] = useState<string | null>(null);

  const { control, handleSubmit, reset, setError, watch } = useForm<OIDCFormData>({
    resolver: zodResolver(schema),
    defaultValues: defaults
  });

  useEffect(() => {
    if (open) {
      reset(toFormValues(data));
      setAmrValueTagError(null);
      setScopeTagError(null);
    }
  }, [data, open]);

  const configurationTypeValue = watch("configurationType");
  const isExistingConfig = Boolean(data?.isActive);
  const hasStoredSecret = Boolean(data?.clientSecret);
  const isPending = create.isPending || update.isPending;
  const isMfaSignalInUse = org?.ssoMfaTrust === SsoMfaTrust.Signal;

  const handleOidcDelete = async () => {
    setDeleting(true);
    try {
      await remove.mutateAsync({ organizationId: orgId });
      reset(toFormValues(null));
      onOpenChange(false);
      saved("Successfully deleted OIDC configuration");
      setIsDeleteOpen(false);
    } catch (error) {
      failed("Failed to delete OIDC configuration", error);
    } finally {
      setDeleting(false);
    }
  };

  const onSubmit = async ({
    issuer,
    authorizationEndpoint,
    allowedEmailDomains,
    jwksUri,
    tokenEndpoint,
    userinfoEndpoint,
    configurationType,
    discoveryURL,
    clientId,
    clientSecret,
    jwtSignatureAlgorithm,
    mfaClaimName,
    mfaAmrValues,
    groupsClaimName,
    additionalScopes
  }: OIDCFormData) => {
    const mfaSignal = {
      mfaClaimName,
      mfaAmrValues: mfaAmrValues && mfaAmrValues.length > 0 ? mfaAmrValues : null
    };
    const groupsSignal = { groupsClaimName: groupsClaimName.trim() || "groups" };
    const payload = {
      issuer,
      configurationType,
      discoveryURL,
      authorizationEndpoint,
      allowedEmailDomains,
      jwksUri,
      tokenEndpoint,
      userinfoEndpoint,
      clientId,
      isActive: true,
      organizationId: orgId,
      jwtSignatureAlgorithm,
      additionalScopes: additionalScopes && additionalScopes.length > 0 ? additionalScopes : null,
      ...mfaSignal,
      ...groupsSignal
    };

    const isConnectionUnchanged =
      data?.isActive &&
      !clientSecret &&
      configurationType === data.configurationType &&
      (issuer ?? "") === (data.issuer ?? "") &&
      (discoveryURL ?? "") === (data.discoveryURL ?? "") &&
      (authorizationEndpoint ?? "") === (data.authorizationEndpoint ?? "") &&
      (jwksUri ?? "") === (data.jwksUri ?? "") &&
      (tokenEndpoint ?? "") === (data.tokenEndpoint ?? "") &&
      (userinfoEndpoint ?? "") === (data.userinfoEndpoint ?? "") &&
      (allowedEmailDomains ?? "") === (data.allowedEmailDomains ?? "") &&
      clientId === data.clientId &&
      jwtSignatureAlgorithm === data.jwtSignatureAlgorithm &&
      normalizeScopes(additionalScopes) === normalizeScopes(data.additionalScopes);

    // Switching providers keeps the row but blanks its secret, so an existing row is not proof one is stored.
    if (!hasStoredSecret && !clientSecret) {
      setError("clientSecret", { message: "Client secret is required" });
      return;
    }

    try {
      if (!data) {
        await create.mutateAsync({ ...payload, clientSecret: clientSecret as string });
      } else if (isConnectionUnchanged) {
        await update.mutateAsync({
          organizationId: orgId,
          ...mfaSignal,
          ...groupsSignal
        });
      } else {
        await update.mutateAsync({ ...payload, ...(clientSecret ? { clientSecret } : {}) });
      }
      onOpenChange(false);
      saved(`Successfully ${data?.isActive ? "updated" : "added"} OIDC SSO configuration`);
    } catch (error) {
      failed(`Failed to ${data?.isActive ? "update" : "add"} OIDC SSO configuration`, error);
    }
  };

  const urlField = (
    name: "issuer" | "authorizationEndpoint" | "tokenEndpoint" | "jwksUri" | "userinfoEndpoint",
    label: string,
    placeholder: string
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field wide label={label} error={error?.message}>
          <Input
            mono
            placeholder={placeholder}
            autoComplete="off"
            invalid={Boolean(error)}
            {...field}
            value={field.value ?? ""}
          />
        </Field>
      )}
    />
  );

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent size="lg" pending={isPending}>
          <form id={formId} noValidate onSubmit={handleSubmit(onSubmit)}>
            <SheetHeader>
              <SheetTitle
                badges={
                  <DocumentationLink
                    href="https://infisical.com/docs/integrations/user-authentication"
                    subject="OIDC"
                  />
                }
              >
                管理 OIDC 配置
              </SheetTitle>
            </SheetHeader>
            <SheetBody>
              <Stack gap={32}>
                <FormSection
                  title="身份提供商"
                  description="Infisical 如何定位您 IdP 的 OIDC 端点。"
                >
                  <Controller
                    control={control}
                    name="configurationType"
                    render={({ field: { onChange, value } }) => (
                      <Field wide label="配置类型" group>
                        <Tabs
                          variant="segmented"
                          label="配置类型"
                          value={value}
                          onChange={onChange}
                          tabs={[
                            { value: ConfigurationType.DISCOVERY_URL, label: "发现 URL" },
                            { value: ConfigurationType.CUSTOM, label: "自定义端点" }
                          ]}
                        />
                      </Field>
                    )}
                  />
                  {configurationTypeValue === ConfigurationType.DISCOVERY_URL && (
                    <Controller
                      control={control}
                      name="discoveryURL"
                      render={({ field, fieldState: { error } }) => (
                        <Field wide label="发现文档 URL" error={error?.message}>
                          <Input
                            mono
                            placeholder="https://idp.example.com/.well-known/openid-configuration"
                            autoComplete="off"
                            invalid={Boolean(error)}
                            {...field}
                            value={field.value ?? ""}
                          />
                        </Field>
                      )}
                    />
                  )}
                  {configurationTypeValue === ConfigurationType.CUSTOM && (
                    <>
                      {urlField("issuer", "Issuer", "https://idp.example.com")}
                      {urlField(
                        "authorizationEndpoint",
                        "Authorization endpoint",
                        "https://idp.example.com/authorize"
                      )}
                      {urlField("tokenEndpoint", "Token endpoint", "https://idp.example.com/token")}
                      {urlField("jwksUri", "JWKS URI", "https://idp.example.com/jwks")}
                      {urlField(
                        "userinfoEndpoint",
                        "Userinfo endpoint",
                        "https://idp.example.com/userinfo"
                      )}
                    </>
                  )}
                  <Controller
                    control={control}
                    name="jwtSignatureAlgorithm"
                    render={({ field: { onChange, value }, fieldState: { error } }) => (
                      <Field wide label="JWT 签名算法" error={error?.message}>
                        <Select
                          aria-label="JWT 签名算法"
                          placeholder="选择算法"
                          options={ALGORITHM_OPTIONS}
                          value={value}
                          invalid={Boolean(error)}
                          onChange={(next) => onChange(next as OIDCJWTSignatureAlgorithm)}
                        />
                      </Field>
                    )}
                  />
                </FormSection>

                <FormSection
                  title="客户端凭据"
                  description="来自您在 IdP 中为 Infisical 注册的 OIDC 客户端。"
                >
                  <Controller
                    control={control}
                    name="clientId"
                    render={({ field, fieldState: { error } }) => (
                      <Field wide label="客户端 ID" error={error?.message}>
                        <Input
                          mono
                          placeholder="infisical-web"
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                          value={field.value ?? ""}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="clientSecret"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="客户端密钥"
                        error={error?.message}
                        description={
                          hasStoredSecret ? "留空以保留当前密钥。" : undefined
                        }
                      >
                        <SecretInput
                          placeholder={
                            hasStoredSecret
                              ? "已存储。输入新值以替换。"
                              : "客户端密钥"
                          }
                          autoComplete="new-password"
                          invalid={Boolean(error)}
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={field.onChange}
                        />
                      </Field>
                    )}
                  />
                </FormSection>

                <FormSection
                  title="访问"
                  description="限制哪些用户可以通过此 IdP 登录。"
                >
                  <Controller
                    control={control}
                    name="allowedEmailDomains"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="允许的邮箱域名"
                        optional
                        error={error?.message}
                        description="留空则允许任意域名。支持通配符，例如 *.example.com。"
                      >
                        <Input
                          mono
                          placeholder="infisical.com, *.google.com"
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                          value={field.value ?? ""}
                        />
                      </Field>
                    )}
                  />
                </FormSection>

                <FormSection
                  title="MFA 信号"
                  description="当开启信任 IdP MFA 时读取，用于决定是否跳过 Infisical MFA 提示。"
                  badge={isMfaSignalInUse ? <Badge tone="ok">使用中</Badge> : undefined}
                >
                  <Controller
                    control={control}
                    name="mfaClaimName"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="MFA 声明名称"
                        error={error?.message}
                        description="列出用户已完成的身份验证方法的 ID 令牌声明。"
                      >
                        <Input
                          mono
                          placeholder="amr"
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="mfaAmrValues"
                    render={({ field: { value, onChange }, fieldState: { error } }) => {
                      const message = amrValueTagError ?? error?.message;
                      return (
                        <Field wide>
                          <FieldLabel htmlFor={`${formId}-amr`}>
                            额外 MFA 声明值（可选）
                          </FieldLabel>
                          <Combobox
                            id={`${formId}-amr`}
                            multiple
                            mono
                            label="附加 MFA 声明值"
                            placeholder="输入值并按 Enter 键"
                            emptyText="输入值并按 Enter 键"
                            options={(value ?? []).map((claim) => ({ value: claim, label: claim }))}
                            value={value ?? []}
                            invalid={Boolean(message)}
                            onChange={(next) => {
                              onChange(next);
                              setAmrValueTagError(null);
                            }}
                            onCreate={(query) => {
                              const tag = query.trim();
                              if (!tag) return;
                              const rejection = rejectDuplicateTag(tag, value ?? []);
                              if (rejection) {
                                setAmrValueTagError(rejection);
                                return;
                              }
                              onChange([...(value ?? []), tag]);
                              setAmrValueTagError(null);
                            }}
                          />
                          {message ? (
                            <FieldError>{message}</FieldError>
                          ) : (
                            <FieldDescription>
                              除标准验证外另计为 MFA <Code>mfa</Code> 值。
                            </FieldDescription>
                          )}
                        </Field>
                      );
                    }}
                  />
                </FormSection>

                <FormSection
                  title="高级"
                  description="Infisical 如何从您的 IdP 读取用户组成员身份。"
                >
                  <Controller
                    control={control}
                    name="groupsClaimName"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="用户组声明"
                        error={error?.message}
                        description="列出用户所属用户组的声明。Infisical 会从 ID 令牌中读取该声明；若 ID 令牌中未包含，则从 userinfo 端点读取。"
                      >
                        <Input
                          mono
                          placeholder="组"
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="additionalScopes"
                    render={({ field: { value, onChange }, fieldState: { error } }) => {
                      const message = scopeTagError ?? error?.message;
                      return (
                        <Field wide>
                          <FieldLabel htmlFor={`${formId}-scopes`}>
                            额外作用域（可选）
                          </FieldLabel>
                          <Combobox
                            id={`${formId}-scopes`}
                            multiple
                            mono
                            label="附加权限范围"
                            placeholder="输入作用域并按 Enter 键"
                            emptyText="输入作用域并按 Enter 键"
                            options={(value ?? []).map((scope) => ({ value: scope, label: scope }))}
                            value={value ?? []}
                            invalid={Boolean(message)}
                            onChange={(next) => {
                              onChange(next);
                              setScopeTagError(null);
                            }}
                            onCreate={(query) => {
                              const tag = query.trim();
                              if (!tag) return;
                              const rejection = validateScopeTag(tag, value ?? []);
                              if (rejection) {
                                setScopeTagError(rejection);
                                return;
                              }
                              onChange([...(value ?? []), tag]);
                              setScopeTagError(null);
                            }}
                          />
                          {message ? (
                            <FieldError>{message}</FieldError>
                          ) : (
                            <FieldDescription>
                              除 openid、profile 和 email 外要请求的作用域，例如您的身份提供商用于发布 groups 声明的作用域。
                            </FieldDescription>
                          )}
                        </Field>
                      );
                    }}
                  />
                </FormSection>
              </Stack>
            </SheetBody>
            <SheetFooter>
              <Inline justify="between">
                <Inline gap={8}>
                  <Button type="submit" loading={isPending}>
                    {isExistingConfig ? "更新配置" : "配置 OIDC"}
                  </Button>
                  <SheetClose asChild>
                    <Button type="button" variant="outline">
                      取消
                    </Button>
                  </SheetClose>
                </Inline>
                {!hideDelete && (
                  <Button
                    type="button"
                    variant="destructive"
                    disabledReason={canDelete ? undefined : "You need permission to delete SSO."}
                    onClick={() => setIsDeleteOpen(true)}
                  >
                    删除
                  </Button>
                )}
              </Inline>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent tone="danger" pending={deleting}>
          <AlertDialogHeader>
            <AlertDialogTitle>删除 OIDC 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将移除 OIDC 配置，并关闭组织的强制 SSO 和 SCIM。在重新配置之前，成员无法通过 OIDC 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button variant="destructive" loading={deleting} onClick={handleOidcDelete}>
              删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

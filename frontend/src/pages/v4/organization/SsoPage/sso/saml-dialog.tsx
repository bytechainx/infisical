import { useEffect, useState } from "react";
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
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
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
import { z } from "zod";

import { SsoMfaTrust } from "@app/hooks/api/organization/types";

import { useOrgId } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { useV4Adapter } from "../../../data/adapters";
import { FormSection, rejectDuplicateTag } from "./form-section";
import { AuthProvider, ssoAuthProviders } from "./saml-providers";

const docsBaseUrl = "https://infisical.com/docs/documentation/platform/sso";

// Labels as each provider's console names them. A hint gives the generic SAML term when the label hides it.
type TProviderLabels = {
  acsUrl: string;
  acsHint?: string;
  entityId: string;
  entityHint?: string;
  entryPoint: string;
  entryPointHint?: string;
  entryPointPlaceholder: string;
  issuer: string;
  issuerHint?: string;
  issuerPlaceholder: string;
};

const providerLabels = (authProvider: string): TProviderLabels => {
  switch (authProvider) {
    case AuthProvider.OKTA_SAML:
      return {
        acsUrl: "Single Sign-On URL",
        acsHint: "ACS URL",
        entityId: "Audience URI (SP Entity ID)",
        entryPoint: "Identity Provider Single Sign-On URL",
        entryPointPlaceholder: "https://your-domain.okta.com/app/app-name/xxx/sso/saml",
        issuer: "Identity Provider Issuer",
        issuerHint: "IdP Entity ID",
        issuerPlaceholder: "http://www.okta.com/xxx"
      };
    case AuthProvider.AZURE_SAML:
      return {
        acsUrl: "Reply URL",
        acsHint: "ACS URL",
        entityId: "Identifier (Entity ID)",
        entityHint: "SP Entity ID",
        entryPoint: "Login URL",
        entryPointHint: "IdP SSO URL",
        entryPointPlaceholder: "https://login.microsoftonline.com/xxx/saml2",
        issuer: "Azure / Entra Application ID",
        issuerPlaceholder: "abc-def-ghi-jkl-mno"
      };
    case AuthProvider.JUMPCLOUD_SAML:
      return {
        acsUrl: "ACS URL",
        entityId: "SP Entity ID",
        entryPoint: "IdP URL",
        entryPointPlaceholder: "https://sso.jumpcloud.com/saml2/xxx",
        issuer: "IdP Entity ID",
        issuerPlaceholder: "JumpCloud"
      };
    case AuthProvider.KEYCLOAK_SAML:
      return {
        acsUrl: "Valid Redirect URI",
        acsHint: "ACS URL",
        entityId: "Client ID",
        entityHint: "SP Entity ID",
        entryPoint: "IdP URL",
        entryPointHint: "IdP SSO URL",
        entryPointPlaceholder: "https://keycloak.mysite.com/realms/myrealm/protocol/saml",
        issuer: "Client ID",
        issuerPlaceholder: window.origin
      };
    case AuthProvider.GOOGLE_SAML:
      return {
        acsUrl: "ACS URL",
        entityId: "Entity ID",
        entityHint: "SP Entity ID",
        entryPoint: "SSO URL",
        entryPointPlaceholder: "https://accounts.google.com/o/saml2/idp?idpid=xxx",
        issuer: "Entity ID",
        issuerPlaceholder: window.origin
      };
    case AuthProvider.AUTH0_SAML:
      return {
        acsUrl: "Application Callback URL",
        acsHint: "ACS URL",
        entityId: "Audience",
        entityHint: "SP Entity ID",
        entryPoint: "Identity Provider Login URL",
        entryPointPlaceholder: "https://xxx.auth0.com/samlp/xxx",
        issuer: "Issuer",
        issuerHint: "IdP Entity ID",
        issuerPlaceholder: "urn:xxx.auth0.com"
      };
    default:
      return {
        acsUrl: "ACS URL",
        entityId: "SP Entity ID",
        entryPoint: "IdP SSO URL",
        entryPointPlaceholder: "https://idp.example.com/sso/saml",
        issuer: "IdP Entity ID",
        issuerPlaceholder: "https://idp.example.com"
      };
  }
};

const providerMfaSignalAttribute = (authProvider: string) =>
  authProvider === AuthProvider.AZURE_SAML
    ? "http://schemas.microsoft.com/claims/authnmethodsreferences"
    : "amr";

const schema = z
  .object({
    authProvider: z.string().min(1, "SSO 类型为必填项"),
    entryPoint: z.string().trim().min(1, "URL 为必填项"),
    issuer: z.string().trim().min(1, "签发者为必填项"),
    cert: z.string().trim().min(1, "证书为必填项"),
    mfaSignalAttribute: z.string().trim().max(512, "属性名称过长").default(""),
    mfaAuthnContexts: z
      .array(z.string().trim().min(1).max(512, "上下文值过长"))
      .max(20, "最多 20 个上下文")
      .default([])
  })
  .required();

type AddSSOFormData = z.infer<typeof schema>;

const withHint = (label: string, hint?: string) => (hint ? `${label} (${hint})` : label);

export const SamlConfigDialog = ({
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
  const { data } = sso.useSamlConfig(orgId);
  const { data: organization } = useV4Adapter("org").useOrganization(orgId);
  const createConfig = sso.useCreateSamlConfig();
  const updateConfig = sso.useUpdateSamlConfig();
  const deleteConfig = sso.useDeleteSamlConfig();
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [authnContextTagError, setAuthnContextTagError] = useState<string | null>(null);

  const { control, handleSubmit, reset, watch, setValue, getValues } = useForm<AddSSOFormData>({
    defaultValues: {
      authProvider: AuthProvider.OKTA_SAML,
      cert: "",
      mfaSignalAttribute: "",
      mfaAuthnContexts: []
    },
    resolver: zodResolver(schema)
  });

  useEffect(() => {
    if (data) {
      reset({
        authProvider: data.authProvider ?? "",
        entryPoint: data.entryPoint ?? "",
        issuer: data.issuer ?? "",
        cert: data.cert ?? "",
        mfaSignalAttribute: data.mfaSignalAttribute ?? "",
        mfaAuthnContexts: data.mfaAuthnContexts ?? []
      });
    }
  }, [data, open]);

  const authProvider = watch("authProvider");
  useEffect(() => {
    if (authProvider === AuthProvider.GOOGLE_SAML && getValues("issuer") === "") {
      setValue("issuer", window.origin);
    }
  }, [authProvider]);

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    reset();
    setAuthnContextTagError(null);
  };

  const handleSamlDelete = async () => {
    setDeleting(true);
    try {
      await deleteConfig.mutateAsync({ organizationId: orgId });
      saved("SAML SSO configuration deleted");
      setIsDeleteOpen(false);
      handleOpenChange(false);
    } catch (error) {
      failed("Failed to delete SAML SSO configuration", error);
    } finally {
      setDeleting(false);
    }
  };

  const onSubmit = async ({
    authProvider: provider,
    entryPoint,
    issuer,
    cert,
    mfaSignalAttribute,
    mfaAuthnContexts
  }: AddSSOFormData) => {
    const mfaSignal = {
      mfaSignalAttribute: mfaSignalAttribute || null,
      mfaAuthnContexts: mfaAuthnContexts.length > 0 ? mfaAuthnContexts : null
    };
    const payload = {
      organizationId: orgId,
      authProvider: provider,
      isActive: false,
      entryPoint,
      issuer,
      cert,
      ...mfaSignal
    };

    const isConnectionUnchanged =
      data?.isActive &&
      provider === data.authProvider &&
      entryPoint === data.entryPoint &&
      issuer === data.issuer &&
      cert === (data.cert ?? "");

    setPending(true);
    try {
      if (!data) {
        await createConfig.mutateAsync(payload);
      } else if (isConnectionUnchanged) {
        await updateConfig.mutateAsync({ organizationId: orgId, ...mfaSignal });
      } else {
        await updateConfig.mutateAsync(payload);
      }
      onOpenChange(false);
      saved(`SAML SSO configuration ${!data ? "added" : "updated"}`);
    } catch (error) {
      failed(`Failed to ${!data ? "add" : "update"} SAML SSO configuration`, error);
    } finally {
      setPending(false);
    }
  };

  const labels = providerLabels(authProvider);
  const provider = ssoAuthProviders.find((item) => item.value === authProvider);
  const providerName = provider?.name ?? "your IdP";
  const docsUrl = provider
    ? `${docsBaseUrl}/${provider.docsUrl}`
    : "https://infisical.com/docs/integrations/user-authentication";
  const isMfaSignalInUse = organization?.ssoMfaTrust === SsoMfaTrust.Signal;

  return (
    <>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent size="lg" pending={pending}>
          <form id="saml-config" noValidate onSubmit={handleSubmit(onSubmit)}>
            <SheetHeader>
              <SheetTitle
                badges={
                  <DocumentationLink
                    href={docsUrl}
                    subject={provider ? `${provider.name} SAML` : "SAML"}
                  />
                }
              >
                管理 SAML 配置
              </SheetTitle>
            </SheetHeader>
            <SheetBody>
              <Stack gap={32}>
                <FormSection
                  title="身份提供商"
                  description="以下字段名称与您的提供商所使用的名称保持一致。"
                >
                  <Controller
                    control={control}
                    name="authProvider"
                    defaultValue="okta-saml"
                    render={({ field: { onChange, value }, fieldState: { error } }) => (
                      <Field label="提供商" error={error?.message}>
                        <Select
                          label="提供商"
                          placeholder="选择提供商"
                          options={ssoAuthProviders.map(({ name, value: providerValue }) => ({
                            value: providerValue,
                            label: name
                          }))}
                          value={value}
                          invalid={Boolean(error)}
                          onChange={onChange}
                        />
                      </Field>
                    )}
                  />
                </FormSection>

                {data && (
                  <FormSection
                    title={`将 Infisical 添加到 ${providerName}`}
                    description={`将这些值复制到您在 ${providerName} 中创建的 SAML 应用中。`}
                  >
                    <CodeBlock
                      label={withHint(labels.acsUrl, labels.acsHint)}
                      code={data.acsUrl}
                      copyLabel={`Copy ${labels.acsUrl}`}
                    />
                    <CodeBlock
                      label={withHint(labels.entityId, labels.entityHint)}
                      code={data.spEntityId}
                      copyLabel={`Copy ${labels.entityId}`}
                    />
                  </FormSection>
                )}

                <FormSection
                  title={`将 ${providerName} 连接到 Infisical`}
                  description={`粘贴 ${providerName} 为 SAML 应用显示的值。`}
                >
                  <Controller
                    control={control}
                    name="entryPoint"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label={withHint(labels.entryPoint, labels.entryPointHint)}
                        error={error?.message}
                      >
                        <Input
                          mono
                          placeholder={labels.entryPointPlaceholder}
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="issuer"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label={withHint(labels.issuer, labels.issuerHint)}
                        error={error?.message}
                      >
                        <Input
                          mono
                          placeholder={labels.issuerPlaceholder}
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="cert"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="X.509 证书"
                        description={`用于验证来自 ${providerName} 的 SAML 响应签名。`}
                        error={error?.message}
                      >
                        <Textarea
                          mono
                          rows={6}
                          placeholder="-----BEGIN CERTIFICATE----- ..."
                          {...field}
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
                    name="mfaSignalAttribute"
                    render={({ field, fieldState: { error } }) => (
                      <Field
                        wide
                        label="MFA 属性名称"
                        optional
                        description={`${providerName} SAML 断言中列出用户已完成身份验证方法的属性。留空以使用 ${providerName} 默认值。`}
                        error={error?.message}
                      >
                        <Input
                          mono
                          placeholder={providerMfaSignalAttribute(authProvider)}
                          autoComplete="off"
                          invalid={Boolean(error)}
                          {...field}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    control={control}
                    name="mfaAuthnContexts"
                    render={({ field: { value, onChange }, fieldState: { error } }) => (
                      <Field
                        wide
                        label="额外 MFA 身份验证上下文"
                        optional
                        description="除标准双因素类别外，被视为 MFA 的 AuthnContextClassRef 值。按 Enter 键添加。"
                        error={authnContextTagError ?? error?.message}
                      >
                        <Combobox
                          multiple
                          mono
                          label="额外 MFA 身份验证上下文"
                          placeholder="urn:oasis:names:tc:SAML:2.0:ac:classes:..."
                          emptyText="输入上下文并按 Enter"
                          options={value.map((context) => ({ value: context, label: context }))}
                          value={value}
                          invalid={Boolean(authnContextTagError || error)}
                          onChange={(next) => {
                            onChange(next);
                            setAuthnContextTagError(null);
                          }}
                          onCreate={(query) => {
                            const tag = query.trim();
                            if (!tag) return;
                            const rejection = rejectDuplicateTag(tag, value);
                            if (rejection) {
                              setAuthnContextTagError(rejection);
                              return;
                            }
                            onChange([...value, tag]);
                            setAuthnContextTagError(null);
                          }}
                        />
                      </Field>
                    )}
                  />
                </FormSection>
              </Stack>
            </SheetBody>
            <SheetFooter>
              <Inline justify="between">
                <Inline gap={8}>
                  <Button type="submit" loading={pending}>
                    {!data?.isActive ? "配置 SAML" : "更新配置"}
                  </Button>
                  <SheetClose asChild>
                    <Button type="button" variant="outline">
                      取消
                    </Button>
                  </SheetClose>
                </Inline>
                {!hideDelete && (
                  <Button type="button" variant="destructive" onClick={() => setIsDeleteOpen(true)}>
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
            <AlertDialogTitle>删除 SAML 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将清除 SAML 连接。在重新配置之前，成员将无法通过 SAML 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button variant="destructive" loading={deleting} onClick={handleSamlDelete}>
              删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

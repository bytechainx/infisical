import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  Badge,
  Button,
  Code,
  CodeBlock,
  DocumentationLinkBadge,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TagsInput,
  TextArea
} from "@app/components/v3";
import { OrgPermissionSsoActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useToggle } from "@app/hooks";
import {
  useCreateSSOConfig,
  useDeleteSSOConfig,
  useGetSSOConfig,
  useUpdateSSOConfig
} from "@app/hooks/api";
import { SsoMfaTrust } from "@app/hooks/api/organization/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { FormSection, rejectDuplicateTag } from "./SsoFormSection";

enum AuthProvider {
  OKTA_SAML = "okta-saml",
  AZURE_SAML = "azure-saml",
  JUMPCLOUD_SAML = "jumpcloud-saml",
  KEYCLOAK_SAML = "keycloak-saml",
  GOOGLE_SAML = "google-saml",
  AUTH0_SAML = "auth0-saml"
}

const docsBaseUrl = "https://infisical.com/docs/documentation/platform/sso";

const ssoAuthProviders = [
  { name: "Okta", value: AuthProvider.OKTA_SAML, docsUrl: "okta" },
  { name: "Azure / Entra", value: AuthProvider.AZURE_SAML, docsUrl: "azure" },
  { name: "JumpCloud", value: AuthProvider.JUMPCLOUD_SAML, docsUrl: "jumpcloud" },
  { name: "Keycloak", value: AuthProvider.KEYCLOAK_SAML, docsUrl: "keycloak-saml" },
  { name: "Google", value: AuthProvider.GOOGLE_SAML, docsUrl: "google-saml" },
  { name: "Auth0", value: AuthProvider.AUTH0_SAML, docsUrl: "auth0-saml" }
];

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
      .default([]),
    mfaAttributeValues: z
      .array(z.string().trim().min(1).max(512, "值过长"))
      .max(20, "最多 20 个值")
      .default([])
  })
  .required();

export type AddSSOFormData = z.infer<typeof schema>;

type Props = {
  popUp: UsePopUpState<["addSSO"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["addSSO"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addSSO"]>, state?: boolean) => void;
  hideDelete?: boolean;
};

const withHint = (label: string, hint?: string) => (hint ? `${label} (${hint})` : label);

export const SSOModal = ({ popUp, handlePopUpClose, handlePopUpToggle, hideDelete }: Props) => {
  const { currentOrg } = useOrganization();

  const { mutateAsync: createMutateAsync, isPending: createIsLoading } = useCreateSSOConfig();
  const { mutateAsync: updateMutateAsync, isPending: updateIsLoading } = useUpdateSSOConfig();
  const { mutateAsync: deleteMutateAsync, isPending: deleteIsLoading } = useDeleteSSOConfig();
  const [isDeletePopupOpen, setIsDeletePopupOpen] = useToggle();
  const [authnContextTagError, setAuthnContextTagError] = useState<string | null>(null);
  const [attributeValueTagError, setAttributeValueTagError] = useState<string | null>(null);
  const { data } = useGetSSOConfig(currentOrg?.id ?? "");

  const { control, handleSubmit, reset, watch, setValue, getValues } = useForm<AddSSOFormData>({
    defaultValues: {
      authProvider: AuthProvider.OKTA_SAML,
      cert: "",
      mfaSignalAttribute: "",
      mfaAuthnContexts: [],
      mfaAttributeValues: []
    },
    resolver: zodResolver(schema)
  });

  useEffect(() => {
    if (data) {
      reset({
        authProvider: data?.authProvider ?? "",
        entryPoint: data?.entryPoint ?? "",
        issuer: data?.issuer ?? "",
        cert: data?.cert ?? "",
        mfaSignalAttribute: data?.mfaSignalAttribute ?? "",
        mfaAuthnContexts: data?.mfaAuthnContexts ?? [],
        mfaAttributeValues: data?.mfaAttributeValues ?? []
      });
    }
  }, [data]);

  const handleSamlDelete = async () => {
    if (!currentOrg) {
      return;
    }
    await deleteMutateAsync({ organizationId: currentOrg.id });
    setIsDeletePopupOpen.off();
    reset();
    handlePopUpClose("addSSO");

    createNotification({
      text: "SAML SSO 配置删除成功。",
      type: "success"
    });
  };

  const clearTagErrors = () => {
    setAuthnContextTagError(null);
    setAttributeValueTagError(null);
  };

  const discardEdits = () => {
    reset();
    clearTagErrors();
  };

  const onSSOModalSubmit = async ({
    authProvider,
    entryPoint,
    issuer,
    cert,
    mfaSignalAttribute,
    mfaAuthnContexts,
    mfaAttributeValues
  }: AddSSOFormData) => {
    if (!currentOrg) return;

    const mfaSignal = {
      mfaSignalAttribute: mfaSignalAttribute || null,
      mfaAuthnContexts: mfaAuthnContexts.length > 0 ? mfaAuthnContexts : null,
      mfaAttributeValues: mfaAttributeValues.length > 0 ? mfaAttributeValues : null
    };
    const payload = {
      organizationId: currentOrg.id,
      authProvider,
      isActive: false,
      entryPoint,
      issuer,
      cert,
      ...mfaSignal
    };

    const isConnectionUnchanged =
      data?.isActive &&
      authProvider === data.authProvider &&
      entryPoint === data.entryPoint &&
      issuer === data.issuer &&
      cert === (data.cert ?? "");

    if (!data) {
      await createMutateAsync(payload);
    } else if (isConnectionUnchanged) {
      await updateMutateAsync({ organizationId: currentOrg.id, ...mfaSignal });
    } else {
      await updateMutateAsync(payload);
    }

    handlePopUpClose("addSSO");
    clearTagErrors();

    createNotification({
      text: `已成功 ${!data ? "added" : "updated"} SAML SSO 配置`,
      type: "success"
    });
  };

  const authProvider = watch("authProvider");
  useEffect(() => {
    if (authProvider === AuthProvider.GOOGLE_SAML && getValues("issuer") === "") {
      setValue("issuer", window.origin);
    }
  }, [authProvider]);

  const isPending = createIsLoading || updateIsLoading || deleteIsLoading;
  const labels = providerLabels(authProvider);
  const provider = ssoAuthProviders.find((item) => item.value === authProvider);
  const providerName = provider?.name ?? "your IdP";
  const docsUrl = provider
    ? `${docsBaseUrl}/${provider.docsUrl}`
    : "https://infisical.com/docs/integrations/user-authentication";
  const isMfaSignalInUse = currentOrg?.ssoMfaTrust === SsoMfaTrust.Signal;

  return (
    <>
      <Sheet
        open={popUp?.addSSO?.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("addSSO", isOpen);
          discardEdits();
        }}
      >
        <SheetContent className="sm:max-w-2xl" isPending={isPending}>
          <form onSubmit={handleSubmit(onSSOModalSubmit)} className="flex h-full min-h-0 flex-col">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-x-2">
                管理 SAML 配置
                <DocumentationLinkBadge href={docsUrl} />
              </SheetTitle>
            </SheetHeader>
            <div className="thin-scrollbar flex-1 overflow-y-auto">
              <FormSection
                title="身份提供商"
                description="以下字段名称与您的提供商所使用的名称保持一致。"
              >
                <Controller
                  control={control}
                  name="authProvider"
                  defaultValue="okta-saml"
                  render={({ field: { onChange, value }, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="sso-auth-provider">提供商</FieldLabel>
                      <Select value={value} onValueChange={onChange}>
                        <SelectTrigger
                          id="sso-auth-provider"
                          className="w-full"
                          isError={Boolean(error)}
                        >
                          <SelectValue placeholder="选择提供商" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {ssoAuthProviders.map(({ name, value: providerValue }) => (
                            <SelectItem value={providerValue} key={providerValue}>
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
              </FormSection>

              {data && (
                <FormSection
                  title={`将 Infisical 添加到 ${providerName}`}
                  description={`将这些值复制到您在 ${providerName} 中创建的 SAML 应用中。`}
                >
                  <CodeBlock label={withHint(labels.acsUrl, labels.acsHint)} value={data.acsUrl} />
                  <CodeBlock
                    label={withHint(labels.entityId, labels.entityHint)}
                    value={data.spEntityId}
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
                    <Field>
                      <FieldLabel htmlFor="sso-entry-point">
                        {withHint(labels.entryPoint, labels.entryPointHint)}
                      </FieldLabel>
                      <Input
                        id="sso-entry-point"
                        placeholder={labels.entryPointPlaceholder}
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="issuer"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="sso-issuer">
                        {withHint(labels.issuer, labels.issuerHint)}
                      </FieldLabel>
                      <Input
                        id="sso-issuer"
                        placeholder={labels.issuerPlaceholder}
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="cert"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="sso-cert">X.509 证书</FieldLabel>
                      <TextArea
                        id="sso-cert"
                        className="font-mono"
                        placeholder="-----BEGIN CERTIFICATE----- ..."
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldDescription>
                        用于验证来自以下来源的 SAML 响应签名 {providerName}.
                      </FieldDescription>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
              </FormSection>

              <FormSection
                title="MFA 信号"
                description="当开启信任 IdP MFA 时读取，用于决定是否跳过 Infisical MFA 提示。"
                badge={isMfaSignalInUse ? <Badge variant="success">使用中</Badge> : undefined}
              >
                <FieldSet>
                  <FieldLegend variant="label">属性</FieldLegend>
                  <FieldDescription>
                    属性位于 {providerName} 列出用户已完成的身份验证方法的断言。
                  </FieldDescription>
                  <FieldGroup>
                    <Controller
                      control={control}
                      name="mfaSignalAttribute"
                      render={({ field, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="sso-mfa-signal-attribute">
                            属性名称（可选）
                          </FieldLabel>
                          <Input
                            id="sso-mfa-signal-attribute"
                            className="font-mono"
                            placeholder={providerMfaSignalAttribute(authProvider)}
                            autoComplete="off"
                            isError={Boolean(error)}
                            {...field}
                          />
                          <FieldDescription>
                            留空以使用 {providerName} 默认。
                          </FieldDescription>
                          <FieldError>{error?.message}</FieldError>
                        </Field>
                      )}
                    />
                    <Controller
                      control={control}
                      name="mfaAttributeValues"
                      render={({ field: { value, onChange }, fieldState: { error } }) => (
                        <Field>
                          <FieldLabel htmlFor="sso-mfa-attribute-values">
                            附加值（可选）
                          </FieldLabel>
                          <TagsInput
                            id="sso-mfa-attribute-values"
                            placeholder="输入值，按 Enter 键"
                            value={value}
                            onValueChange={onChange}
                            validateTag={rejectDuplicateTag}
                            onValidationError={setAttributeValueTagError}
                            isError={Boolean(attributeValueTagError || error)}
                          />
                          <FieldDescription>
                            除以下项外，也计为 MFA <Code>mfa</Code> 以及 Entra ID{" "}
                            <Code>multipleauthn</Code> URI。
                          </FieldDescription>
                          <FieldError>{attributeValueTagError ?? error?.message}</FieldError>
                        </Field>
                      )}
                    />
                  </FieldGroup>
                </FieldSet>
                <FieldSeparator>或</FieldSeparator>
                <FieldSet>
                  <FieldLegend variant="label">身份验证上下文</FieldLegend>
                  <FieldDescription>
                    该 <Code>AuthnContextClassRef</Code> {providerName} 在断言中设置的。
                  </FieldDescription>
                  <Controller
                    control={control}
                    name="mfaAuthnContexts"
                    render={({ field: { value, onChange }, fieldState: { error } }) => (
                      <Field>
                        <FieldLabel htmlFor="sso-mfa-authn-contexts">
                          附加上下文（可选）
                        </FieldLabel>
                        <TagsInput
                          id="sso-mfa-authn-contexts"
                          placeholder="urn:oasis:names:tc:SAML:2.0:ac:classes:..."
                          value={value}
                          onValueChange={onChange}
                          validateTag={rejectDuplicateTag}
                          onValidationError={setAuthnContextTagError}
                          isError={Boolean(authnContextTagError || error)}
                        />
                        <FieldDescription>
                          除标准双因素类别外，也计为 MFA。
                        </FieldDescription>
                        <FieldError>{authnContextTagError ?? error?.message}</FieldError>
                      </Field>
                    )}
                  />
                </FieldSet>
              </FormSection>
            </div>
            <SheetFooter className="justify-between border-t">
              <div className="flex gap-2">
                <Button type="submit" variant="org" isPending={isPending}>
                  {!data?.isActive ? "配置 SAML" : "更新配置"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    handlePopUpClose("addSSO");
                    discardEdits();
                  }}
                >
                  取消
                </Button>
              </div>
              {!hideDelete && (
                <OrgPermissionCan I={OrgPermissionSsoActions.Delete} a={OrgPermissionSubjects.Sso}>
                  {(isAllowed) => (
                    <Button
                      type="button"
                      variant="danger"
                      isDisabled={!isAllowed}
                      onClick={() => setIsDeletePopupOpen.on()}
                    >
                      删除
                    </Button>
                  )}
                </OrgPermissionCan>
              )}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={isDeletePopupOpen}
        onOpenChange={() => setIsDeletePopupOpen.toggle()}
        isPending={deleteIsLoading}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>删除 SAML 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将清除 SAML 连接。在重新配置之前，成员将无法通过 SAML 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={deleteIsLoading}
              onClick={(event) => {
                event.preventDefault();
                handleSamlDelete().catch(() => undefined);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

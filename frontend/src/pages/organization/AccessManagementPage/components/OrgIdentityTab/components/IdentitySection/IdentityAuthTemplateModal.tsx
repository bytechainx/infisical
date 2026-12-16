import { type ComponentProps, useEffect } from "react";
import {
  Controller,
  type ControllerRenderProps,
  type FieldError as ReactHookFormFieldError,
  useForm
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HelpCircleIcon, InfoIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  GatewayPicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization } from "@app/context";
import {
  OrgGatewayPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { superRefineKubernetesConnectionFields } from "@app/helpers/identityAuthSchemas";
import { IdentityAuthMethod } from "@app/hooks/api";
import { IdentityKubernetesAuthTokenReviewMode } from "@app/hooks/api/identities/types";
import {
  type IdentityAuthTemplate,
  type KubernetesTemplateFields,
  type LdapTemplateFields,
  MachineIdentityAuthMethod,
  type OidcTemplateFields,
  useCreateIdentityAuthTemplate,
  useUpdateIdentityAuthTemplate
} from "@app/hooks/api/identityAuthTemplates";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { identityAuthMethodOptions } from "./IdentityAuthMethodModalContent";

// reuse the identity auth method icons so the template pickers and tables cannot
// drift apart from the direct identity auth presentation
const getMethodIcon = (method: IdentityAuthMethod) =>
  identityAuthMethodOptions.find(({ value }) => value === method)?.icon;

export const templateAuthMethods = [
  {
    label: "LDAP 认证",
    value: MachineIdentityAuthMethod.LDAP,
    icon: getMethodIcon(IdentityAuthMethod.LDAP_AUTH)
  },
  {
    label: "Kubernetes 认证",
    value: MachineIdentityAuthMethod.KUBERNETES,
    icon: getMethodIcon(IdentityAuthMethod.KUBERNETES_AUTH)
  },
  {
    label: "OIDC 认证",
    value: MachineIdentityAuthMethod.OIDC,
    icon: getMethodIcon(IdentityAuthMethod.OIDC_AUTH)
  }
];

const schema = z
  .object({
    name: z.string().min(1, "模板名称为必填项"),
    method: z.nativeEnum(MachineIdentityAuthMethod),
    // secrets (bindPass, tokenReviewerJwt) are write-only: reads never return them, so in
    // edit mode an empty field means "keep the stored value"
    isEdit: z.boolean().default(false),
    url: z.string().optional(),
    bindDN: z.string().optional(),
    bindPass: z.string().optional(),
    searchBase: z.string().optional(),
    ldapCaCertificate: z
      .string()
      .optional()
      .transform((val) => val || undefined),
    tokenReviewMode: z
      .nativeEnum(IdentityKubernetesAuthTokenReviewMode)
      .default(IdentityKubernetesAuthTokenReviewMode.Api),
    kubernetesHost: z.string().optional(),
    tokenReviewerJwt: z.string().optional(),
    clearTokenReviewerJwt: z.boolean().default(false),
    gatewayId: z.string().optional().nullable(),
    gatewayPoolId: z.string().optional().nullable(),
    caCert: z.string().optional(),
    verifyTlsCertificate: z.boolean().default(true),
    allowedAudience: z.string().optional(),
    oidcDiscoveryUrl: z.string().optional(),
    boundIssuer: z.string().optional(),
    boundAudiences: z.string().optional()
  })
  .superRefine((data, ctx) => {
    if (data.method === MachineIdentityAuthMethod.OIDC) {
      if (!data.oidcDiscoveryUrl) {
        ctx.addIssue({
          path: ["oidcDiscoveryUrl"],
          code: z.ZodIssueCode.custom,
          message: "OIDC discovery URL is required"
        });
      } else {
        if (!z.string().url().safeParse(data.oidcDiscoveryUrl).success) {
          ctx.addIssue({
            path: ["oidcDiscoveryUrl"],
            code: z.ZodIssueCode.custom,
            message: "OIDC discovery URL must be a valid URL"
          });
        } else {
          const { search, hash } = new URL(data.oidcDiscoveryUrl);
          if (search || hash) {
            ctx.addIssue({
              path: ["oidcDiscoveryUrl"],
              code: z.ZodIssueCode.custom,
              message: "Please remove the query string or fragment."
            });
          }
        }
        // the server strips trailing slashes before it checks, so match it or the two
        // disagree on ".../.well-known/openid-configuration/"
        if (
          data.oidcDiscoveryUrl.replace(/\/+$/, "").endsWith("/.well-known/openid-configuration")
        ) {
          ctx.addIssue({
            path: ["oidcDiscoveryUrl"],
            code: z.ZodIssueCode.custom,
            message: "Please remove /.well-known/openid-configuration."
          });
        }
      }
      if (!data.boundIssuer) {
        ctx.addIssue({
          path: ["boundIssuer"],
          code: z.ZodIssueCode.custom,
          message: "Issuer is required"
        });
      }
      return;
    }

    if (data.method === MachineIdentityAuthMethod.LDAP) {
      if (!data.url) {
        ctx.addIssue({
          path: ["url"],
          code: z.ZodIssueCode.custom,
          message: "LDAP URL is required"
        });
      }
      if (!data.bindDN) {
        ctx.addIssue({
          path: ["bindDN"],
          code: z.ZodIssueCode.custom,
          message: "Bind DN is required"
        });
      }
      if (!data.bindPass && !data.isEdit) {
        ctx.addIssue({
          path: ["bindPass"],
          code: z.ZodIssueCode.custom,
          message: "Bind Pass is required"
        });
      }
      if (!data.searchBase) {
        ctx.addIssue({
          path: ["searchBase"],
          code: z.ZodIssueCode.custom,
          message: "Search Base / DN is required"
        });
      }
      return;
    }

    superRefineKubernetesConnectionFields(data, ctx);
  });

export type FormData = z.infer<typeof schema>;

const emptyFormValues: FormData = {
  name: "",
  method: MachineIdentityAuthMethod.LDAP,
  isEdit: false,
  url: "",
  bindDN: "",
  bindPass: "",
  searchBase: "",
  ldapCaCertificate: "",
  tokenReviewMode: IdentityKubernetesAuthTokenReviewMode.Api,
  kubernetesHost: "",
  tokenReviewerJwt: "",
  clearTokenReviewerJwt: false,
  gatewayId: null,
  gatewayPoolId: null,
  caCert: "",
  verifyTlsCertificate: true,
  allowedAudience: "",
  oidcDiscoveryUrl: "",
  boundIssuer: "",
  boundAudiences: ""
};

type Props = {
  popUp: UsePopUpState<["createTemplate", "editTemplate"]>;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["createTemplate", "editTemplate"]>,
    state?: boolean
  ) => void;
};

export const IdentityAuthTemplateModal = ({ popUp, handlePopUpToggle }: Props) => {
  const { currentOrg, isSubOrganization } = useOrganization();
  const orgId = currentOrg?.id || "";

  const { mutateAsync: createTemplate } = useCreateIdentityAuthTemplate();
  const { mutateAsync: updateTemplate } = useUpdateIdentityAuthTemplate();

  const isEdit = popUp.editTemplate.isOpen;
  const template = popUp.editTemplate?.data?.template as IdentityAuthTemplate | undefined;

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: emptyFormValues
  });

  useEffect(() => {
    if (isEdit && template) {
      if (template.authMethod === MachineIdentityAuthMethod.KUBERNETES) {
        const fields = template.templateFields;
        reset({
          ...emptyFormValues,
          name: template.name || "",
          method: MachineIdentityAuthMethod.KUBERNETES,
          isEdit: true,
          tokenReviewMode: fields?.tokenReviewMode || IdentityKubernetesAuthTokenReviewMode.Api,
          kubernetesHost: fields?.kubernetesHost || "",
          // write-only secret: never returned by the API, so edit starts blank (blank = keep)
          tokenReviewerJwt: "",
          gatewayId: fields?.gatewayId || null,
          gatewayPoolId: fields?.gatewayPoolId || null,
          caCert: fields?.caCert || "",
          verifyTlsCertificate: fields?.verifyTlsCertificate ?? Boolean(fields?.caCert),
          allowedAudience: fields?.allowedAudience || ""
        });
      } else if (template.authMethod === MachineIdentityAuthMethod.OIDC) {
        const fields = template.templateFields;
        reset({
          ...emptyFormValues,
          name: template.name || "",
          method: MachineIdentityAuthMethod.OIDC,
          isEdit: true,
          oidcDiscoveryUrl: fields?.oidcDiscoveryUrl || "",
          boundIssuer: fields?.boundIssuer || "",
          boundAudiences: fields?.boundAudiences || "",
          caCert: fields?.caCert || ""
        });
      } else {
        reset({
          ...emptyFormValues,
          name: template.name || "",
          method: MachineIdentityAuthMethod.LDAP,
          isEdit: true,
          url: template.templateFields?.url || "",
          bindDN: template.templateFields?.bindDN || "",
          // write-only secret: never returned by the API, so edit starts blank (blank = keep)
          bindPass: "",
          searchBase: template.templateFields?.searchBase || "",
          ldapCaCertificate: template.templateFields?.ldapCaCertificate || ""
        });
      }
    } else {
      reset(emptyFormValues);
    }
  }, [isEdit, template, reset]);

  const selectedMethod = watch("method");
  const tokenReviewMode = watch("tokenReviewMode");
  const hasStoredTokenReviewerJwt =
    isEdit &&
    template?.authMethod === MachineIdentityAuthMethod.KUBERNETES &&
    Boolean(template.templateFields?.hasTokenReviewerJwt);

  const onFormSubmit = async (data: FormData) => {
    const isApiMode = data.tokenReviewMode === IdentityKubernetesAuthTokenReviewMode.Api;
    let templateFields: LdapTemplateFields | KubernetesTemplateFields | OidcTemplateFields;
    if (data.method === MachineIdentityAuthMethod.LDAP) {
      templateFields = {
        url: data.url || "",
        bindDN: data.bindDN || "",
        bindPass: data.bindPass || "",
        searchBase: data.searchBase || "",
        // send an explicit empty string so clearing the field persists through the
        // merge-on-update semantics (an absent key means "keep the stored value")
        ldapCaCertificate: data.ldapCaCertificate || ""
      };
    } else if (data.method === MachineIdentityAuthMethod.OIDC) {
      templateFields = {
        oidcDiscoveryUrl: data.oidcDiscoveryUrl || "",
        boundIssuer: data.boundIssuer || "",
        boundAudiences: data.boundAudiences || "",
        caCert: data.caCert || ""
      } satisfies OidcTemplateFields;
    } else {
      templateFields = {
        tokenReviewMode: data.tokenReviewMode,
        kubernetesHost: isApiMode ? data.kubernetesHost || null : null,
        caCert: isApiMode ? data.caCert || "" : "",
        verifyTlsCertificate: isApiMode ? Boolean(data.caCert) || data.verifyTlsCertificate : false,
        tokenReviewerJwt: isApiMode ? data.tokenReviewerJwt || "" : "",
        gatewayId: data.gatewayPoolId ? null : data.gatewayId || null,
        gatewayPoolId: data.gatewayPoolId || null,
        allowedAudience: data.allowedAudience || ""
      } satisfies KubernetesTemplateFields;
    }

    if (isEdit && template) {
      // secrets are write-only, so an empty field on edit means "keep the stored value"
      // and the key must be omitted from the patch (an explicit "" would clear it and
      // propagate the cleared credential to every linked identity)
      const patchFields:
        | Partial<LdapTemplateFields>
        | Partial<KubernetesTemplateFields>
        | Partial<OidcTemplateFields> = {
        ...templateFields
      };
      if (data.method === MachineIdentityAuthMethod.LDAP && !data.bindPass) {
        delete (patchFields as Partial<LdapTemplateFields>).bindPass;
      }
      if (
        data.method === MachineIdentityAuthMethod.KUBERNETES &&
        isApiMode &&
        !data.tokenReviewerJwt &&
        // an explicit clear keeps the "" in the patch, which clears the stored credential
        // and propagates client-token review to every linked identity
        !data.clearTokenReviewerJwt
      ) {
        delete (patchFields as Partial<KubernetesTemplateFields>).tokenReviewerJwt;
      }
      await updateTemplate({
        templateId: template.id,
        organizationId: orgId,
        name: data.name,
        templateFields: patchFields
      });
      createNotification({
        text: "认证模板更新成功",
        type: "success"
      });
    } else {
      await createTemplate({
        organizationId: orgId,
        name: data.name,
        authMethod: data.method,
        templateFields
      });
      createNotification({
        text: "认证模板创建成功",
        type: "success"
      });
    }

    handlePopUpToggle(isEdit ? "editTemplate" : "createTemplate", false);
    reset();
  };

  const handleClose = () => {
    handlePopUpToggle(isEdit ? "editTemplate" : "createTemplate", false);
    reset();
  };

  const renderField = <
    TName extends
      | "name"
      | "url"
      | "bindDN"
      | "bindPass"
      | "searchBase"
      | "kubernetesHost"
      | "tokenReviewerJwt"
      | "allowedAudience"
      | "oidcDiscoveryUrl"
      | "boundIssuer"
      | "boundAudiences"
  >(
    id: string,
    label: string,
    field: ControllerRenderProps<FormData, TName>,
    error: ReactHookFormFieldError | undefined,
    inputProps?: ComponentProps<typeof Input>
  ) => (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...field}
        {...inputProps}
        id={id}
        aria-invalid={Boolean(error)}
        {...(field.name === "name" ? { autoComplete: "off", name: id } : {})}
      />
      <FieldError errors={[error]} />
    </Field>
  );

  return (
    <Sheet
      open={popUp.createTemplate.isOpen || popUp.editTemplate.isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {isEdit
              ? "编辑机器身份认证模板"
              : "创建机器身份认证模板"}
          </SheetTitle>
          <SheetDescription>
            {isEdit ? "更新认证模板" : "创建新的身份验证模板"}
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onFormSubmit)}>
          <FieldGroup className="min-h-0 flex-1 overflow-y-auto p-4">
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState: { error } }) =>
                renderField("identity-auth-template-name", "Template Name", field, error, {
                  placeholder: "我的模板"
                })
              }
            />

            <Controller
              control={control}
              name="method"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="identity-auth-template-method">
                    认证方式
                  </FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isEdit}>
                    <SelectTrigger
                      id="identity-auth-template-method"
                      className="w-full"
                      isError={Boolean(error)}
                    >
                      <SelectValue placeholder="选择身份验证方式..." />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {templateAuthMethods.map(({ label, value, icon }) => (
                        <SelectItem key={value} value={value}>
                          <span className="flex items-center gap-2">
                            {icon}
                            {label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />

            {selectedMethod === MachineIdentityAuthMethod.LDAP && (
              <>
                <Controller
                  control={control}
                  name="url"
                  render={({ field, fieldState: { error } }) =>
                    renderField("identity-auth-template-url", "LDAP URL", field, error, {
                      placeholder: "ldaps://domain-or-ip:636"
                    })
                  }
                />

                <Controller
                  control={control}
                  name="bindDN"
                  render={({ field, fieldState: { error } }) =>
                    renderField("identity-auth-template-bind-dn", "Bind DN", field, error, {
                      placeholder: "cn=infisical,ou=Users,dc=example,dc=com"
                    })
                  }
                />

                <Controller
                  control={control}
                  name="bindPass"
                  render={({ field, fieldState: { error } }) =>
                    renderField("identity-auth-template-bind-pass", "Bind Pass", field, error, {
                      placeholder: isEdit ? "留空以保留当前值" : "********",
                      type: "password"
                    })
                  }
                />

                <Controller
                  control={control}
                  name="searchBase"
                  render={({ field, fieldState: { error } }) =>
                    renderField(
                      "identity-auth-template-search-base",
                      "Search Base / DN",
                      field,
                      error,
                      { placeholder: "ou=machines,dc=acme,dc=com" }
                    )
                  }
                />

                <Controller
                  control={control}
                  name="ldapCaCertificate"
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="identity-auth-template-ca-certificate">
                        CA 证书（可选）
                      </FieldLabel>
                      <TextArea
                        {...field}
                        id="identity-auth-template-ca-certificate"
                        placeholder="-----BEGIN CERTIFICATE----- ..."
                        aria-invalid={Boolean(error)}
                        aria-describedby="identity-auth-template-ca-certificate-description"
                      />
                      <p
                        id="identity-auth-template-ca-certificate-description"
                        className="text-xs text-muted"
                      >
                        TLS 客户端用于与 LDAP 服务器进行安全通信的可选 PEM 编码 CA 证书。
                      </p>
                      <FieldError errors={[error]} />
                    </Field>
                  )}
                />
              </>
            )}

            {selectedMethod === MachineIdentityAuthMethod.KUBERNETES && (
              <>
                <OrgPermissionCan
                  I={OrgGatewayPermissionActions.AttachGateways}
                  a={OrgPermissionSubjects.Gateway}
                >
                  {(isAllowed) => (
                    <Controller
                      control={control}
                      name="gatewayId"
                      render={({ fieldState: { error } }) => {
                        const gatewayIdVal = watch("gatewayId");
                        const gatewayPoolIdVal = watch("gatewayPoolId");

                        return (
                          <Field data-invalid={Boolean(error)}>
                            <FieldLabel htmlFor="identity-auth-template-gateway">
                              网关（可选）
                            </FieldLabel>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div>
                                  <GatewayPicker
                                    value={{
                                      gatewayId: gatewayIdVal || null,
                                      gatewayPoolId: gatewayPoolIdVal || null
                                    }}
                                    onChange={({ gatewayId: gwId, gatewayPoolId: poolId }) => {
                                      setValue("gatewayId", gwId, { shouldDirty: true });
                                      setValue("gatewayPoolId", poolId, { shouldDirty: true });
                                      if (!gwId && !poolId) {
                                        setValue(
                                          "tokenReviewMode",
                                          IdentityKubernetesAuthTokenReviewMode.Api,
                                          { shouldDirty: true, shouldTouch: true }
                                        );
                                      }
                                    }}
                                    isDisabled={!isAllowed}
                                    className="w-full"
                                  />
                                </div>
                              </TooltipTrigger>
                              {!isAllowed && (
                                <TooltipContent className="max-w-md">
                                  访问受限。你没有权限将网关附加到资源。
                                </TooltipContent>
                              )}
                            </Tooltip>
                            <FieldError>{error?.message}</FieldError>
                          </Field>
                        );
                      }}
                    />
                  )}
                </OrgPermissionCan>

                <Controller
                  control={control}
                  name="tokenReviewMode"
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel
                        htmlFor="identity-auth-template-token-review-mode"
                        className="inline-flex items-center gap-1.5"
                      >
                        审核模式
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoIcon className="size-3.5 text-muted" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md">
                            令牌的审核方式。如果选择网关作为审核者，将使用所选网关来审核令牌。启用此选项时，网关必须部署在 Kubernetes 中，且网关必须具有 system:auth-delegator ClusterRole 绑定。
                          </TooltipContent>
                        </Tooltip>
                      </FieldLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          id="identity-auth-template-token-review-mode"
                          className="w-full"
                          isError={Boolean(error)}
                        >
                          <SelectValue placeholder="选择审查模式" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          <SelectItem value="gateway">网关作为审核者</SelectItem>
                          <SelectItem value="api">手动令牌审核者 JWT (API)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FieldError errors={[error]} />
                    </Field>
                  )}
                />

                {tokenReviewMode === IdentityKubernetesAuthTokenReviewMode.Api && (
                  <>
                    <Controller
                      control={control}
                      name="kubernetesHost"
                      render={({ field, fieldState: { error } }) =>
                        renderField(
                          "identity-auth-template-kubernetes-host",
                          "Kubernetes Host / Base Kubernetes API URL",
                          field,
                          error,
                          {
                            placeholder: "https://my-example-k8s-api-host.com",
                            autoComplete: "off"
                          }
                        )
                      }
                    />

                    <Controller
                      control={control}
                      name="tokenReviewerJwt"
                      render={({ field, fieldState: { error } }) =>
                        renderField(
                          "identity-auth-template-token-reviewer-jwt",
                          "Token Reviewer JWT (optional)",
                          field,
                          error,
                          {
                            placeholder: isEdit
                              ? "留空以保留当前值"
                              : "eyJhbGciOiJSUzI1NiIs...",
                            type: "password",
                            autoComplete: "new-password"
                          }
                        )
                      }
                    />

                    {hasStoredTokenReviewerJwt && !watch("tokenReviewerJwt") && (
                      <Controller
                        control={control}
                        name="clearTokenReviewerJwt"
                        render={({ field: { value, onChange } }) => (
                          <Field>
                            <div className="flex items-center gap-2">
                              <Toggle
                                id="identity-auth-template-clear-token-reviewer-jwt"
                                checked={value}
                                onCheckedChange={onChange}
                                variant={isSubOrganization ? "sub-org" : "org"}
                              />
                              <FieldLabel
                                htmlFor="identity-auth-template-clear-token-reviewer-jwt"
                                className="mb-0"
                              >
                                保存时移除已存储的令牌
                              </FieldLabel>
                            </div>
                            <p className="text-xs text-muted">
                              当前已存储令牌审查器 JWT。移除它后，关联的身份将切换为使用客户端自身的 JWT 来审查令牌。
                            </p>
                          </Field>
                        )}
                      />
                    )}
                  </>
                )}

                <Controller
                  control={control}
                  name="allowedAudience"
                  render={({ field, fieldState: { error } }) =>
                    renderField(
                      "identity-auth-template-allowed-audience",
                      "Allowed Audience (optional)",
                      field,
                      error,
                      { placeholder: "https://kubernetes.default.svc" }
                    )
                  }
                />

                {tokenReviewMode === IdentityKubernetesAuthTokenReviewMode.Api && (
                  <>
                    <Controller
                      control={control}
                      name="verifyTlsCertificate"
                      render={({ field: { value, onChange }, fieldState: { error } }) => {
                        const hasCaCert = Boolean(watch("caCert")?.length);
                        return (
                          <Field data-invalid={Boolean(error)}>
                            <div className="flex items-center gap-2">
                              <Toggle
                                id="identity-auth-template-verify-tls"
                                checked={hasCaCert ? true : value}
                                onCheckedChange={onChange}
                                disabled={hasCaCert}
                                variant={isSubOrganization ? "sub-org" : "org"}
                              />
                              <FieldLabel
                                htmlFor="identity-auth-template-verify-tls"
                                className="mb-0 inline-flex items-center gap-1.5"
                              >
                                验证 TLS 证书
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <HelpCircleIcon className="size-3.5 text-muted" />
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-md">
                                    {hasCaCert
                                      ? "提供 CA 证书时将始终开启验证。如需禁用验证，请清空下方的 CA 证书字段。"
                                      : "启用时，Infisical 将使用下方提供的 CA 证书验证 Kubernetes API 服务器的 TLS 证书。"}
                                  </TooltipContent>
                                </Tooltip>
                              </FieldLabel>
                            </div>
                            <FieldError errors={[error]} />
                          </Field>
                        );
                      }}
                    />

                    <Controller
                      control={control}
                      name="caCert"
                      render={({ field, fieldState: { error } }) => {
                        const verifyTlsCertificate = watch("verifyTlsCertificate");
                        return (
                          <Field data-invalid={Boolean(error)}>
                            <FieldLabel htmlFor="identity-auth-template-k8s-ca-certificate">
                              CA 证书
                            </FieldLabel>
                            <TextArea
                              {...field}
                              id="identity-auth-template-k8s-ca-certificate"
                              placeholder="-----BEGIN CERTIFICATE----- ..."
                              aria-invalid={Boolean(error)}
                              onChange={(e) => {
                                field.onChange(e);
                                if (e.target.value.length > 0 && !verifyTlsCertificate) {
                                  setValue("verifyTlsCertificate", true, {
                                    shouldDirty: true,
                                    shouldValidate: true
                                  });
                                }
                              }}
                            />
                            <FieldError errors={[error]} />
                          </Field>
                        );
                      }}
                    />
                  </>
                )}
              </>
            )}

            {selectedMethod === MachineIdentityAuthMethod.OIDC && (
              <>
                <Controller
                  control={control}
                  name="oidcDiscoveryUrl"
                  render={({ field, fieldState: { error } }) =>
                    renderField(
                      "identity-auth-template-oidc-discovery-url",
                      "OIDC Discovery URL",
                      field,
                      error,
                      { placeholder: "https://token.actions.githubusercontent.com" }
                    )
                  }
                />

                <Controller
                  control={control}
                  name="boundIssuer"
                  render={({ field, fieldState: { error } }) =>
                    renderField("identity-auth-template-bound-issuer", "Issuer", field, error, {
                      placeholder: "https://token.actions.githubusercontent.com"
                    })
                  }
                />

                <Controller
                  control={control}
                  name="boundAudiences"
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="identity-auth-template-bound-audiences">
                        受众（可选）
                      </FieldLabel>
                      <Input
                        {...field}
                        id="identity-auth-template-bound-audiences"
                        placeholder="service1, service2"
                        aria-invalid={Boolean(error)}
                        aria-describedby="identity-auth-template-bound-audiences-description"
                      />
                      <p
                        id="identity-auth-template-bound-audiences-description"
                        className="text-xs text-muted"
                      >
                        以逗号分隔的值列表，令牌的 aud 声明必须与其中之一匹配。
                      </p>
                      <FieldError errors={[error]} />
                    </Field>
                  )}
                />

                <Controller
                  control={control}
                  name="caCert"
                  render={({ field, fieldState: { error } }) => (
                    <Field data-invalid={Boolean(error)}>
                      <FieldLabel htmlFor="identity-auth-template-oidc-ca-certificate">
                        CA 证书（可选）
                      </FieldLabel>
                      <TextArea
                        {...field}
                        id="identity-auth-template-oidc-ca-certificate"
                        placeholder="-----BEGIN CERTIFICATE----- ..."
                        aria-invalid={Boolean(error)}
                        aria-describedby="identity-auth-template-oidc-ca-certificate-description"
                      />
                      <p
                        id="identity-auth-template-oidc-ca-certificate-description"
                        className="text-xs text-muted"
                      >
                        用于与身份提供商端点进行安全通信的可选 PEM 编码 CA 证书。
                      </p>
                      <FieldError errors={[error]} />
                    </Field>
                  )}
                />
              </>
            )}
          </FieldGroup>
          <SheetFooter className="justify-end border-t">
            <Button variant="ghost" onClick={handleClose}>
              取消
            </Button>
            <Button
              type="submit"
              variant={isSubOrganization ? "sub-org" : "org"}
              isPending={isSubmitting}
            >
              {isEdit ? "更新模板" : "创建模板"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};

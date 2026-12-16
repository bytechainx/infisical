import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EyeIcon, EyeOffIcon, Trash2 } from "lucide-react";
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
  DocumentationLinkBadge,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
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
  Tabs,
  TabsList,
  TabsTrigger,
  TagsInput
} from "@app/components/v3";
import { OrgPermissionSsoActions, OrgPermissionSubjects, useOrganization } from "@app/context";
import { useToggle } from "@app/hooks";
import { useGetOIDCConfig } from "@app/hooks/api";
import {
  useCreateOIDCConfig,
  useDeleteOIDCConfig,
  useUpdateOIDCConfig
} from "@app/hooks/api/oidcConfig/mutations";
import { OIDCJWTSignatureAlgorithm } from "@app/hooks/api/oidcConfig/types";
import { SsoMfaTrust } from "@app/hooks/api/organization/types";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { FormSection, rejectDuplicateTag } from "./SsoFormSection";

enum ConfigurationType {
  CUSTOM = "custom",
  DISCOVERY_URL = "discoveryURL"
}

const SCOPE_PATTERN = /^[\x21\x23-\x5B\x5D-\x7E]+$/;
const SCOPE_ERROR = "A scope can't contain spaces, double quotes or backslashes";
const SCOPE_SEPARATORS = [" "];
const SCOPE_PASTE_DELIMITER = /\s/;

const validateScopeTag = (tag: string, existing: string[]) => {
  if (!SCOPE_PATTERN.test(tag)) return SCOPE_ERROR;
  return existing.includes(tag) ? `${tag} is already listed` : null;
};

const normalizeScopes = (scopes: string[] | null | undefined) =>
  [...new Set((scopes ?? []).map((scope) => scope.trim()).filter(Boolean))].sort().join(" ");

type Props = {
  popUp: UsePopUpState<["addOIDC"]>;
  handlePopUpClose: (popUpName: keyof UsePopUpState<["addOIDC"]>) => void;
  handlePopUpToggle: (popUpName: keyof UsePopUpState<["addOIDC"]>, state?: boolean) => void;
  hideDelete?: boolean;
};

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

export type OIDCFormData = z.infer<typeof schema>;

export const OIDCModal = ({ popUp, handlePopUpClose, handlePopUpToggle, hideDelete }: Props) => {
  const { currentOrg } = useOrganization();

  const { mutateAsync: createMutateAsync, isPending: createIsLoading } = useCreateOIDCConfig();
  const { mutateAsync: updateMutateAsync, isPending: updateIsLoading } = useUpdateOIDCConfig();
  const { mutateAsync: deleteMutateAsync, isPending: deleteIsLoading } = useDeleteOIDCConfig();
  const [isDeletePopupOpen, setIsDeletePopupOpen] = useToggle(false);
  const [isClientSecretRevealed, setIsClientSecretRevealed] = useState(false);
  const [amrValueTagError, setAmrValueTagError] = useState<string | null>(null);
  const [scopeTagError, setScopeTagError] = useState<string | null>(null);

  const { data } = useGetOIDCConfig(currentOrg?.id ?? "");

  const { control, handleSubmit, reset, setError, watch } = useForm<OIDCFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      configurationType: ConfigurationType.DISCOVERY_URL,
      mfaClaimName: "amr",
      mfaAmrValues: [],
      groupsClaimName: "groups",
      additionalScopes: []
    }
  });

  const configurationTypeValue = watch("configurationType");

  const handleOidcDelete = async () => {
    if (!currentOrg) return;
    await deleteMutateAsync({ organizationId: currentOrg.id });
    setIsDeletePopupOpen.off();
    reset();
    handlePopUpClose("addOIDC");

    createNotification({
      text: "OIDC 配置删除成功。",
      type: "success"
    });
  };

  // The stored secret never returns to the form; a blank field on update keeps it. reset() rather than
  // setValue() makes these the form's defaults, so discarding edits restores the saved config.
  useEffect(() => {
    if (data) {
      reset({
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
      });
    }
  }, [data]);

  const isExistingConfig = Boolean(data?.isActive);
  const hasStoredSecret = Boolean(data?.clientSecret);

  const discardEdits = () => {
    reset();
    setAmrValueTagError(null);
    setScopeTagError(null);
  };

  const onOIDCModalSubmit = async ({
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
    if (!currentOrg) return;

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
      organizationId: currentOrg.id,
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
      setError("clientSecret", { message: "Client Secret is required" });
      return;
    }

    if (!data) {
      await createMutateAsync({ ...payload, clientSecret: clientSecret as string });
    } else if (isConnectionUnchanged) {
      await updateMutateAsync({
        organizationId: currentOrg.id,
        ...mfaSignal,
        ...groupsSignal
      });
    } else {
      await updateMutateAsync({ ...payload, ...(clientSecret ? { clientSecret } : {}) });
    }

    handlePopUpClose("addOIDC");
    setAmrValueTagError(null);
    setScopeTagError(null);

    createNotification({
      text: `已成功 ${data?.isActive ? "updated" : "added"} OIDC SSO 配置`,
      type: "success"
    });
  };

  const isPending = createIsLoading || updateIsLoading || deleteIsLoading;
  const isMfaSignalInUse = currentOrg?.ssoMfaTrust === SsoMfaTrust.Signal;

  const urlField = (
    name: "issuer" | "authorizationEndpoint" | "tokenEndpoint" | "jwksUri" | "userinfoEndpoint",
    label: string,
    placeholder: string
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field>
          <FieldLabel htmlFor={`oidc-${name}`}>{label}</FieldLabel>
          <Input
            id={`oidc-${name}`}
            placeholder={placeholder}
            autoComplete="off"
            isError={Boolean(error)}
            {...field}
          />
          <FieldError>{error?.message}</FieldError>
        </Field>
      )}
    />
  );

  return (
    <>
      <Sheet
        open={popUp?.addOIDC?.isOpen}
        onOpenChange={(isOpen) => {
          handlePopUpToggle("addOIDC", isOpen);
          discardEdits();
          setIsClientSecretRevealed(false);
        }}
      >
        <SheetContent className="sm:max-w-xl" isPending={isPending}>
          <form onSubmit={handleSubmit(onOIDCModalSubmit)} className="flex h-full min-h-0 flex-col">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-x-2">
                管理 OIDC 配置
                <DocumentationLinkBadge href="https://infisical.com/docs/integrations/user-authentication" />
              </SheetTitle>
            </SheetHeader>
            <div className="thin-scrollbar flex-1 overflow-y-auto">
              <FormSection
                title="身份提供商"
                description="Infisical 如何定位您 IdP 的 OIDC 端点。"
              >
                <Controller
                  control={control}
                  name="configurationType"
                  render={({ field: { onChange, value } }) => (
                    <Field>
                      <FieldLabel>配置类型</FieldLabel>
                      <Tabs value={value} onValueChange={onChange}>
                        <TabsList
                          variant="filled"
                          aria-label="配置类型"
                          className="w-full"
                        >
                          <TabsTrigger value={ConfigurationType.DISCOVERY_URL}>
                            发现 URL
                          </TabsTrigger>
                          <TabsTrigger value={ConfigurationType.CUSTOM}>
                            自定义端点
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </Field>
                  )}
                />
                {configurationTypeValue === ConfigurationType.DISCOVERY_URL && (
                  <Controller
                    control={control}
                    name="discoveryURL"
                    render={({ field, fieldState: { error } }) => (
                      <Field>
                        <FieldLabel htmlFor="oidc-discovery-url">发现文档 URL</FieldLabel>
                        <Input
                          id="oidc-discovery-url"
                          placeholder="https://idp.example.com/.well-known/openid-configuration"
                          autoComplete="off"
                          isError={Boolean(error)}
                          {...field}
                        />
                        <FieldError>{error?.message}</FieldError>
                      </Field>
                    )}
                  />
                )}
                {configurationTypeValue === ConfigurationType.CUSTOM && (
                  <>
                    {urlField("issuer", "Issuer", "https://idp.example.com")}
                    {urlField(
                      "authorizationEndpoint",
                      "Authorization Endpoint",
                      "https://idp.example.com/authorize"
                    )}
                    {urlField("tokenEndpoint", "Token Endpoint", "https://idp.example.com/token")}
                    {urlField("jwksUri", "JWKS URI", "https://idp.example.com/jwks")}
                    {urlField(
                      "userinfoEndpoint",
                      "Userinfo Endpoint",
                      "https://idp.example.com/userinfo"
                    )}
                  </>
                )}
                <Controller
                  control={control}
                  defaultValue={OIDCJWTSignatureAlgorithm.RS256}
                  name="jwtSignatureAlgorithm"
                  render={({ field: { onChange, value }, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="oidc-jwt-algorithm">JWT 签名算法</FieldLabel>
                      <Select value={value} onValueChange={onChange}>
                        <SelectTrigger
                          id="oidc-jwt-algorithm"
                          className="w-full"
                          isError={Boolean(error)}
                        >
                          <SelectValue placeholder="选择算法" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={OIDCJWTSignatureAlgorithm.RS256}>RS256</SelectItem>
                          <SelectItem value={OIDCJWTSignatureAlgorithm.RS512}>RS512</SelectItem>
                          <SelectItem value={OIDCJWTSignatureAlgorithm.HS256}>HS256</SelectItem>
                          <SelectItem value={OIDCJWTSignatureAlgorithm.EDDSA}>EdDSA</SelectItem>
                        </SelectContent>
                      </Select>
                      <FieldError>{error?.message}</FieldError>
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
                    <Field>
                      <FieldLabel htmlFor="oidc-client-id">客户端 ID</FieldLabel>
                      <Input
                        id="oidc-client-id"
                        className="font-mono"
                        placeholder="infisical-web"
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
                  name="clientSecret"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="oidc-client-secret">客户端密钥</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="oidc-client-secret"
                          type={isClientSecretRevealed ? "text" : "password"}
                          placeholder={
                            hasStoredSecret
                              ? "已存储。输入新值以替换。"
                              : "客户端密钥"
                          }
                          autoComplete="new-password"
                          isError={Boolean(error)}
                          {...field}
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupButton
                            aria-label={
                              isClientSecretRevealed ? "隐藏客户端密钥" : "显示客户端密钥"
                            }
                            onClick={() => setIsClientSecretRevealed((previous) => !previous)}
                          >
                            {isClientSecretRevealed ? <EyeOffIcon /> : <EyeIcon />}
                          </InputGroupButton>
                        </InputGroupAddon>
                      </InputGroup>
                      {hasStoredSecret && (
                        <FieldDescription>留空以保留当前密钥。</FieldDescription>
                      )}
                      <FieldError>{error?.message}</FieldError>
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
                    <Field>
                      <FieldLabel htmlFor="oidc-allowed-domains">
                        允许的电子邮件域名（可选）
                      </FieldLabel>
                      <Input
                        id="oidc-allowed-domains"
                        placeholder="infisical.com, *.google.com"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldDescription>
                        留空则允许任意域名。支持通配符，例如 *.example.com。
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
                <Controller
                  control={control}
                  name="mfaClaimName"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="oidc-mfa-claim-name">MFA 声明名称</FieldLabel>
                      <Input
                        id="oidc-mfa-claim-name"
                        className="font-mono"
                        placeholder="amr"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldDescription>
                        列出用户已完成的身份验证方法的 ID 令牌声明。
                      </FieldDescription>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="mfaAmrValues"
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="oidc-mfa-amr-values">
                        额外 MFA 声明值（可选）
                      </FieldLabel>
                      <TagsInput
                        id="oidc-mfa-amr-values"
                        placeholder="输入值，按 Enter 键"
                        value={value ?? []}
                        onValueChange={onChange}
                        validateTag={rejectDuplicateTag}
                        onValidationError={setAmrValueTagError}
                        isError={Boolean(amrValueTagError || error)}
                      />
                      <FieldDescription>
                        除标准验证外另计为 MFA <Code>mfa</Code> 值。
                      </FieldDescription>
                      <FieldError>{amrValueTagError ?? error?.message}</FieldError>
                    </Field>
                  )}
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
                    <Field>
                      <FieldLabel htmlFor="oidc-groups-claim-name">用户组声明</FieldLabel>
                      <Input
                        id="oidc-groups-claim-name"
                        className="font-mono"
                        placeholder="组"
                        autoComplete="off"
                        isError={Boolean(error)}
                        {...field}
                      />
                      <FieldDescription>
                        列出用户所属用户组的声明。Infisical 会从 ID 令牌中读取该声明；若 ID 令牌中未包含，则从 userinfo 端点读取。
                      </FieldDescription>
                      <FieldError>{error?.message}</FieldError>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="additionalScopes"
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel htmlFor="oidc-additional-scopes">
                        额外作用域（可选）
                      </FieldLabel>
                      <TagsInput
                        id="oidc-additional-scopes"
                        placeholder="输入作用域，按 Enter"
                        value={value ?? []}
                        onValueChange={onChange}
                        validateTag={validateScopeTag}
                        separators={SCOPE_SEPARATORS}
                        pasteDelimiter={SCOPE_PASTE_DELIMITER}
                        onValidationError={setScopeTagError}
                        isError={Boolean(scopeTagError || error)}
                      />
                      <FieldDescription>
                        除 openid、profile 和 email 外要请求的作用域，例如您的身份提供商用于发布 groups 声明的作用域。
                      </FieldDescription>
                      <FieldError>{scopeTagError ?? error?.message}</FieldError>
                    </Field>
                  )}
                />
              </FormSection>
            </div>
            <SheetFooter className="justify-between border-t">
              <div className="flex gap-2">
                <Button type="submit" variant="org" isPending={isPending}>
                  {isExistingConfig ? "更新配置" : "配置 OIDC"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    handlePopUpClose("addOIDC");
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
            <AlertDialogTitle>删除 OIDC 配置？</AlertDialogTitle>
            <AlertDialogDescription>
              这将移除 OIDC 配置，并关闭组织的强制 SSO 和 SCIM。在重新配置之前，成员无法通过 OIDC 登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              isPending={deleteIsLoading}
              onClick={(event) => {
                event.preventDefault();
                handleOidcDelete().catch(() => undefined);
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

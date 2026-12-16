import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InfoIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization, useSubscription } from "@app/context";
import {
  accessTokenTtlSchema,
  DEFAULT_TRUSTED_IPS,
  mapTrustedIpsFromServer,
  superRefineAccessTokenTtl,
  trustedIpsSchema
} from "@app/helpers/identityAuthSchemas";
import { useRouteProjectId, useScopeVariant } from "@app/hooks";
import {
  useAddIdentityTlsCertAuth,
  useGetIdentityTlsCertAuth,
  useUpdateIdentityTlsCertAuth
} from "@app/hooks/api";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { AccessTokenNumUsesLimitField } from "./shared/AccessTokenNumUsesLimitField";
import { AccessTokenTtlFields } from "./shared/AccessTokenTtlFields";
import { TrustedIpsField } from "./shared/TrustedIpsField";
import { IDENTITY_AUTH_FORM_ID, IdentityFormTab } from "./types";

const buildSchema = (maxAccessTokenTTL: number) =>
  z
    .object({
      allowedCommonNames: z.string().optional(),
      allowedSubjectAltNames: z.string().optional(),
      caCertificate: z.string().min(1),
      verifyClientCertificateChain: z.boolean().default(false),
      bindAccessTokenToCertificate: z.boolean().default(false),
      accessTokenTTL: accessTokenTtlSchema(maxAccessTokenTTL, "Access Token TTL"),
      accessTokenMaxTTL: accessTokenTtlSchema(maxAccessTokenTTL, "Access Token Max TTL"),
      accessTokenNumUsesLimit: z.string(),
      accessTokenTrustedIps: trustedIpsSchema
    })
    .superRefine(superRefineAccessTokenTtl);

export type FormData = z.infer<ReturnType<typeof buildSchema>>;

type Props = {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["upgradePlan"]>,
    data?: { featureName?: string }
  ) => void;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["identityAuthMethod"]>,
    state?: boolean
  ) => void;
  identityId?: string;
  isUpdate?: boolean;
  maxAccessTokenTTL: number;
  onSubmittingChange?: (isSubmitting: boolean) => void;
};

export const IdentityTlsCertAuthForm = ({
  handlePopUpOpen,
  handlePopUpToggle,
  identityId,
  isUpdate,
  maxAccessTokenTTL,
  onSubmittingChange
}: Props) => {
  const { currentOrg } = useOrganization();
  const orgId = currentOrg?.id || "";
  const { subscription } = useSubscription();
  const projectId = useRouteProjectId();
  const scopeVariant = useScopeVariant();
  const { mutateAsync: addMutateAsync } = useAddIdentityTlsCertAuth();
  const { mutateAsync: updateMutateAsync } = useUpdateIdentityTlsCertAuth();
  const [tabValue, setTabValue] = useState<IdentityFormTab>(IdentityFormTab.Configuration);

  const { data } = useGetIdentityTlsCertAuth(identityId ?? "", {
    enabled: isUpdate
  });

  const resolver = useMemo(() => zodResolver(buildSchema(maxAccessTokenTTL)), [maxAccessTokenTTL]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver,
    defaultValues: {
      caCertificate: "",
      verifyClientCertificateChain: false,
      bindAccessTokenToCertificate: false,
      accessTokenTTL: "2592000",
      accessTokenMaxTTL: "2592000",
      accessTokenNumUsesLimit: "",
      accessTokenTrustedIps: DEFAULT_TRUSTED_IPS
    }
  });

  useEffect(() => {
    if (data) {
      reset({
        caCertificate: data.caCertificate,
        allowedCommonNames: data.allowedCommonNames || undefined,
        allowedSubjectAltNames: data.allowedSubjectAltNames?.join("\n") || undefined,
        verifyClientCertificateChain: data.verifyClientCertificateChain ?? false,
        bindAccessTokenToCertificate: data.bindAccessTokenToCertificate ?? false,
        accessTokenTTL: String(data.accessTokenTTL),
        accessTokenMaxTTL: String(data.accessTokenMaxTTL),
        accessTokenNumUsesLimit: data.accessTokenNumUsesLimit
          ? String(data.accessTokenNumUsesLimit)
          : "",
        accessTokenTrustedIps: mapTrustedIpsFromServer(data.accessTokenTrustedIps)
      });
    } else {
      reset({
        caCertificate: "",
        verifyClientCertificateChain: false,
        bindAccessTokenToCertificate: false,
        accessTokenTTL: "2592000",
        accessTokenMaxTTL: "2592000",
        accessTokenNumUsesLimit: "",
        accessTokenTrustedIps: DEFAULT_TRUSTED_IPS
      });
    }
  }, [data]);

  useEffect(() => {
    onSubmittingChange?.(isSubmitting);
  }, [isSubmitting, onSubmittingChange]);

  const onFormSubmit = async ({
    caCertificate,
    allowedCommonNames,
    allowedSubjectAltNames,
    verifyClientCertificateChain,
    bindAccessTokenToCertificate,
    accessTokenTTL,
    accessTokenMaxTTL,
    accessTokenNumUsesLimit,
    accessTokenTrustedIps
  }: FormData) => {
    if (!identityId) return;

    const allowedSubjectAltNamesList = allowedSubjectAltNames
      ? allowedSubjectAltNames
          .split("\n")
          .map((entry) => entry.trim())
          .filter(Boolean)
      : [];

    if (data) {
      await updateMutateAsync({
        ...(projectId ? { projectId } : { organizationId: orgId }),
        caCertificate,
        allowedCommonNames: allowedCommonNames || null,
        allowedSubjectAltNames: allowedSubjectAltNamesList.length
          ? allowedSubjectAltNamesList
          : null,
        verifyClientCertificateChain,
        bindAccessTokenToCertificate,
        identityId,
        accessTokenTTL: Number(accessTokenTTL),
        accessTokenMaxTTL: Number(accessTokenMaxTTL),
        accessTokenNumUsesLimit: Number(accessTokenNumUsesLimit || "0"),
        accessTokenTrustedIps
      });
    } else {
      await addMutateAsync({
        ...(projectId ? { projectId } : { organizationId: orgId }),
        identityId,
        caCertificate,
        allowedCommonNames: allowedCommonNames || undefined,
        allowedSubjectAltNames: allowedSubjectAltNamesList.length
          ? allowedSubjectAltNamesList
          : undefined,
        verifyClientCertificateChain,
        bindAccessTokenToCertificate,
        accessTokenTTL: Number(accessTokenTTL),
        accessTokenMaxTTL: Number(accessTokenMaxTTL),
        accessTokenNumUsesLimit: Number(accessTokenNumUsesLimit || "0"),
        accessTokenTrustedIps
      });
    }

    handlePopUpToggle("identityAuthMethod", false);

    createNotification({
      text: `已成功 ${isUpdate ? "updated" : "configured"} 认证方式`,
      type: "success"
    });
    reset();
  };

  return (
    <form id={IDENTITY_AUTH_FORM_ID} onSubmit={handleSubmit(onFormSubmit)}>
      <Tabs value={tabValue} onValueChange={(value) => setTabValue(value as IdentityFormTab)}>
        <TabsList variant={scopeVariant}>
          <TabsTrigger value={IdentityFormTab.Configuration}>配置</TabsTrigger>
          <TabsTrigger value={IdentityFormTab.Advanced}>高级</TabsTrigger>
        </TabsList>
        <TabsContent value={IdentityFormTab.Configuration}>
          <FieldGroup>
            <Controller
              control={control}
              name="caCertificate"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="caCertificate" className="inline-flex items-center gap-1.5">
                    CA 证书
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        PEM 编码的 CA 证书，将用于验证客户端证书。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <TextArea
                    {...field}
                    id="caCertificate"
                    placeholder="-----BEGIN CERTIFICATE----- ..."
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />

            <Controller
              control={control}
              defaultValue=""
              name="allowedCommonNames"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel
                    htmlFor="allowedCommonNames"
                    className="inline-flex items-center gap-1.5"
                  >
                    允许的通用名称（可选）
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        允许用于此身份认证的通用名称（以英文逗号分隔）。留空则允许任何证书。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <Input {...field} id="allowedCommonNames" type="text" isError={Boolean(error)} />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />

            <Controller
              control={control}
              defaultValue=""
              name="allowedSubjectAltNames"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel
                    htmlFor="allowedSubjectAltNames"
                    className="inline-flex items-center gap-1.5"
                  >
                    允许的主体备用名称（可选）
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        允许用于验证该身份的主题备用名称 (SAN)，每行一个。请按类型添加前缀（URI:、DNS:、IP:、EMAIL:）。无前缀条目将视为 DNS 名称。留空则跳过 SAN 验证。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <TextArea
                    {...field}
                    id="allowedSubjectAltNames"
                    placeholder={"URI:spiffe://example.org/svc\nsvc.example.com"}
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <AccessTokenTtlFields control={control} maxAccessTokenTTL={maxAccessTokenTTL} />
            <AccessTokenNumUsesLimitField control={control} />
          </FieldGroup>
        </TabsContent>
        <TabsContent value={IdentityFormTab.Advanced}>
          <FieldGroup>
            <Controller
              control={control}
              name="verifyClientCertificateChain"
              render={({ field }) => (
                <Field>
                  <div className="flex items-center justify-between gap-3">
                    <FieldLabel
                      htmlFor="verifyClientCertificateChain"
                      className="inline-flex items-center gap-1.5"
                    >
                      验证客户端证书链
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          禁用时，CA 证书必须是客户端叶证书的直接签发者。启用时，CA 证书将作为信任锚，客户端提供的证书链（叶证书加中间证书）将向上逐级校验至该信任锚，从而支持在稳定根证书下轮换的签发者（如 SPIRE X.509-SVID）。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <Toggle
                      id="verifyClientCertificateChain"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="bindAccessTokenToCertificate"
              render={({ field }) => (
                <Field>
                  <div className="flex items-center justify-between gap-3">
                    <FieldLabel
                      htmlFor="bindAccessTokenToCertificate"
                      className="inline-flex items-center gap-1.5"
                    >
                      将访问令牌绑定到客户端证书
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          访问令牌仅适用于出示与登录时相同客户端证书的请求。您的 TLS 终止代理必须在每个 API 请求中转发该证书。在 Infisical Cloud 上，请将请求发送至 8443 端口。开启此选项将吊销该身份现有的 TLS 证书认证访问令牌。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <Toggle
                      id="bindAccessTokenToCertificate"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                </Field>
              )}
            />
            <TrustedIpsField
              control={control}
              name="accessTokenTrustedIps"
              label="访问令牌可信 IP"
              isAllowed={Boolean(subscription?.ipAllowlisting)}
              onUpgradeRequired={() =>
                handlePopUpOpen("upgradePlan", { featureName: "IP allowlisting" })
              }
              tooltip="允许使用访问令牌的 IP 或 CIDR 范围。默认情况下，每个令牌都会分配 0.0.0.0/0，允许从任何网络地址使用。"
            />
          </FieldGroup>
        </TabsContent>
      </Tabs>
    </form>
  );
};

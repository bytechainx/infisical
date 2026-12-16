import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HelpCircleIcon, InfoIcon } from "lucide-react";
import { z } from "zod";

import {
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  TextArea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { GatewayPicker } from "@app/components/v3/platform/GatewayPicker/GatewayPicker";
import { useOrganization } from "@app/context";
import { useScopeVariant } from "@app/hooks";

import {
  NETWORKING_AUTH_METHOD_OPTIONS,
  NetworkingAuthMethod,
  NetworkingAuthMethodLabel
} from "./NetworkingAuthMethodLabel";

const GCP_AUTH_TYPE_OPTIONS = [
  { value: "gce" as const, label: "GCP ID Token 认证（推荐）" },
  { value: "iam" as const, label: "GCP IAM 认证" }
];

const REVIEW_MODE_OPTIONS = [
  { value: "gateway" as const, label: "网关作为审核者" },
  { value: "api" as const, label: "手动令牌审核者 JWT (API)" }
];

const schema = z
  .object({
    method: z.enum(["aws", "gcp", "kubernetes", "token"]),
    allowedPrincipalArns: z.string(),
    allowedAccountIds: z.string(),
    gcpAuthType: z.enum(["gce", "iam"]),
    allowedServiceAccounts: z.string(),
    allowedProjects: z.string(),
    allowedZones: z.string(),
    kubernetesHost: z.string(),
    caCertificate: z.string(),
    tokenReviewerJwt: z.string(),
    allowedNamespaces: z.string(),
    allowedNames: z.string(),
    allowedAudience: z.string(),
    verifyTlsCertificate: z.boolean(),
    // "gateway" hands the review to the proxying gateway's own service account, which needs no
    // host and no reviewer token but requires that gateway to run as a pod in the cluster.
    tokenReviewMode: z.enum(["api", "gateway"]),
    // Empty string means "no proxy": review straight from Infisical. Only one may be set.
    gatewayId: z.string(),
    gatewayPoolId: z.string(),
    // True once Reset is clicked, which swaps the stored token for an editable field. Saving with
    // that field empty is what removes the token, since a never-returned value cannot be blanked.
    resetTokenReviewerJwt: z.boolean()
  })
  .superRefine((data, ctx) => {
    if (
      data.method === "aws" &&
      !data.allowedPrincipalArns.trim() &&
      !data.allowedAccountIds.trim()
    ) {
      const message = "At least one of allowed principal ARNs or allowed account IDs must be set";
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allowedPrincipalArns"],
        message
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allowedAccountIds"],
        message
      });
    }

    if (data.method === "gcp") {
      // Projects are not offered on the iam type, so only the service account can satisfy it there.
      const isIam = data.gcpAuthType === "iam";
      if (!data.allowedServiceAccounts.trim() && (isIam || !data.allowedProjects.trim())) {
        const message = isIam
          ? "Allowed service account emails must be set"
          : "At least one of allowed service account emails or allowed projects must be set";
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allowedServiceAccounts"],
          message
        });
        if (!isIam) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["allowedProjects"],
            message
          });
        }
      }
    }

    if (data.method === "kubernetes") {
      const isGatewayReviewer = data.tokenReviewMode === "gateway";
      if (!isGatewayReviewer && !data.kubernetesHost.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["kubernetesHost"],
          message: "Kubernetes host is required"
        });
      }
      if (isGatewayReviewer && !data.gatewayId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gatewayId"],
          message: "Select a specific gateway to perform the review; a pool cannot"
        });
      }
      if (!data.allowedNamespaces.trim() && !data.allowedNames.trim()) {
        const message =
          "At least one of allowed namespaces or allowed service account names must be set";
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allowedNamespaces"],
          message
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["allowedNames"],
          message
        });
      }
    }
  });

export type NetworkingAuthMethodFormData = z.infer<typeof schema>;

type FormData = NetworkingAuthMethodFormData;

const toTokenReviewerJwtInput = (form: FormData) => {
  if (form.tokenReviewerJwt.trim()) return form.tokenReviewerJwt;
  return form.resetTokenReviewerJwt ? "" : undefined;
};

export const toNetworkingAuthMethodInput = (form: FormData) => {
  if (form.method === "aws") {
    return {
      method: "aws" as const,
      allowedPrincipalArns: form.allowedPrincipalArns,
      allowedAccountIds: form.allowedAccountIds
    };
  }

  if (form.method === "gcp") {
    // Hidden on the iam type, so a leftover gce value must not be submitted.
    const isIam = form.gcpAuthType === "iam";
    return {
      method: "gcp" as const,
      type: form.gcpAuthType,
      allowedServiceAccounts: form.allowedServiceAccounts,
      allowedProjects: isIam ? "" : form.allowedProjects,
      allowedZones: isIam ? "" : form.allowedZones
    };
  }

  if (form.method === "kubernetes") {
    const isGatewayReviewer = form.tokenReviewMode === "gateway";
    return {
      method: "kubernetes" as const,
      // The gateway resolves its own API server, so sending a host would be meaningless.
      kubernetesHost: isGatewayReviewer ? undefined : form.kubernetesHost,
      tokenReviewMode: form.tokenReviewMode,
      gatewayId: form.gatewayId || null,
      gatewayPoolId: form.gatewayPoolId || null,
      caCertificate: form.caCertificate,
      // Write-only: undefined keeps the stored value, empty string removes it.
      tokenReviewerJwt: toTokenReviewerJwtInput(form),
      allowedNamespaces: form.allowedNamespaces,
      allowedNames: form.allowedNames,
      allowedAudience: form.allowedAudience,
      verifyTlsCertificate: form.verifyTlsCertificate
    };
  }

  return { method: "token" as const };
};

type AuthMethod =
  | {
      method: "aws";
      config: {
        allowedPrincipalArns: string;
        allowedAccountIds: string;
      };
    }
  | {
      method: "gcp";
      config: {
        type: "gce" | "iam";
        allowedServiceAccounts: string;
        allowedProjects: string;
        allowedZones: string;
      };
    }
  | {
      method: "kubernetes";
      config: {
        kubernetesHost: string;
        allowedNamespaces: string;
        allowedNames: string;
        allowedAudience: string;
        verifyTlsCertificate: boolean;
        caCertificate: string;
        hasTokenReviewerJwt: boolean;
        tokenReviewMode: string;
        gatewayId: string | null;
        gatewayPoolId: string | null;
      };
    }
  | {
      method: "token";
      config?: unknown;
    };

type Props = {
  currentMethod: AuthMethod;
  isDisabled?: boolean;
  isPending: boolean;
  // Kubernetes auth is gateway-only, since only gateways run inside the cluster.
  availableMethods?: NetworkingAuthMethod[];
  // Excluded from the proxy picker: a gateway cannot review its own token.
  currentGatewayId?: string;
  onUpdate: (authMethod: FormData) => Promise<boolean>;
};

export const NetworkingAuthMethodForm = ({
  currentMethod,
  isDisabled = false,
  isPending,
  availableMethods = ["token", "aws"],
  currentGatewayId,
  onUpdate
}: Props) => {
  const scopeVariant = useScopeVariant();
  const { isSubOrganization, currentOrg } = useOrganization();
  const initialMethod: NetworkingAuthMethod = currentMethod.method;
  const initialAws = currentMethod.method === "aws" ? currentMethod.config : undefined;
  const initialGcp = currentMethod.method === "gcp" ? currentMethod.config : undefined;
  const initialKubernetes =
    currentMethod.method === "kubernetes" ? currentMethod.config : undefined;
  const methodOptions = NETWORKING_AUTH_METHOD_OPTIONS.filter(({ value }) =>
    availableMethods.includes(value)
  );
  const defaultValues: FormData = {
    method: initialMethod,
    allowedPrincipalArns: initialAws?.allowedPrincipalArns ?? "",
    allowedAccountIds: initialAws?.allowedAccountIds ?? "",
    gcpAuthType: initialGcp?.type ?? "gce",
    allowedServiceAccounts: initialGcp?.allowedServiceAccounts ?? "",
    allowedProjects: initialGcp?.allowedProjects ?? "",
    allowedZones: initialGcp?.allowedZones ?? "",
    kubernetesHost: initialKubernetes?.kubernetesHost ?? "",
    caCertificate: initialKubernetes?.caCertificate ?? "",
    tokenReviewerJwt: "",
    allowedNamespaces: initialKubernetes?.allowedNamespaces ?? "",
    allowedNames: initialKubernetes?.allowedNames ?? "",
    allowedAudience: initialKubernetes?.allowedAudience ?? "",
    verifyTlsCertificate: initialKubernetes?.verifyTlsCertificate ?? true,
    tokenReviewMode: initialKubernetes?.tokenReviewMode === "gateway" ? "gateway" : "api",
    gatewayId: initialKubernetes?.gatewayId ?? "",
    gatewayPoolId: initialKubernetes?.gatewayPoolId ?? "",
    resetTokenReviewerJwt: false
  };

  const {
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    trigger,
    formState: { isSubmitting, isDirty, isSubmitted }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues
  });

  useEffect(() => {
    reset(defaultValues);
    // The individual method values below are the server-backed reset boundary.
  }, [
    currentMethod.method,
    initialAws?.allowedPrincipalArns,
    initialAws?.allowedAccountIds,
    initialGcp?.type,
    initialGcp?.allowedServiceAccounts,
    initialGcp?.allowedProjects,
    initialGcp?.allowedZones,
    initialKubernetes?.kubernetesHost,
    initialKubernetes?.allowedNamespaces,
    initialKubernetes?.allowedNames,
    initialKubernetes?.allowedAudience,
    initialKubernetes?.verifyTlsCertificate,
    initialKubernetes?.caCertificate,
    initialKubernetes?.tokenReviewMode,
    initialKubernetes?.gatewayId,
    initialKubernetes?.gatewayPoolId,
    reset
  ]);

  const method = watch("method");
  const isSaving = isSubmitting || isPending;
  const verifyTlsCertificate = watch("verifyTlsCertificate");
  const gcpAuthType = watch("gcpAuthType");
  const tokenReviewMode = watch("tokenReviewMode");
  const gatewayId = watch("gatewayId");
  const gatewayPoolId = watch("gatewayPoolId");
  const isProxied = Boolean(gatewayId || gatewayPoolId);
  const isGatewayReviewer = tokenReviewMode === "gateway";
  // Under the org's pool requirement the backend only accepts a new individual gateway as the
  // reviewer, since a pool can't perform the review. A gateway the config already had in API mode is
  // kept as-is; one saved as the reviewer was only allowed for that mode, so it stays in it.
  const isPoolRequired = Boolean(currentOrg?.requireGatewayPools);
  const isKeptApiGateway =
    gatewayId === initialKubernetes?.gatewayId && initialKubernetes?.tokenReviewMode !== "gateway";
  const mustUseGatewayReviewer = isPoolRequired && Boolean(gatewayId) && !isKeptApiGateway;
  const reviewModeOptions = REVIEW_MODE_OPTIONS.map((option) => ({
    ...option,
    isDisabled: option.value === "api" && mustUseGatewayReviewer
  }));
  const isTokenReviewerJwtConfigured =
    Boolean(initialKubernetes?.hasTokenReviewerJwt) && !watch("resetTokenReviewerJwt");

  const submit = async (form: FormData) => {
    if (await onUpdate(form)) {
      // Drop the reviewer token from form state so a saved one collapses back to "Configured"
      // instead of leaving the value on screen.
      reset({ ...form, tokenReviewerJwt: "", resetTokenReviewerJwt: false });
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-3">
      <Controller
        control={control}
        name="method"
        render={({ field }) => {
          const selected =
            methodOptions.find((option) => option.value === field.value) ?? methodOptions[0];

          return (
            <Combobox
              aria-label="认证方式"
              value={selected}
              onValueChange={(option) => field.onChange(option.value)}
              options={methodOptions}
              isClearable={false}
              isDisabled={isDisabled || isSaving}
              getOptionLabel={(option) => option.label}
              getOptionValue={(option) => option.value}
              renderOption={(option) => (
                <NetworkingAuthMethodLabel method={option.value} label={option.label} />
              )}
              renderValue={(option) => (
                <NetworkingAuthMethodLabel method={option.value} label={option.label} />
              )}
            />
          );
        }}
      />

      {method === "aws" && (
        <>
          <Controller
            control={control}
            name="allowedPrincipalArns"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>允许的主体 ARN</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="arn:aws:iam::123456789012:role/MyRoleName, ..."
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="allowedAccountIds"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel>允许的账户 ID</FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="123456789012, ..."
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
        </>
      )}

      {method === "gcp" && (
        <>
          <Controller
            control={control}
            name="gcpAuthType"
            render={({ field }) => (
              <Field>
                <FieldLabel
                  htmlFor="networking-gcp-auth-type"
                  className="inline-flex items-center gap-1.5"
                >
                  类型
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      GCP ID 令牌认证从实例元数据服务器读取身份令牌，适用于 Compute Engine 虚拟机和 GKE 工作负载身份。GCP IAM 认证通过 IAM Credentials API 为 Compute Engine 以外的主机签发令牌。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Combobox
                    id="networking-gcp-auth-type"
                    value={
                      GCP_AUTH_TYPE_OPTIONS.find((option) => option.value === field.value) ?? null
                    }
                    onValueChange={(option) => field.onChange(option.value)}
                    options={GCP_AUTH_TYPE_OPTIONS}
                    isDisabled={isDisabled || isSaving}
                    isClearable={false}
                    getOptionLabel={(option) => option.label}
                    getOptionValue={(option) => option.value}
                  />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="allowedServiceAccounts"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel className="inline-flex items-center gap-1.5">
                  允许的服务账户电子邮件（可选）
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      以逗号分隔的服务账户邮箱列表。当令牌中的服务账户与其中之一匹配时，登录请求即被接受。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="test@project.iam.gserviceaccount.com, 12345-compute@developer.gserviceaccount.com"
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          {gcpAuthType === "gce" && (
            <>
              <Controller
                control={control}
                name="allowedProjects"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel className="inline-flex items-center gap-1.5">
                      允许的项目（可选）
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          以逗号分隔的 GCP 项目 ID 列表，这些项目中的 Compute Engine 实例可以此网关身份进行认证。项目内的所有实例都会被信任，因此建议尽可能优先使用服务账户。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <FieldContent>
                      <Input
                        {...field}
                        disabled={isDisabled || isSaving}
                        isError={Boolean(error)}
                        placeholder="my-gcp-project, ..."
                      />
                      <FieldError errors={[error]} />
                    </FieldContent>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="allowedZones"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel className="inline-flex items-center gap-1.5">
                      允许的区域（可选）
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          以逗号分隔的 GCP 可用区列表，这些可用区中的 Compute Engine 实例可以此网关身份进行认证。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <FieldContent>
                      <Input
                        {...field}
                        disabled={isDisabled || isSaving}
                        isError={Boolean(error)}
                        placeholder="us-west2-a, us-central1-a, ..."
                      />
                      <FieldError errors={[error]} />
                    </FieldContent>
                  </Field>
                )}
              />
            </>
          )}
          <p className="text-xs text-muted">
            {gcpAuthType === "gce"
              ? "必须至少设置允许的服务账户邮箱或允许的项目之一。"
              : "必须设置允许的服务账户邮箱。"}
          </p>
        </>
      )}

      {method === "kubernetes" && (
        <>
          <Controller
            control={control}
            name="gatewayId"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel className="inline-flex items-center gap-1.5">
                  网关（可选）
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      对于 Infisical 无法访问其 API 服务器的集群，通过现有网关路由 TokenReview。由于网关无法为自身担保，该网关必须是另一个已注册并已连接的网关。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <GatewayPicker
                    value={{ gatewayId: field.value || null, gatewayPoolId: gatewayPoolId || null }}
                    onChange={(next) => {
                      setValue("gatewayId", next.gatewayId ?? "", { shouldDirty: true });
                      setValue("gatewayPoolId", next.gatewayPoolId ?? "", { shouldDirty: true });
                      // Without a proxy there is nobody to hand the review to.
                      if (!next.gatewayId && !next.gatewayPoolId) {
                        setValue("tokenReviewMode", "api", { shouldDirty: true });
                      }
                      if (
                        isPoolRequired &&
                        next.gatewayId &&
                        next.gatewayId !== initialKubernetes?.gatewayId
                      ) {
                        setValue("tokenReviewMode", "gateway", { shouldDirty: true });
                      }
                      // A pool can't perform the review, so Gateway as Reviewer never applies to one.
                      if (next.gatewayPoolId) {
                        setValue("tokenReviewMode", "api", { shouldDirty: true });
                      }
                      // Clears a stale review-mode error from an earlier submit.
                      if (isSubmitted) trigger("gatewayId");
                    }}
                    isDisabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    excludeGatewayId={currentGatewayId}
                    allowIndividualGateways
                  />
                  {isPoolRequired && (
                    <FieldDescription>
                      您的组织要求使用网关池。您仍可在此选择单个网关，但仅限将网关作为审核者，因为网关池无法执行审核。
                    </FieldDescription>
                  )}
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          {isProxied && (
            <Controller
              control={control}
              name="tokenReviewMode"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel
                    htmlFor="networking-token-review-mode"
                    className="inline-flex items-center gap-1.5"
                  >
                    审核模式
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        执行 TokenReview 的主体。“以网关作为审核者”将由网关使用其自身的服务账户执行，无需主机或审核者令牌，但要求网关作为 Pod 在集群中运行。“手动 Token Reviewer JWT”则由 Infisical 通过网关隧道连接至下方主机执行。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <FieldContent>
                    <Combobox
                      id="networking-token-review-mode"
                      value={
                        reviewModeOptions.find((option) => option.value === field.value) ?? null
                      }
                      onValueChange={(option) => field.onChange(option.value)}
                      options={reviewModeOptions}
                      isOptionDisabled={(option) => option.isDisabled}
                      isDisabled={isDisabled || isSaving}
                      isClearable={false}
                      getOptionLabel={(option) => option.label}
                      getOptionValue={(option) => option.value}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
          )}
          {!isGatewayReviewer && (
            <Controller
              control={control}
              name="kubernetesHost"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="k8s-host" className="inline-flex items-center gap-1.5">
                    Kubernetes 主机 / 基础 Kubernetes API URL
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        <div className="flex flex-col gap-1">
                          <p>
                            Kubernetes API 服务器的主机字符串、host:port 对或根 URL。通常可通过运行 'kubectl cluster-info' 获取
                          </p>
                          <p>
                            必须可从 Infisical 访问，Infisical 会在每次登录时检查该令牌。
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      id="k8s-host"
                      autoComplete="off"
                      disabled={isDisabled || isSaving}
                      isError={Boolean(error)}
                      placeholder="https://my-example-k8s-api-host.com"
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
          )}
          <Controller
            control={control}
            name="allowedNamespaces"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel
                  htmlFor="k8s-allowed-namespaces"
                  className="inline-flex items-center gap-1.5"
                >
                  允许的命名空间
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      <div className="flex flex-col gap-1">
                        <p>
                          以逗号分隔的可信命名空间列表，服务账户必须属于这些命名空间才能以此网关身份进行认证。
                        </p>
                        <p>
                          支持通配符模式。请使用 <span className="font-mono">*</span>{" "}
                          以显式允许全部。
                        </p>
                        <p className="text-sm">
                          示例： <span className="font-mono">dev-*</span>,{" "}
                          <span className="font-mono">staging-*</span>
                        </p>
                        <p>
                          允许的命名空间或服务账户名称至少需要填写一项。
                        </p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    id="k8s-allowed-namespaces"
                    autoComplete="off"
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="namespaceA, namespaceB, dev-*"
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="allowedNames"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel
                  htmlFor="k8s-allowed-names"
                  className="inline-flex items-center gap-1.5"
                >
                  允许的服务账户名称
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      <div className="flex flex-col gap-1">
                        <p>
                          以逗号分隔的可信服务账户名称列表，允许这些服务账户以此网关身份进行认证。
                        </p>
                        <p>
                          支持通配符模式。请使用 <span className="font-mono">*</span>{" "}
                          以显式允许全部。
                        </p>
                        <p className="text-sm">
                          示例： <span className="font-mono">dev-*</span>,{" "}
                          <span className="font-mono">app-*-prod</span>
                        </p>
                        <p>
                          允许的命名空间或服务账户名称至少需要填写一项。
                        </p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    id="k8s-allowed-names"
                    autoComplete="off"
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="service-account-1-name, sa-*, app-*-prod"
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="allowedAudience"
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel
                  htmlFor="k8s-allowed-audience"
                  className="inline-flex items-center gap-1.5"
                >
                  允许的受众（可选）
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      服务账户 JWT 令牌向 Infisical 进行身份验证时必须包含的可选受众声明。留空则允许任何受众声明。
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                <FieldContent>
                  <Input
                    {...field}
                    id="k8s-allowed-audience"
                    disabled={isDisabled || isSaving}
                    isError={Boolean(error)}
                    placeholder="https://kubernetes.default.svc"
                  />
                  <FieldError errors={[error]} />
                </FieldContent>
              </Field>
            )}
          />
          {!isGatewayReviewer && (
            <>
              <Controller
                control={control}
                name="verifyTlsCertificate"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <div className="flex items-center gap-2">
                      <Toggle
                        id="gateway-k8s-verify-tls"
                        variant={scopeVariant}
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isDisabled || isSaving}
                      />
                      <FieldLabel
                        htmlFor="gateway-k8s-verify-tls"
                        className="mb-0 inline-flex items-center gap-1.5"
                      >
                        验证 TLS 证书
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <HelpCircleIcon className="size-3.5 text-muted" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md">
                            <div className="flex flex-col gap-2">
                              <p>
                                启用后，Infisical 将使用下方的 CA 证书校验 Kubernetes API 服务器的 TLS 证书。
                              </p>
                              <p>
                                提供下方的 CA 证书时，将使用该证书校验服务器；未提供时将使用系统信任库，由于集群 CA 不在其中，校验将会失败。仅在测试时关闭此选项。
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </FieldLabel>
                    </div>
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />
              {verifyTlsCertificate && (
                <Controller
                  control={control}
                  name="caCertificate"
                  render={({ field, fieldState: { error } }) => (
                    <Field>
                      <FieldLabel
                        htmlFor="k8s-ca-cert"
                        className="inline-flex items-center gap-1.5"
                      >
                        CA 证书（可选）
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoIcon className="size-3.5 text-muted" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md">
                            用于颁发 Kubernetes API 服务器 TLS 证书的 PEM 编码 CA 证书。当服务器使用的证书不被系统信任库识别时（集群 CA 通常如此），需要提供此证书。
                          </TooltipContent>
                        </Tooltip>
                      </FieldLabel>
                      <FieldContent>
                        <TextArea
                          {...field}
                          id="k8s-ca-cert"
                          disabled={isDisabled || isSaving}
                          isError={Boolean(error)}
                          rows={3}
                          className="font-mono text-xs"
                          placeholder="-----BEGIN CERTIFICATE----- ..."
                        />
                        <FieldError errors={[error]} />
                      </FieldContent>
                    </Field>
                  )}
                />
              )}
              <Controller
                control={control}
                name="tokenReviewerJwt"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel
                      htmlFor="k8s-token-reviewer"
                      className="inline-flex items-center gap-1.5"
                    >
                      令牌审核者 JWT（可选）
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">
                          用于访问 Kubernetes TokenReview API 的可选 JWT 令牌。如果提供，身份验证期间将使用此长期令牌验证服务账号令牌；如果省略，则改用网关自身的 JWT，这要求网关拥有 system:auth-delegator ClusterRole 绑定。已存储的令牌不会再次显示，因此只能通过“重置”来替换或移除。更改 Kubernetes 主机时也必须先重置，因为已存储的令牌绝不会发送至其他主机。
                        </TooltipContent>
                      </Tooltip>
                    </FieldLabel>
                    <FieldContent>
                      {isTokenReviewerJwtConfigured ? (
                        <div className="flex items-center gap-2">
                          <Input id="k8s-token-reviewer" value="Configured" disabled />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isDisabled={isDisabled || isSaving}
                            onClick={() =>
                              setValue("resetTokenReviewerJwt", true, { shouldDirty: true })
                            }
                          >
                            重置
                          </Button>
                        </div>
                      ) : (
                        <TextArea
                          {...field}
                          id="k8s-token-reviewer"
                          disabled={isDisabled || isSaving}
                          isError={Boolean(error)}
                          rows={2}
                          className="font-mono text-xs"
                          placeholder="eyJhbGciOiJSUzI1NiIs..."
                        />
                      )}
                      <FieldError errors={[error]} />
                    </FieldContent>
                  </Field>
                )}
              />
            </>
          )}
        </>
      )}

      {isDirty && (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            isDisabled={isSaving}
            onClick={() => reset()}
          >
            取消
          </Button>
          <Button
            type="submit"
            size="sm"
            variant={isSubOrganization ? "sub-org" : "org"}
            isPending={isSaving}
            isDisabled={isDisabled || isSaving}
          >
            更新
          </Button>
        </div>
      )}
    </form>
  );
};

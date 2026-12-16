import ms from "ms";
import { z } from "zod";

import {
  DynamicSecretProviders,
  TUpdateDynamicSecretDTO
} from "@app/hooks/api/dynamicSecret/types";

import {
  TCreateDynamicSecretProviderDTO,
  TCreateDynamicSecretProviderFormContext,
  TDynamicSecretProviderFormMode,
  TDynamicSecretProviderFormValues,
  TEditDynamicSecretProviderFormContext
} from "../types";

export const IBM_API_CONNECT_CUSTOM_RENDERER_REASONS = [
  "permission-aware-fields",
  "remote-options"
] as const;

const validateIbmTtl = (value: string, context: z.RefinementCtx) => {
  if (!value) return;
  const milliseconds = ms(value);
  if (milliseconds === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid TTL format" });
    return;
  }
  if (milliseconds < 1000) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "TTL must be a greater than 1 second"
    });
  }
};

export const ibmApiConnectCreateInputsSchema = z.object({
  clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
  clientSecret: z.string().trim().min(1, "客户端密钥为必填项"),
  instanceUrl: z.string().url("必须是有效的 URL").trim().min(1, "实例 URL 为必填项"),
  apiKey: z.string().trim().min(1, "API 密钥为必填项"),
  orgId: z.string().trim().min(1, "组织为必填项"),
  catalogId: z.string().trim().min(1, "目录为必填项"),
  consumerOrgId: z.string().trim().min(1, "使用方组织为必填项"),
  appId: z.string().trim().min(1, "应用为必填项"),
  gatewayId: z.string().optional(),
  gatewayPoolId: z.string().optional()
});
export const ibmApiConnectEditInputsSchema = ibmApiConnectCreateInputsSchema.extend({
  gatewayId: z.string().optional().nullable(),
  gatewayPoolId: z.string().optional().nullable()
});

export type TIbmApiConnectCreateFormInputs = z.input<typeof ibmApiConnectCreateInputsSchema>;
export type TIbmApiConnectEditFormInputs = z.input<typeof ibmApiConnectEditInputsSchema>;
export type TIbmApiConnectCreateFormValues =
  TDynamicSecretProviderFormValues<TIbmApiConnectCreateFormInputs>;
export type TIbmApiConnectEditFormValues =
  TDynamicSecretProviderFormValues<TIbmApiConnectEditFormInputs>;
export type TIbmApiConnectFormValues = TIbmApiConnectEditFormValues;

export const normalizeIbmApiConnectGatewayValueForMode = (
  mode: TDynamicSecretProviderFormMode,
  value: string | null
) => (mode === "create" ? (value ?? undefined) : value);

const ibmBaseSchema = {
  name: z.string().refine((value) => value.toLowerCase() === value, "必须为小写"),
  defaultTTL: z.string().superRefine(validateIbmTtl),
  maxTTL: z
    .string()
    .optional()
    .superRefine((value, context) => value && validateIbmTtl(value, context)),
  usernameTemplate: z.string().nullable().optional()
};

export const ibmApiConnectCreateFormSchema = z
  .object({
    ...ibmBaseSchema,
    environment: z.object({ name: z.string(), slug: z.string() }),
    inputs: ibmApiConnectCreateInputsSchema
  })
  .refine((value) => !value.maxTTL || ms(value.maxTTL)! >= ms(value.defaultTTL)!, {
    path: ["maxTTL"],
    message: "最大 TTL 必须大于或等于默认 TTL"
  }) as z.ZodType<TIbmApiConnectCreateFormValues>;

export const ibmApiConnectEditFormSchema = z
  .object({
    ...ibmBaseSchema,
    environment: z.object({ name: z.string(), slug: z.string() }).optional(),
    inputs: ibmApiConnectEditInputsSchema
  })
  .refine((value) => !value.maxTTL || ms(value.maxTTL)! >= ms(value.defaultTTL)!, {
    path: ["maxTTL"],
    message: "最大 TTL 必须大于或等于默认 TTL"
  }) as z.ZodType<TIbmApiConnectEditFormValues>;

export const getIbmApiConnectCreateDefaultValues = (
  context: TCreateDynamicSecretProviderFormContext
): TIbmApiConnectCreateFormValues => ({
  name: "",
  defaultTTL: "1h",
  maxTTL: "24h",
  environment: context.isSingleEnvironmentMode ? context.environments[0] : undefined,
  inputs: {
    clientId: "",
    clientSecret: "",
    instanceUrl: "",
    apiKey: "",
    orgId: "",
    catalogId: "",
    consumerOrgId: "",
    appId: ""
  }
});

export const getIbmApiConnectEditDefaultValues = (
  context: TEditDynamicSecretProviderFormContext
): TIbmApiConnectEditFormValues => ({
  name: context.dynamicSecret.name,
  defaultTTL: context.dynamicSecret.defaultTTL,
  maxTTL: context.dynamicSecret.maxTTL,
  inputs: { ...(context.dynamicSecret.inputs as TIbmApiConnectEditFormInputs) }
});

export const getIbmApiConnectCreatePayload = (
  values: TIbmApiConnectCreateFormValues,
  context: TCreateDynamicSecretProviderFormContext
): TCreateDynamicSecretProviderDTO<DynamicSecretProviders.IbmApiConnect> => ({
  provider: {
    type: DynamicSecretProviders.IbmApiConnect,
    inputs: ibmApiConnectCreateInputsSchema.parse(values.inputs)
  },
  maxTTL: values.maxTTL ?? undefined,
  name: values.name,
  path: context.secretPath,
  defaultTTL: values.defaultTTL,
  projectSlug: context.projectSlug,
  environmentSlug: values.environment?.slug ?? ""
});

export const getIbmApiConnectEditPayload = (
  values: TIbmApiConnectEditFormValues,
  context: TEditDynamicSecretProviderFormContext
): TUpdateDynamicSecretDTO => ({
  name: context.dynamicSecret.name,
  path: context.secretPath,
  projectSlug: context.projectSlug,
  environmentSlug: context.environment,
  data: {
    maxTTL: values.maxTTL || undefined,
    defaultTTL: values.defaultTTL,
    inputs: ibmApiConnectEditInputsSchema.parse(values.inputs),
    newName: values.name === context.dynamicSecret.name ? undefined : values.name
  }
});

import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  HelpCircleIcon,
  InfoIcon,
  PlusIcon,
  TriangleAlertIcon,
  UserRoundCheckIcon,
  UsersRoundIcon,
  XIcon
} from "lucide-react";
import ms from "ms";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  IconButton,
  Input,
  RadioGroup,
  RadioGroupItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization, useOrgPermission, useSubscription } from "@app/context";
import {
  OrgPermissionMachineIdentityAuthTemplateActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { getObjectFromSeconds } from "@app/helpers/datetime";
import {
  accessTokenTtlSchema,
  DEFAULT_TRUSTED_IPS,
  mapTrustedIpsFromServer,
  superRefineAccessTokenTtl,
  trustedIpsSchema
} from "@app/helpers/identityAuthSchemas";
import { useRouteProjectId, useScopeVariant } from "@app/hooks";
import {
  MachineIdentityAuthMethod,
  useAddIdentityLdapAuth,
  useGetIdentityLdapAuth,
  useUpdateIdentityLdapAuth
} from "@app/hooks/api";
import { useGetAvailableTemplates } from "@app/hooks/api/identityAuthTemplates/queries";
import { UsePopUpState } from "@app/hooks/usePopUp";

import { LOCKOUT_DEFAULT_VALUES } from "./lockout/constants";
import { LockoutTab } from "./lockout/LockoutTab";
import { superRefineLockout } from "./lockout/super-refine";
import { AccessTokenNumUsesLimitField } from "./shared/AccessTokenNumUsesLimitField";
import { AccessTokenTtlFields } from "./shared/AccessTokenTtlFields";
import { TrustedIpsField } from "./shared/TrustedIpsField";
import { IDENTITY_AUTH_FORM_ID, IdentityFormTab } from "./types";

const normalizeUrl = (value?: string) => value?.trim() ?? "";

const buildSchema = (maxAccessTokenTTL: number, isUpdate: boolean, currentUrl?: string) =>
  z
    .object({
      scope: z.enum(["template", "custom"]),
      templateId: z.string().optional(),
      url: z.string().optional(),
      bindDN: z.string().optional(),
      bindPass: z.string().optional(),
      searchBase: z.string().optional(),
      searchFilter: z.string(), // defaults to (uid={{username}})
      ldapCaCertificate: z
        .string()
        .optional()
        .transform((val) => val || undefined),
      userAccess: z.enum(["restricted", "all"]),
      allowedFields: z
        .object({
          key: z.string().trim(),
          value: z
            .string()
            .trim()
            .transform((val) => val.replace(/\s/g, ""))
        })
        .array()
        .optional(),

      accessTokenTTL: accessTokenTtlSchema(maxAccessTokenTTL, "Access Token TTL"),
      accessTokenMaxTTL: accessTokenTtlSchema(maxAccessTokenTTL, "Access Token Max TTL"),
      accessTokenNumUsesLimit: z.string(),
      accessTokenTrustedIps: trustedIpsSchema,

      lockoutEnabled: z.boolean().default(true),
      lockoutThreshold: z
        .string()
        .refine(
          (value) => Number(value) <= 30 && Number(value) >= 1,
          "锁定阈值必须在 1 到 30 之间"
        ),
      lockoutDurationValue: z.string(),
      lockoutDurationUnit: z.enum(["s", "m", "h", "d"], {
        invalid_type_error: "Please select a valid time unit"
      }),
      lockoutCounterResetValue: z.string(),
      lockoutCounterResetUnit: z.enum(["s", "m", "h"], {
        invalid_type_error: "Please select a valid time unit"
      })
    })
    .required()
    .superRefine((data, ctx) => {
      superRefineLockout(data, ctx);

      if (data.userAccess === "restricted") {
        if (!data.allowedFields || data.allowedFields.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Add at least one required attribute, or allow any directory user",
            path: ["allowedFields"]
          });
        }

        data.allowedFields?.forEach((field, index) => {
          if (!field.key) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Attribute key is required",
              path: ["allowedFields", index, "key"]
            });
          }
          if (!field.value) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Attribute value is required",
              path: ["allowedFields", index, "value"]
            });
          }
        });
      }

      // Validation based on scope
      if (data.scope === "template") {
        if (!data.templateId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Template is required when using template scope",
            path: ["templateId"]
          });
        }
        return;
      }

      if (data.scope === "custom") {
        if (!data.url) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "LDAP URL is required when using custom scope",
            path: ["url"]
          });
        }
        if (!data.bindDN) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Bind DN is required when using custom scope",
            path: ["bindDN"]
          });
        }
        if (!data.bindPass && (!isUpdate || normalizeUrl(data.url) !== normalizeUrl(currentUrl))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: isUpdate
              ? "Bind Pass is required when the LDAP URL changes"
              : "Bind Pass is required when using custom scope",
            path: ["bindPass"]
          });
        }
        if (!data.searchBase) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Search Base is required when using custom scope",
            path: ["searchBase"]
          });
        }
      }
    })
    .superRefine(superRefineAccessTokenTtl);

export type FormData = z.infer<ReturnType<typeof buildSchema>>;

type ConfigurationOption = {
  group: "Configuration" | "Templates";
  label: string;
  value: string;
};

type Props = {
  handlePopUpOpen: (
    popUpName: keyof UsePopUpState<["upgradePlan"]>,
    data?: { isEnterpriseFeature?: boolean; featureName?: string }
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

export const IdentityLdapAuthForm = ({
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
  const { mutateAsync: addMutateAsync } = useAddIdentityLdapAuth();
  const { mutateAsync: updateMutateAsync } = useUpdateIdentityLdapAuth();
  const [tabValue, setTabValue] = useState<IdentityFormTab>(IdentityFormTab.Configuration);
  const { permission } = useOrgPermission();

  const canAttachTemplates = permission.can(
    OrgPermissionMachineIdentityAuthTemplateActions.AttachTemplates,
    OrgPermissionSubjects.MachineIdentityAuthTemplate
  );

  const { data: templates, isLoading: isTemplatesLoading } = useGetAvailableTemplates(
    MachineIdentityAuthMethod.LDAP,
    { enabled: canAttachTemplates && Boolean(subscription?.machineIdentityAuthTemplates) }
  );

  const { data } = useGetIdentityLdapAuth(identityId ?? "", {
    enabled: isUpdate
  });

  const resolver = useMemo(
    () => zodResolver(buildSchema(maxAccessTokenTTL, Boolean(isUpdate), data?.url)),
    [maxAccessTokenTTL, isUpdate, data?.url]
  );

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    clearErrors,
    trigger,
    formState: { errors, isSubmitting }
  } = useForm<FormData>({
    resolver,
    defaultValues: {
      scope: "custom",
      templateId: "",
      url: "",
      bindDN: "",
      bindPass: "",
      searchBase: "",
      searchFilter: "(uid={{username}})",
      userAccess: "restricted",
      allowedFields: [{ key: "", value: "" }],
      accessTokenTTL: "2592000",
      accessTokenMaxTTL: "2592000",
      accessTokenNumUsesLimit: "",
      accessTokenTrustedIps: DEFAULT_TRUSTED_IPS,
      ...LOCKOUT_DEFAULT_VALUES
    }
  });

  const scope = watch("scope");
  const templateId = watch("templateId");
  const urlValue = watch("url");
  const hasUrlChanged = Boolean(
    isUpdate &&
    scope !== "template" &&
    data?.url &&
    normalizeUrl(urlValue) !== normalizeUrl(data.url)
  );

  const configurationOptions = useMemo<ConfigurationOption[]>(
    () => [
      {
        group: "Configuration",
        label: "自定义配置",
        value: "custom"
      },
      ...(templates ?? []).map((template) => ({
        group: "Templates" as const,
        label: template.name,
        value: template.id
      }))
    ],
    [templates]
  );

  const selectedConfiguration = configurationOptions.find(
    ({ value }) => value === (scope === "template" ? templateId : "custom")
  );

  const lockoutEnabledWatch = watch("lockoutEnabled");
  const lockoutThresholdWatch = watch("lockoutThreshold");
  const lockoutDurationValueWatch = watch("lockoutDurationValue");
  const lockoutDurationUnitWatch = watch("lockoutDurationUnit");
  const lockoutCounterResetValueWatch = watch("lockoutCounterResetValue");
  const lockoutCounterResetUnitWatch = watch("lockoutCounterResetUnit");

  const {
    fields: allowedFieldsFields,
    append: appendAllowedField,
    remove: removeAllowedField,
    replace: replaceAllowedFields
  } = useFieldArray({ control, name: "allowedFields" });

  const userAccess = watch("userAccess");

  // Helper function to determine scope based on existing data
  const determineScope = (authData: any) => {
    // If templateId exists in the data, it's template scope
    if (authData.templateId) {
      return "template";
    }
    // Default to custom if we can't determine
    return "custom";
  };

  useEffect(() => {
    if (data) {
      const detectedScope = determineScope(data);

      const lockoutDurationObj = getObjectFromSeconds(data.lockoutDurationSeconds);
      const lockoutCounterResetObj = getObjectFromSeconds(data.lockoutCounterResetSeconds);

      reset({
        scope: detectedScope,
        templateId: data.templateId || "",
        url: data.url || "",
        bindDN: data.bindDN || "",
        bindPass: "",
        searchBase: data.searchBase || "",
        searchFilter: data.searchFilter,
        ldapCaCertificate: data.ldapCaCertificate || undefined,
        userAccess: data.allowedFields && data.allowedFields.length > 0 ? "restricted" : "all",
        allowedFields: data.allowedFields || [],
        accessTokenTTL: String(data.accessTokenTTL),
        accessTokenMaxTTL: String(data.accessTokenMaxTTL),
        accessTokenNumUsesLimit: data.accessTokenNumUsesLimit
          ? String(data.accessTokenNumUsesLimit)
          : "",
        accessTokenTrustedIps: mapTrustedIpsFromServer(data.accessTokenTrustedIps),
        lockoutEnabled: data.lockoutEnabled,
        lockoutThreshold: String(data.lockoutThreshold),
        lockoutDurationValue: String(lockoutDurationObj.value),
        lockoutDurationUnit: lockoutDurationObj.unit as "s" | "m" | "h" | "d",
        lockoutCounterResetValue: String(lockoutCounterResetObj.value),
        lockoutCounterResetUnit: lockoutCounterResetObj.unit as "s" | "m" | "h"
      });
      return;
    }

    reset({
      scope: "custom",
      templateId: "",
      url: "",
      bindDN: "",
      bindPass: "",
      searchBase: "",
      searchFilter: "(uid={{username}})",
      ldapCaCertificate: undefined,
      userAccess: "restricted",
      allowedFields: [{ key: "", value: "" }],
      accessTokenTTL: "2592000",
      accessTokenMaxTTL: "2592000",
      accessTokenNumUsesLimit: "",
      accessTokenTrustedIps: DEFAULT_TRUSTED_IPS,
      ...LOCKOUT_DEFAULT_VALUES
    });
  }, [data, reset]);

  useEffect(() => {
    onSubmittingChange?.(isSubmitting);
  }, [isSubmitting, onSubmittingChange]);

  useEffect(() => {
    if (!subscription?.ldap) {
      handlePopUpOpen("upgradePlan", {
        isEnterpriseFeature: true,
        featureName: "LDAP authentication"
      });
      handlePopUpToggle("identityAuthMethod", false);
    }
  }, [subscription, handlePopUpOpen, handlePopUpToggle]);

  const onFormSubmit = async (formData: FormData) => {
    if (!identityId) return;

    const {
      scope: submissionScope,
      templateId: submissionTemplateId,
      url: submissionUrl,
      bindDN: submissionBindDN,
      bindPass: submissionBindPass,
      searchBase: submissionSearchBase,
      searchFilter,
      ldapCaCertificate,
      userAccess: submissionUserAccess,
      allowedFields,
      accessTokenTTL,
      accessTokenMaxTTL,
      accessTokenNumUsesLimit,
      accessTokenTrustedIps,
      lockoutEnabled,
      lockoutThreshold,
      lockoutDurationValue,
      lockoutDurationUnit,
      lockoutCounterResetValue,
      lockoutCounterResetUnit
    } = formData;

    const lockoutDurationSeconds = ms(`${lockoutDurationValue}${lockoutDurationUnit}`) / 1000;
    const lockoutCounterResetSeconds =
      ms(`${lockoutCounterResetValue}${lockoutCounterResetUnit}`) / 1000;

    // "Allow any directory user" clears the attribute restriction entirely.
    const submissionAllowedFields = submissionUserAccess === "all" ? [] : allowedFields;

    const basePayload = {
      ...(projectId ? { projectId } : { organizationId: orgId }),
      identityId,
      searchFilter,
      ldapCaCertificate,
      allowedFields: submissionAllowedFields,
      accessTokenTTL: Number(accessTokenTTL),
      accessTokenMaxTTL: Number(accessTokenMaxTTL),
      accessTokenNumUsesLimit: Number(accessTokenNumUsesLimit || "0"),
      accessTokenTrustedIps,
      lockoutEnabled,
      lockoutThreshold: Number(lockoutThreshold),
      lockoutDurationSeconds,
      lockoutCounterResetSeconds
    };

    // Add scope-specific fields
    const payload =
      submissionScope === "template"
        ? { ...basePayload, templateId: submissionTemplateId }
        : {
            ...basePayload,
            url: submissionUrl,
            bindDN: submissionBindDN,
            ...(submissionBindPass ? { bindPass: submissionBindPass } : {}),
            searchBase: submissionSearchBase
          };

    if (data) {
      await updateMutateAsync(payload);
    } else {
      await addMutateAsync(payload);
    }

    handlePopUpToggle("identityAuthMethod", false);

    createNotification({
      text: `已成功 ${isUpdate ? "updated" : "configured"} 认证方式`,
      type: "success"
    });

    reset();
  };

  const templateTooltipText =
    scope === "template" ? "This field cannot be modified when using a template" : null;
  const templateDisabledClass = scope === "template" ? "opacity-55" : "";

  return (
    <form
      id={IDENTITY_AUTH_FORM_ID}
      onSubmit={handleSubmit(onFormSubmit, (fields) => {
        const firstErrorField = Object.keys(fields)[0];
        let tab = IdentityFormTab.Advanced;

        if (
          [
            "scope",
            "templateId",
            "url",
            "bindDN",
            "bindPass",
            "searchBase",
            "searchFilter",
            "accessTokenTTL",
            "allowedFields",
            "accessTokenMaxTTL",
            "accessTokenNumUsesLimit"
          ].includes(firstErrorField)
        ) {
          tab = IdentityFormTab.Configuration;
        } else if (
          [
            "lockoutEnabled",
            "lockoutThreshold",
            "lockoutDurationValue",
            "lockoutDurationUnit",
            "lockoutCounterResetValue",
            "lockoutCounterResetUnit"
          ].includes(firstErrorField)
        ) {
          tab = IdentityFormTab.Lockout;
        }

        setTabValue(tab);
      })}
    >
      <Tabs value={tabValue} onValueChange={(value) => setTabValue(value as IdentityFormTab)}>
        <TabsList variant={scopeVariant}>
          <TabsTrigger value={IdentityFormTab.Configuration}>配置</TabsTrigger>
          <TabsTrigger value={IdentityFormTab.Lockout}>锁定</TabsTrigger>
          <TabsTrigger value={IdentityFormTab.Advanced}>高级</TabsTrigger>
        </TabsList>
        <TabsContent value={IdentityFormTab.Configuration}>
          <FieldGroup>
            {canAttachTemplates && (
              <Controller
                control={control}
                name="scope"
                render={({ field: { onChange }, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel htmlFor="ldap-configuration">配置</FieldLabel>
                    <Combobox<ConfigurationOption>
                      id="ldap-configuration"
                      value={selectedConfiguration}
                      options={configurationOptions}
                      getOptionGroup={(option) => option.group}
                      getOptionLabel={(option) => option.label}
                      getOptionValue={(option) => option.value}
                      placeholder="选择或搜索配置..."
                      searchAriaLabel="Search configurations"
                      isLoading={isTemplatesLoading}
                      isError={Boolean(error || errors.templateId)}
                      isClearable={false}
                      onValueChange={(selectedOption) => {
                        if (selectedOption.value === "custom") {
                          onChange("custom");
                          setValue("templateId", "");
                          clearErrors("templateId");
                          setValue("url", data?.url || "");
                          setValue("bindDN", data?.bindDN || "");
                          setValue("bindPass", "");
                          setValue("searchBase", data?.searchBase || "");
                          setValue("ldapCaCertificate", data?.ldapCaCertificate || "");
                          return;
                        }

                        const template = templates?.find(({ id }) => id === selectedOption.value);
                        if (!template) return;

                        onChange("template");
                        setValue("templateId", template.id);
                        clearErrors("templateId");
                        setValue("url", template.templateFields.url ?? "");
                        setValue("bindDN", template.templateFields.bindDN ?? "");
                        // bindPass is write-only: the picker feed never returns it, and the
                        // attach flow resolves it server-side from the template
                        setValue("bindPass", template.templateFields.bindPass ?? "");
                        setValue("searchBase", template.templateFields.searchBase ?? "");
                        setValue(
                          "ldapCaCertificate",
                          template.templateFields.ldapCaCertificate ?? ""
                        );
                      }}
                    />
                    <FieldError>{error?.message || errors.templateId?.message}</FieldError>
                  </Field>
                )}
              />
            )}

            <Controller
              control={control}
              name="url"
              render={({ field, fieldState: { error } }) => (
                <Field className={templateDisabledClass}>
                  <FieldLabel htmlFor="url" className="inline-flex items-center gap-1.5">
                    LDAP URL
                    {templateTooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">{templateTooltipText}</TooltipContent>
                      </Tooltip>
                    )}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="url"
                    placeholder="ldaps://domain-or-ip:636"
                    type="text"
                    disabled={scope === "template"}
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="bindDN"
              render={({ field, fieldState: { error } }) => (
                <Field className={templateDisabledClass}>
                  <FieldLabel htmlFor="bindDN" className="inline-flex items-center gap-1.5">
                    绑定 DN
                    {templateTooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">{templateTooltipText}</TooltipContent>
                      </Tooltip>
                    )}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="bindDN"
                    placeholder="cn=infisical,ou=Users,dc=example,dc=com"
                    disabled={scope === "template"}
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="bindPass"
              render={({ field, fieldState: { error } }) => (
                <Field className={templateDisabledClass}>
                  <FieldLabel htmlFor="bindPass" className="inline-flex items-center gap-1.5">
                    绑定密码
                    {templateTooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">{templateTooltipText}</TooltipContent>
                      </Tooltip>
                    )}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="bindPass"
                    placeholder="********"
                    type="password"
                    disabled={scope === "template"}
                    isError={Boolean(error)}
                  />
                  {isUpdate && scope !== "template" && (
                    <FieldDescription>
                      {hasUrlChanged
                        ? "LDAP URL 已更改，因此必须重新输入绑定密码。"
                        : "留空以保留当前密码，输入新值即可轮换。"}
                    </FieldDescription>
                  )}
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="searchBase"
              render={({ field, fieldState: { error } }) => (
                <Field className={templateDisabledClass}>
                  <FieldLabel htmlFor="searchBase" className="inline-flex items-center gap-1.5">
                    搜索基准 / DN
                    {templateTooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoIcon className="size-3.5 text-muted" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-md">{templateTooltipText}</TooltipContent>
                      </Tooltip>
                    )}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="searchBase"
                    placeholder="ou=machines,dc=acme,dc=com"
                    disabled={scope === "template"}
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />

            <Controller
              control={control}
              name="searchFilter"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel htmlFor="searchFilter">搜索过滤器</FieldLabel>
                  <Input
                    {...field}
                    id="searchFilter"
                    placeholder="(uid={{username}})"
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />

            <Controller
              control={control}
              name="userAccess"
              render={({ field: { value, onChange } }) => (
                <Field>
                  <FieldLabel className="inline-flex items-center gap-1.5">
                    用户访问权限
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircleIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs text-sm">
                        选择是仅允许符合所需属性的目录用户以此身份进行身份验证，还是允许任何可绑定到目录的用户进行验证。
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <FieldDescription>
                    选择哪些目录用户可以使用此身份。
                  </FieldDescription>
                  <RadioGroup
                    className="grid grid-cols-2 gap-3"
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      if (next === "restricted" && allowedFieldsFields.length === 0) {
                        replaceAllowedFields([{ key: "", value: "" }]);
                      }
                    }}
                  >
                    <FieldLabel htmlFor="user-access-restricted" variant={scopeVariant}>
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>
                            <UserRoundCheckIcon />
                            限制
                          </FieldTitle>
                          <FieldDescription>按属性匹配</FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="restricted" id="user-access-restricted" />
                      </Field>
                    </FieldLabel>
                    <FieldLabel htmlFor="user-access-all" variant={scopeVariant}>
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>
                            <UsersRoundIcon />
                            允许任意
                          </FieldTitle>
                          <FieldDescription>任何可执行绑定的用户</FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value="all" id="user-access-all" />
                      </Field>
                    </FieldLabel>
                  </RadioGroup>
                </Field>
              )}
            />

            {userAccess === "all" ? (
              <Alert variant="warning">
                <TriangleAlertIcon />
                <AlertTitle>所有目录用户均可进行身份验证</AlertTitle>
                <AlertDescription>
                  已配置 LDAP 目录中所有能够绑定的用户都将能够作为此身份进行认证。切换至“限制”以限制访问。
                </AlertDescription>
              </Alert>
            ) : (
              <div className="flex flex-col gap-3">
                <FieldLabel className="inline-flex items-center gap-1.5">
                  已授权用户属性
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircleIcon className="size-3.5 text-muted" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-md">
                      <div className="max-h-[300px] space-y-4 overflow-y-auto text-sm">
                        <p>
                          仅当目录用户的 LDAP 条目匹配以下所有属性时，才被授权以此身份进行认证。
                        </p>
                        <p>
                          您可以用逗号分隔多个值，以允许属性包含多个值。
                        </p>
                        <div className="space-y-2">
                          <p>示例：</p>
                          <p className="text-xs font-bold">
                            &apos;uid&apos; → &apos;user1,user2,user3&apos;
                            <br />
                            &apos;mail&apos; → &apos;user@example.com&apos;
                          </p>
                        </div>
                        <p>
                          上述示例允许 UID 为 user1、user2 或 user3 的用户进行身份验证，但前提是其电子邮件地址也匹配 user@example.com
                        </p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </FieldLabel>
                {allowedFieldsFields.map(({ id }, index) => (
                  <div className="flex items-start gap-2" key={id}>
                    <Controller
                      control={control}
                      name={`allowedFields.${index}.key`}
                      render={({ field, fieldState: { error } }) => (
                        <Field className="flex-1">
                          <Input
                            id={`allowedField-key-${index}`}
                            value={field.value}
                            onChange={(e) => field.onChange(e)}
                            placeholder="uid"
                            isError={Boolean(error)}
                          />
                          <FieldError>{error?.message}</FieldError>
                        </Field>
                      )}
                    />
                    <Controller
                      control={control}
                      name={`allowedFields.${index}.value`}
                      render={({ field, fieldState: { error } }) => (
                        <Field className="flex-1">
                          <Input
                            id={`allowedField-value-${index}`}
                            value={field.value}
                            onChange={(e) => field.onChange(e)}
                            placeholder="userid1,userid2,userid3"
                            isError={Boolean(error)}
                          />
                          <FieldError>{error?.message}</FieldError>
                        </Field>
                      )}
                    />
                    <IconButton
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="移除必需属性"
                      className="mt-0.5"
                      onClick={() => removeAllowedField(index)}
                    >
                      <XIcon />
                    </IconButton>
                  </div>
                ))}
                {allowedFieldsFields.length === 0 && (
                  <FieldError>至少添加一个属性，或允许任意目录用户。</FieldError>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="w-fit"
                  onClick={() =>
                    appendAllowedField({
                      key: "",
                      value: ""
                    })
                  }
                >
                  <PlusIcon />
                  添加属性
                </Button>
              </div>
            )}

            <AccessTokenTtlFields control={control} maxAccessTokenTTL={maxAccessTokenTTL} />
            <AccessTokenNumUsesLimitField control={control} />
          </FieldGroup>
        </TabsContent>
        <LockoutTab
          control={control}
          trigger={trigger}
          lockoutEnabled={lockoutEnabledWatch}
          lockoutThreshold={lockoutThresholdWatch}
          lockoutDurationValue={lockoutDurationValueWatch}
          lockoutDurationUnit={lockoutDurationUnitWatch}
          lockoutCounterResetValue={lockoutCounterResetValueWatch}
          lockoutCounterResetUnit={lockoutCounterResetUnitWatch}
        />
        <TabsContent value={IdentityFormTab.Advanced}>
          <FieldGroup>
            <Controller
              control={control}
              name="ldapCaCertificate"
              render={({ field, fieldState: { error } }) => (
                <Field className={templateDisabledClass}>
                  <FieldLabel
                    htmlFor="ldapCaCertificate"
                    className="inline-flex items-center gap-1.5"
                  >
                    CA 证书（可选）
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoIcon className="size-3.5 text-muted" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md">
                        {templateTooltipText ||
                          "LDAP 服务器的可选 PEM 编码 CA 证书。TLS 客户端将使用此证书与 LDAP 服务器进行安全通信。"}
                      </TooltipContent>
                    </Tooltip>
                  </FieldLabel>
                  <TextArea
                    {...field}
                    id="ldapCaCertificate"
                    placeholder="-----BEGIN CERTIFICATE----- ..."
                    disabled={scope === "template"}
                    isError={Boolean(error)}
                  />
                  <FieldError>{error?.message}</FieldError>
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

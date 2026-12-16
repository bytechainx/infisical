import { type ReactNode, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AtSign } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldGroup,
  FieldLabel,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TagsInput,
  TextArea,
  Toggle
} from "@app/components/v3";
import { useServerConfig } from "@app/context";
import { isStorageHostname } from "@app/helpers/appConnections";
import { allowedEmailDomainsSchema } from "@app/helpers/email";
import { useGetOrganizations, useUpdateServerConfig } from "@app/hooks/api";

enum SignUpModes {
  Disabled = "disabled",
  Anyone = "anyone"
}

const formSchema = z.object({
  signUpMode: z.nativeEnum(SignUpModes),
  allowedSignUpDomain: allowedEmailDomainsSchema.optional().nullable(),
  trustLdapEmails: z.boolean(),
  defaultAuthOrgId: z.string(),
  authConsentContent: z.string().optional().default(""),
  pageFrameContent: z.string().optional().default("")
});

const signUpFormSchema = formSchema.pick({
  signUpMode: true,
  allowedSignUpDomain: true
});
const defaultOrganizationFormSchema = formSchema.pick({ defaultAuthOrgId: true });
const trustLdapEmailsFormSchema = formSchema.pick({ trustLdapEmails: true });
const noticesFormSchema = formSchema.pick({ authConsentContent: true, pageFrameContent: true });
const storageHostnamesFormSchema = z.object({
  allowedStorageHostnames: z.string().array().max(50, "最多添加 50 个主机名")
});

const NO_STORAGE_HOSTNAMES: string[] = [];

type TSignUpForm = z.infer<typeof signUpFormSchema>;
type TDefaultOrganizationForm = z.infer<typeof defaultOrganizationFormSchema>;
type TTrustLdapEmailsForm = z.infer<typeof trustLdapEmailsFormSchema>;
type TNoticesForm = z.infer<typeof noticesFormSchema>;
type TStorageHostnamesForm = z.infer<typeof storageHostnamesFormSchema>;

type GeneralSettingsCardProps = {
  title: string;
  description: string;
  children?: ReactNode;
  isSubmitting: boolean;
  isDirty: boolean;
};

const GeneralSettingsCard = ({
  title,
  description,
  children,
  isSubmitting,
  isDirty
}: GeneralSettingsCardProps) => (
  <Card className="gap-0 overflow-hidden p-0">
    <CardHeader className="p-6">
      <CardTitle className="font-alliance">{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    {children && <CardContent className="px-6 pb-6">{children}</CardContent>}
    <CardFooter className="min-h-8 justify-end border-t border-neutral/15 bg-neutral/5 p-4">
      <Button
        variant="neutral"
        size="sm"
        type="submit"
        isPending={isSubmitting}
        isDisabled={!isDirty}
      >
        保存
      </Button>
    </CardFooter>
  </Card>
);

type SignUpSettingsCardProps = {
  allowSignUp: boolean;
  allowedSignUpDomain: string;
};

const SignUpSettingsCard = ({ allowSignUp, allowedSignUpDomain }: SignUpSettingsCardProps) => {
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isDirty }
  } = useForm<TSignUpForm>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: {
      signUpMode: allowSignUp ? SignUpModes.Anyone : SignUpModes.Disabled,
      allowedSignUpDomain
    }
  });

  useEffect(() => {
    reset({
      signUpMode: allowSignUp ? SignUpModes.Anyone : SignUpModes.Disabled,
      allowedSignUpDomain
    });
  }, [allowSignUp, allowedSignUpDomain, reset]);

  const signUpMode = watch("signUpMode");
  const onFormSubmit = async (formData: TSignUpForm) => {
    await updateServerConfig({
      allowSignUp: formData.signUpMode !== SignUpModes.Disabled,
      allowedSignUpDomain:
        formData.signUpMode === SignUpModes.Anyone ? formData.allowedSignUpDomain : null
    });
    reset(formData);
    createNotification({
      text: "注册设置已更新。",
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <GeneralSettingsCard
        title="允许用户注册"
        description="选择是否允许用户注册此 Infisical 实例。"
        isSubmitting={isSubmitting}
        isDirty={isDirty}
      >
        <FieldGroup>
          <Controller
            control={control}
            name="signUpMode"
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field className="max-w-sm">
                <FieldLabel htmlFor="signup-mode">注册模式</FieldLabel>
                <Select value={value} onValueChange={onChange}>
                  <SelectTrigger id="signup-mode" className="w-full" isError={Boolean(error)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SignUpModes.Disabled}>已禁用</SelectItem>
                    <SelectItem value={SignUpModes.Anyone}>任何人</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
          {signUpMode === SignUpModes.Anyone && (
            <Controller
              control={control}
              defaultValue=""
              name="allowedSignUpDomain"
              render={({ field, fieldState: { error } }) => (
                <Field className="max-w-sm" data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="allowed-signup-domains">允许的邮箱域名</FieldLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <AtSign />
                    </InputGroupAddon>
                    <InputGroupInput
                      id="allowed-signup-domains"
                      {...field}
                      aria-describedby="allowed-signup-domains-feedback"
                      isError={Boolean(error)}
                      value={field.value || ""}
                      placeholder="gmail.com, aws.com, redhat.com"
                    />
                  </InputGroup>
                  <FieldFeedback
                    id="allowed-signup-domains-feedback"
                    description="留空则允许任何邮箱域名。"
                    error={error?.message}
                  />
                </Field>
              )}
            />
          )}
        </FieldGroup>
      </GeneralSettingsCard>
    </form>
  );
};

type DefaultOrganizationSettingsCardProps = {
  defaultAuthOrgId: string;
};

const DefaultOrganizationSettingsCard = ({
  defaultAuthOrgId
}: DefaultOrganizationSettingsCardProps) => {
  const organizations = useGetOrganizations();
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<TDefaultOrganizationForm>({
    resolver: zodResolver(defaultOrganizationFormSchema),
    defaultValues: {
      defaultAuthOrgId
    }
  });

  useEffect(() => {
    reset({ defaultAuthOrgId });
  }, [defaultAuthOrgId, reset]);

  const onFormSubmit = async (formData: TDefaultOrganizationForm) => {
    await updateServerConfig({
      defaultAuthOrgId: formData.defaultAuthOrgId || null
    });
    reset(formData);
    createNotification({
      text: "已更新默认组织。",
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <GeneralSettingsCard
        title="默认组织"
        description="选择要为 SAML、LDAP、OIDC 和 GitHub 登录设置的默认组织。选定后，用户登录将自动限定在所选组织范围内。"
        isSubmitting={isSubmitting}
        isDirty={isDirty}
      >
        <Controller
          control={control}
          name="defaultAuthOrgId"
          render={({ field: { onChange, value }, fieldState: { error } }) => (
            <Field className="max-w-sm">
              <FieldLabel htmlFor="default-auth-org">组织</FieldLabel>
              <Select
                value={value || "all"}
                onValueChange={(next) => onChange(next === "all" ? "" : next)}
              >
                <SelectTrigger id="default-auth-org" className="w-full" isError={Boolean(error)}>
                  <SelectValue placeholder="允许所有组织" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">允许所有组织</SelectItem>
                  {organizations.data?.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />
      </GeneralSettingsCard>
    </form>
  );
};

type TrustLdapEmailsSettingsCardProps = {
  trustLdapEmails: boolean;
};

const TrustLdapEmailsSettingsCard = ({ trustLdapEmails }: TrustLdapEmailsSettingsCardProps) => {
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<TTrustLdapEmailsForm>({
    resolver: zodResolver(trustLdapEmailsFormSchema),
    defaultValues: {
      trustLdapEmails
    }
  });

  useEffect(() => {
    reset({ trustLdapEmails });
  }, [trustLdapEmails, reset]);

  const onFormSubmit = async (formData: TTrustLdapEmailsForm) => {
    await updateServerConfig(formData);
    reset(formData);
    createNotification({
      text: "LDAP 邮箱验证设置已更新。",
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <Controller
        control={control}
        name="trustLdapEmails"
        render={({ field }) => (
          <GeneralSettingsCard
            title="LDAP 邮箱验证"
            description="选择通过 LDAP 配置的用户在首次登录时是否必须验证其电子邮箱地址。SAML 和 OIDC 用户不受影响。"
            isSubmitting={isSubmitting}
            isDirty={isDirty}
          >
            <div className="flex items-center gap-3">
              <Toggle
                id="trust-ldap-emails"
                aria-label="信任 LDAP 邮箱"
                variant="neutral"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
              <FieldLabel
                htmlFor="trust-ldap-emails"
                className="cursor-pointer text-sm font-medium text-foreground"
              >
                信任 LDAP 邮箱
              </FieldLabel>
            </div>
          </GeneralSettingsCard>
        )}
      />
    </form>
  );
};

type NoticesSettingsCardProps = {
  authConsentContent: string;
  pageFrameContent: string;
};

const NoticesSettingsCard = ({
  authConsentContent,
  pageFrameContent
}: NoticesSettingsCardProps) => {
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<TNoticesForm>({
    resolver: zodResolver(noticesFormSchema),
    defaultValues: {
      authConsentContent,
      pageFrameContent
    }
  });

  useEffect(() => {
    reset({ authConsentContent, pageFrameContent });
  }, [authConsentContent, pageFrameContent, reset]);

  const onFormSubmit = async (formData: TNoticesForm) => {
    await updateServerConfig(formData);
    reset(formData);
    createNotification({
      text: "通知已更新。",
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <GeneralSettingsCard
        title="通知"
        description="配置系统级通知横幅和安全消息。这些设置控制身份验证期间及用户整个会话期间显示的文本。"
        isSubmitting={isSubmitting}
        isDirty={isDirty}
      >
        <FieldGroup>
          <Controller
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="auth-consent-content">认证同意书内容</FieldLabel>
                <TextArea
                  id="auth-consent-content"
                  placeholder="**认证同意消息**"
                  {...field}
                  rows={3}
                  className="h-48 max-w-lg resize-none"
                />
                <FieldDescription>支持 HTML、Markdown 和纯文本。</FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
            control={control}
            name="authConsentContent"
          />
          <Controller
            render={({ field, fieldState: { error } }) => (
              <Field>
                <FieldLabel htmlFor="page-frame-content">页面框架内容</FieldLabel>
                <TextArea
                  id="page-frame-content"
                  placeholder='<div style="background-color: red">TOP SECRET</div>'
                  {...field}
                  rows={3}
                  className="h-48 max-w-lg resize-none"
                />
                <FieldDescription>支持 HTML、Markdown 和纯文本。</FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
            control={control}
            name="pageFrameContent"
          />
        </FieldGroup>
      </GeneralSettingsCard>
    </form>
  );
};

type StorageHostnamesSettingsCardProps = {
  allowedStorageHostnames: string[];
};

const StorageHostnamesSettingsCard = ({
  allowedStorageHostnames
}: StorageHostnamesSettingsCardProps) => {
  const [hostnameError, setHostnameError] = useState<string | null>(null);
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty }
  } = useForm<TStorageHostnamesForm>({
    resolver: zodResolver(storageHostnamesFormSchema),
    defaultValues: { allowedStorageHostnames }
  });

  useEffect(() => {
    reset({ allowedStorageHostnames });
  }, [allowedStorageHostnames, reset]);

  const onFormSubmit = async (formData: TStorageHostnamesForm) => {
    await updateServerConfig(formData);
    reset(formData);
    createNotification({
      text: "已更新允许的存储主机名。在此标签页中使用前，请先重新加载页面。",
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <GeneralSettingsCard
        title="允许的存储主机名"
        description="允许 S3 兼容存储连接和会话回放使用您自己的存储服务器（例如 MinIO）。"
        isSubmitting={isSubmitting}
        isDirty={isDirty}
      >
        <Controller
          control={control}
          name="allowedStorageHostnames"
          render={({ field, fieldState: { error } }) => (
            <Field className="max-w-lg" data-invalid={Boolean(hostnameError || error)}>
              <FieldLabel htmlFor="allowed-storage-hostnames">主机名</FieldLabel>
              <TagsInput
                id="allowed-storage-hostnames"
                value={field.value}
                onValueChange={field.onChange}
                validateTag={(tag, existing) => {
                  if (!isStorageHostname(tag)) {
                    return "Enter a lowercase hostname, with a port if it isn't 443, such as minio.example.com:9000";
                  }
                  return existing.includes(tag) ? `${tag} is already allowed` : null;
                }}
                onValidationError={setHostnameError}
                isError={Boolean(hostnameError || error)}
                aria-describedby="allowed-storage-hostnames-feedback"
                placeholder="minio.example.com"
              />
              <FieldFeedback
                id="allowed-storage-hostnames-feedback"
                description="如果端口不是 443，请包含端口号。"
                error={hostnameError ?? error?.message}
              />
            </Field>
          )}
        />
      </GeneralSettingsCard>
    </form>
  );
};

export const GeneralPageForm = () => {
  const { config } = useServerConfig();

  return (
    <div className="space-y-6">
      <SignUpSettingsCard
        allowSignUp={config.allowSignUp}
        allowedSignUpDomain={config.allowedSignUpDomain ?? ""}
      />
      <DefaultOrganizationSettingsCard defaultAuthOrgId={config.defaultAuthOrgId ?? ""} />
      <TrustLdapEmailsSettingsCard trustLdapEmails={config.trustLdapEmails ?? false} />
      <NoticesSettingsCard
        authConsentContent={config.authConsentContent ?? ""}
        pageFrameContent={config.pageFrameContent ?? ""}
      />
      <StorageHostnamesSettingsCard
        allowedStorageHostnames={config.allowedStorageHostnames ?? NO_STORAGE_HOSTNAMES}
      />
    </div>
  );
};

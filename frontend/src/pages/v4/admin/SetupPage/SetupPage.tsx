import { Controller, type Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatedCollapse } from "@infisical/cipher/ui/animated-collapse";
import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Media, Tile } from "@infisical/cipher/ui/item";
import { Grid, Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { ProgressSteps } from "@infisical/cipher/ui/progress";
import { RadioGroup, RadioGroupItem } from "@infisical/cipher/ui/radio-group";
import { useRouteContext, useRouter } from "@tanstack/react-router";
import axios from "axios";
import { Mail } from "lucide-react";
import { z } from "zod";

import { allowedEmailDomainsSchema, normalizeAllowedEmailDomains } from "@app/helpers/email";
import { LoginMethod, SuperAdminErrorCode, type TServerConfig } from "@app/hooks/api/admin/types";
import type { Organization } from "@app/hooks/api/organization/types";
import type { User } from "@app/hooks/api/users/types";
import { useOnboarding } from "@app/hooks/useOnboarding";
import { GenericResourceNameSchema, normalizeSlugInput, slugSchema } from "@app/lib/schemas";

import { AuthPage } from "../../auth/components/AuthPage";
import { useV4Adapter } from "../../data/adapters";
import { useGo, v4Path } from "../../links";

import styles from "../../auth/auth.module.css";

enum SetupStep {
  Account = "account",
  Organization = "organization",
  Access = "access",
  Review = "review"
}

enum SignUpMode {
  Disabled = "disabled",
  Anyone = "anyone"
}

const steps = [
  SetupStep.Account,
  SetupStep.Organization,
  SetupStep.Access,
  SetupStep.Review
] as const;

const stepLabels = ["Account", "Organization", "Access", "Review"];

const formSchema = z.object({
  firstName: z.string().trim().min(1, "名为必填项"),
  lastName: z.string().trim().optional(),
  organizationName: GenericResourceNameSchema,
  organizationSlug: slugSchema({ field: "Organization slug" }),
  signUpMode: z.nativeEnum(SignUpMode),
  allowedSignUpDomain: allowedEmailDomainsSchema,
  enabledLoginMethods: z.nativeEnum(LoginMethod).array().min(1, "请至少选择一种登录方式。")
});

type TSetupForm = z.infer<typeof formSchema>;

const stepSchemas = {
  [SetupStep.Account]: formSchema.pick({ firstName: true, lastName: true }).passthrough(),
  [SetupStep.Organization]: formSchema
    .pick({ organizationName: true, organizationSlug: true })
    .passthrough(),
  [SetupStep.Access]: formSchema
    .pick({ signUpMode: true, allowedSignUpDomain: true, enabledLoginMethods: true })
    .passthrough(),
  [SetupStep.Review]: formSchema
};

const logo = (src: string) => <img src={src} alt="" />;

const loginMethods = [
  { value: LoginMethod.EMAIL, label: "邮箱", media: <Icon icon={Mail} /> },
  { value: LoginMethod.GOOGLE, label: "Google", media: logo("/images/sso/Google.png") },
  { value: LoginMethod.GITHUB, label: "GitHub", media: logo("/images/integrations/GitHub.png") },
  { value: LoginMethod.GITLAB, label: "GitLab", media: logo("/images/integrations/GitLab.png") }
];

const stepContent: Record<SetupStep, { title: string; description?: string }> = {
  [SetupStep.Account]: {
    title: "创建超级管理员账户",
    description: "此账户负责管理该实例。"
  },
  [SetupStep.Organization]: {
    title: "设置您的首个组织",
    description: "一个实例可包含多个组织。这是您的组织。"
  },
  [SetupStep.Access]: {
    title: "控制加入权限",
    description: "选择是否允许新用户在此实例上创建账户。"
  },
  [SetupStep.Review]: { title: "检查您的设置" }
};

const formatAllowedDomains = (domains: string) =>
  normalizeAllowedEmailDomains(domains)
    .split(", ")
    .filter(Boolean)
    .map((domain) => `@${domain}`)
    .join(", ");

const SetupFlow = ({
  user,
  organization,
  config
}: {
  user: User;
  organization: Organization;
  config: TServerConfig;
}) => {
  const router = useRouter();
  const go = useGo();
  const admin = useV4Adapter("admin");
  const renameUser = admin.useRenameUser();
  const updateOrganization = admin.useUpdateOrganization();
  const updateServerConfig = admin.useUpdateServerConfig({
    handledErrorCodes: [SuperAdminErrorCode.AuthMethodLockout]
  });
  const email = user.email ?? user.username;

  const { activeStep, activeStepIndex, back, complete, isCompleting, next, setActiveStep } =
    useOnboarding({
      id: "self-hosted-server-setup",
      progressScope: user.id,
      steps,
      initialStep: SetupStep.Access,
      persistLocally: true,
      completionFlag: true,
      onPersistCompletion: async () => {
        await updateServerConfig.mutateAsync({ onboardingCompleted: true });
      },
      onComplete: async () => {
        await router.invalidate();
        await go(v4Path("/admin/welcome"));
      }
    });

  const {
    clearErrors,
    control,
    handleSubmit,
    register,
    setError,
    watch,
    formState: { dirtyFields, errors, isSubmitting }
  } = useForm<TSetupForm>({
    resolver: zodResolver(stepSchemas[activeStep]) as Resolver<TSetupForm>,
    defaultValues: {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      organizationName: organization.name,
      organizationSlug: organization.slug,
      signUpMode: config.allowSignUp ? SignUpMode.Anyone : SignUpMode.Disabled,
      allowedSignUpDomain: config.allowedSignUpDomain ?? "",
      enabledLoginMethods:
        config.enabledLoginMethods === null
          ? loginMethods.map(({ value }) => value)
          : config.enabledLoginMethods
    }
  });

  const values = watch();

  const onSubmit = handleSubmit(async (formData) => {
    try {
      if (activeStep === SetupStep.Account) {
        await renameUser.mutateAsync({
          newName: [formData.firstName, formData.lastName].filter(Boolean).join(" ")
        });
        next();
        return;
      }
      if (activeStep === SetupStep.Organization) {
        await updateOrganization.mutateAsync({
          orgId: organization.id,
          name: formData.organizationName,
          slug: formData.organizationSlug
        });
        next();
        return;
      }
      if (activeStep === SetupStep.Access) {
        await updateServerConfig.mutateAsync({
          allowSignUp: formData.signUpMode === SignUpMode.Anyone,
          allowedSignUpDomain:
            formData.signUpMode === SignUpMode.Anyone
              ? formData.allowedSignUpDomain.trim() || null
              : null,
          ...((config.enabledLoginMethods !== null || dirtyFields.enabledLoginMethods) && {
            enabledLoginMethods: formData.enabledLoginMethods
          })
        });
        next();
        return;
      }
      await complete();
    } catch (error) {
      if (
        axios.isAxiosError<{ error?: string }>(error) &&
        error.response?.data?.error === SuperAdminErrorCode.AuthMethodLockout
      ) {
        setError("enabledLoginMethods", { message: "Select at least one login method." });
      }
    }
  });

  const renderStep = () => {
    if (activeStep === SetupStep.Account)
      return (
        <Stack gap={16}>
          <div className={styles.split}>
            <Field label="名" error={errors.firstName?.message}>
              <Input {...register("firstName")} size="lg" autoComplete="given-name" autoFocus />
            </Field>
            <Field label="姓" optional error={errors.lastName?.message}>
              <Input {...register("lastName")} size="lg" autoComplete="family-name" />
            </Field>
          </div>
          <Field
            label="邮箱"
            description="更改邮箱需要验证，请稍后在个人设置中修改。"
          >
            <Input size="lg" type="email" value={email} autoComplete="email" readOnly />
          </Field>
        </Stack>
      );

    if (activeStep === SetupStep.Organization)
      return (
        <Stack gap={16}>
          <Field label="组织名称" error={errors.organizationName?.message}>
            <Input
              {...register("organizationName")}
              size="lg"
              autoComplete="organization"
              autoFocus
            />
          </Field>
          <Controller
            control={control}
            name="organizationSlug"
            render={({ field: { onChange, ...field }, fieldState: { error } }) => (
              <Field
                label="组织标识"
                description="仅限小写字母、数字和连字符。空格将自动转换为连字符。"
                error={error?.message}
              >
                <Input
                  {...field}
                  size="lg"
                  mono
                  placeholder="acme"
                  autoComplete="off"
                  onChange={(event) => onChange(normalizeSlugInput(event.target.value))}
                />
              </Field>
            )}
          />
        </Stack>
      );

    if (activeStep === SetupStep.Access)
      return (
        <Stack gap={24}>
          <Controller
            control={control}
            name="signUpMode"
            render={({ field }) => (
              <Field label="谁可以创建账户？" group>
                <RadioGroup
                  aria-label="谁可以创建账户？"
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  {[
                    {
                      value: SignUpMode.Disabled,
                      label: "仅限邀请",
                      description: "推荐大多数实例使用。"
                    },
                    {
                      value: SignUpMode.Anyone,
                      label: "任何人",
                      description: "可选限制为您允许的邮箱域名。"
                    }
                  ].map((option) => (
                    <RadioGroupItem
                      key={option.value}
                      id={`signup-${option.value}`}
                      value={option.value}
                      label={option.label}
                      description={option.description}
                    />
                  ))}
                </RadioGroup>
              </Field>
            )}
          />
          <AnimatedCollapse open={values.signUpMode === SignUpMode.Anyone}>
            <Controller
              control={control}
              name="allowedSignUpDomain"
              render={({ field, fieldState: { error } }) => (
                <Field
                  label="允许的邮箱域名"
                  optional
                  description="推荐启用。适用于所有注册方式。留空则允许任何域名。"
                  error={error?.message}
                >
                  <Input {...field} size="lg" placeholder="acme.com, example.com" />
                </Field>
              )}
            />
          </AnimatedCollapse>
          <Controller
            control={control}
            name="enabledLoginMethods"
            render={({ field }) => (
              <Field
                label="允许的身份验证方式"
                group
                description="设置完成后，请在服务端控制台中配置 SAML、LDAP 和 OIDC。"
                error={errors.enabledLoginMethods?.message}
              >
                <Grid columns={4} gap={12}>
                  {loginMethods.map((method) => (
                    <Checkbox
                      key={method.value}
                      label={method.label}
                      media={method.media}
                      checked={field.value.includes(method.value)}
                      onChange={(checked) => {
                        clearErrors("enabledLoginMethods");
                        field.onChange(
                          checked
                            ? [...field.value, method.value]
                            : field.value.filter((value) => value !== method.value)
                        );
                      }}
                    />
                  ))}
                </Grid>
              </Field>
            )}
          />
        </Stack>
      );

    const allowedDomains = formatAllowedDomains(values.allowedSignUpDomain);
    let signUpSummary = "Anyone can sign up";
    if (values.signUpMode === SignUpMode.Disabled) signUpSummary = "Invite only";
    else if (allowedDomains) signUpSummary = `Sign-ups limited to ${allowedDomains}`;
    const reviewItems = [
      {
        step: SetupStep.Account,
        title: "超级管理员账户",
        description: [[values.firstName, values.lastName].filter(Boolean).join(" "), email]
          .filter(Boolean)
          .join(", ")
      },
      {
        step: SetupStep.Organization,
        title: "初始组织",
        description: `${values.organizationName} (${values.organizationSlug})`
      },
      { step: SetupStep.Access, title: "用户访问权限", description: signUpSummary },
      {
        step: SetupStep.Access,
        title: "登录方式",
        description: loginMethods
          .filter(({ value }) => values.enabledLoginMethods.includes(value))
          .map(({ label }) => label)
          .join(", ")
      }
    ];
    return (
      <Stack gap={8}>
        {reviewItems.map((item) => (
          <Tile
            key={item.title}
            media={<Media icon="check" tone="ok" />}
            title={item.title}
            description={item.description}
            onClick={() => setActiveStep(item.step)}
          />
        ))}
      </Stack>
    );
  };

  return (
    <AuthPage
      variant="focused"
      pageTitle="Configure Your Instance"
      title={stepContent[activeStep].title}
      description={stepContent[activeStep].description}
      progress={
        <ProgressSteps label="设置您的实例" steps={stepLabels} current={activeStepIndex} />
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <Stack gap={32}>
          {renderStep()}
          <Inline justify={activeStepIndex > 0 ? "between" : "end"}>
            {activeStepIndex > 0 && (
              <Button type="button" variant="outline" icon="chev-left" onClick={back}>
                返回
              </Button>
            )}
            <Button type="submit" variant="accent" loading={isSubmitting || isCompleting}>
              {activeStep === SetupStep.Review ? "完成设置" : "继续"}
            </Button>
          </Inline>
        </Stack>
      </form>
    </AuthPage>
  );
};

export const SetupPage = () => {
  const { organizationId } = useRouteContext({ from: "/v4/admin" });
  const admin = useV4Adapter("admin");
  const user = admin.useCurrentUser();
  const organizations = admin.useUserOrganizations();
  const config = admin.useServerConfig();
  const error = user.error ?? organizations.error ?? config.error;
  if (error) throw error;
  const organization = organizations.data?.find((entry) => entry.id === organizationId);
  if (!user.data || !organization || !config.data)
    return <Loader size="page" label="正在加载您的实例" className="flex-1" />;
  return <SetupFlow user={user.data} organization={organization} config={config.data} />;
};

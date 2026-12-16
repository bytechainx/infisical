import { Controller, type Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useRouter } from "@tanstack/react-router";
import axios from "axios";
import { Check, ChevronLeft, ChevronRight, type LucideIcon, Mail } from "lucide-react";
import { z } from "zod";

import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { OnboardingPageLayout } from "@app/components/auth/OnboardingPageLayout";
import { PageTitle } from "@app/components/PageTitle";
import {
  AnimatedCollapse,
  Button,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldFeedback,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  Input,
  RadioGroup,
  RadioGroupItem,
  Separator
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { useOrganization, useServerConfig, useUser } from "@app/context";
import { allowedEmailDomainsSchema, normalizeAllowedEmailDomains } from "@app/helpers/email";
import { useOnboarding } from "@app/hooks";
import { useRenameUser, useUpdateOrg, useUpdateServerConfig } from "@app/hooks/api";
import { LoginMethod, SuperAdminErrorCode } from "@app/hooks/api/admin/types";
import { GenericResourceNameSchema, normalizeSlugInput, slugSchema } from "@app/lib/schemas";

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
const setupFormId = "self-hosted-server-setup-form";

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

const loginMethods: Array<{
  value: LoginMethod;
  label: string;
  icon?: LucideIcon;
  imageSrc?: string;
}> = [
  {
    value: LoginMethod.EMAIL,
    label: "邮箱",
    icon: Mail
  },
  {
    value: LoginMethod.GOOGLE,
    label: "Google",
    imageSrc: "/images/sso/Google.png"
  },
  {
    value: LoginMethod.GITHUB,
    label: "GitHub",
    imageSrc: "/images/integrations/GitHub.png"
  },
  {
    value: LoginMethod.GITLAB,
    label: "GitLab",
    imageSrc: "/images/integrations/GitLab.png"
  }
];

const formatAllowedDomains = (domains: string) =>
  normalizeAllowedEmailDomains(domains)
    .split(", ")
    .filter(Boolean)
    .map((domain) => `@${domain}`)
    .join(", ");

const stepContent = {
  [SetupStep.Account]: {
    title: "创建超级管理员账户",
    description: "此账户将作为实例管理员。"
  },
  [SetupStep.Organization]: {
    title: "设置首个组织",
    description: "每个实例可包含多个组织，此组织专属于您。"
  },
  [SetupStep.Access]: {
    title: "控制加入权限",
    description: "选择是否允许新用户在此实例上创建账户。"
  },
  [SetupStep.Review]: {
    title: "检查您的设置",
    description: "确认初始访问和身份验证配置。"
  }
} satisfies Record<SetupStep, { title: string; description: string }>;

export const SetupPage = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const { config } = useServerConfig();
  const { user } = useUser();
  const { currentOrg } = useOrganization();
  const { mutateAsync: renameUser } = useRenameUser();
  const { mutateAsync: updateOrg } = useUpdateOrg();
  const { mutateAsync: updateServerConfig } = useUpdateServerConfig({
    handledErrorCodes: [SuperAdminErrorCode.AuthMethodLockout]
  });

  const { activeStep, activeStepIndex, back, complete, isCompleting, next, setActiveStep } =
    useOnboarding({
      id: "self-hosted-server-setup",
      progressScope: user.id,
      steps,
      initialStep: SetupStep.Access,
      persistLocally: true,
      completionFlag: true,
      onPersistCompletion: async () => {
        await updateServerConfig({ onboardingCompleted: true });
      },
      onComplete: async () => {
        await router.invalidate();
        await navigate({ to: "/admin/welcome" });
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
      organizationName: currentOrg.name,
      organizationSlug: currentOrg.slug,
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
    if (activeStep === SetupStep.Account) {
      await renameUser({
        newName: [formData.firstName, formData.lastName].filter(Boolean).join(" ")
      });
      next();
      return;
    }

    if (activeStep === SetupStep.Organization) {
      await updateOrg({
        orgId: currentOrg.id,
        name: formData.organizationName,
        slug: formData.organizationSlug
      });
      next();
      return;
    }

    if (activeStep === SetupStep.Access) {
      try {
        await updateServerConfig({
          allowSignUp: formData.signUpMode === SignUpMode.Anyone,
          allowedSignUpDomain:
            formData.signUpMode === SignUpMode.Anyone
              ? formData.allowedSignUpDomain.trim() || null
              : null,
          ...((config.enabledLoginMethods !== null || dirtyFields.enabledLoginMethods) && {
            enabledLoginMethods: formData.enabledLoginMethods
          })
        });
      } catch (error) {
        if (
          axios.isAxiosError<{ error?: string }>(error) &&
          error.response?.data?.error === SuperAdminErrorCode.AuthMethodLockout
        ) {
          setError("enabledLoginMethods", {
            message: "Select at least one login method."
          });
          return;
        }

        throw error;
      }

      next();
      return;
    }

    await complete();
  });

  const renderStep = () => {
    if (activeStep === SetupStep.Account) {
      return (
        <FieldGroup>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(errors.firstName)}>
              <FieldLabel className="sr-only" htmlFor="setup-first-name">
                名
              </FieldLabel>
              <Input
                variant="outlined"
                {...register("firstName")}
                id="setup-first-name"
                placeholder="名"
                autoComplete="given-name"
                autoFocus
                isError={Boolean(errors.firstName)}
              />
              <FieldError>{errors.firstName?.message}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.lastName)}>
              <FieldLabel className="sr-only" htmlFor="setup-last-name">
                姓
              </FieldLabel>
              <Input
                variant="outlined"
                {...register("lastName")}
                id="setup-last-name"
                placeholder="姓"
                autoComplete="family-name"
                isError={Boolean(errors.lastName)}
              />
              <FieldError>{errors.lastName?.message}</FieldError>
            </Field>
          </div>
          <Field>
            <FieldLabel className="sr-only" htmlFor="setup-email">
              邮箱
            </FieldLabel>
            <Input
              variant="outlined"
              id="setup-email"
              type="email"
              value={user.email ?? user.username}
              autoComplete="email"
              disabled
            />
            <FieldDescription>
              更改邮箱需要验证，您可稍后在“个人设置”中进行管理。
            </FieldDescription>
          </Field>
        </FieldGroup>
      );
    }

    if (activeStep === SetupStep.Organization) {
      return (
        <FieldGroup>
          <Field data-invalid={Boolean(errors.organizationName)}>
            <FieldLabel className="sr-only" htmlFor="setup-organization-name">
              组织名称
            </FieldLabel>
            <Input
              variant="outlined"
              {...register("organizationName")}
              id="setup-organization-name"
              aria-label="组织名称"
              placeholder="组织名称"
              autoComplete="organization"
              autoFocus
              isError={Boolean(errors.organizationName)}
            />
            <FieldError>{errors.organizationName?.message}</FieldError>
          </Field>
          <Controller
            control={control}
            name="organizationSlug"
            render={({ field: { onChange, ...field }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="setup-organization-slug">组织标识</FieldLabel>
                <Input
                  variant="outlined"
                  {...field}
                  id="setup-organization-slug"
                  aria-describedby="setup-organization-slug-feedback"
                  placeholder="acme"
                  autoComplete="off"
                  isError={Boolean(error)}
                  onChange={(event) => onChange(normalizeSlugInput(event.target.value))}
                />
                <FieldFeedback
                  id="setup-organization-slug-feedback"
                  description="仅限小写字母、数字和连字符。空格将自动转换为连字符。"
                  error={error?.message}
                />
              </Field>
            )}
          />
        </FieldGroup>
      );
    }

    if (activeStep === SetupStep.Access) {
      return (
        <FieldGroup>
          <Controller
            control={control}
            name="signUpMode"
            render={({ field }) => (
              <Field>
                <h3 className="font-alliance text-base font-normal text-foreground">
                  谁可以创建账户？
                </h3>
                <RadioGroup
                  value={field.value}
                  className="grid-cols-2"
                  onValueChange={field.onChange}
                >
                  <FieldLabel htmlFor="signup-disabled">
                    <Field orientation="horizontal">
                      <FieldContent>
                        <FieldTitle className="font-sans text-base">仅限邀请</FieldTitle>
                        <FieldDescription>推荐大多数实例使用。</FieldDescription>
                      </FieldContent>
                      <RadioGroupItem value={SignUpMode.Disabled} id="signup-disabled" />
                    </Field>
                  </FieldLabel>
                  <FieldLabel htmlFor="signup-anyone">
                    <Field orientation="horizontal">
                      <FieldContent>
                        <FieldTitle className="gap-1 font-sans text-base">
                          任何人
                          <span aria-hidden="true" className="font-sans text-xs text-danger">
                            *
                          </span>
                        </FieldTitle>
                        <FieldDescription>可选按来源/域名限制</FieldDescription>
                      </FieldContent>
                      <RadioGroupItem value={SignUpMode.Anyone} id="signup-anyone" />
                    </Field>
                  </FieldLabel>
                </RadioGroup>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="enabledLoginMethods"
            render={({ field }) => (
              <Field>
                <div className="flex items-center gap-3">
                  <h3 className="shrink-0 font-alliance text-base font-normal text-foreground">
                    允许的身份验证方式
                  </h3>
                  <Separator className="flex-1" />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {loginMethods.map((method) => {
                    const isChecked = field.value.includes(method.value);
                    const MethodIcon = method.icon;

                    return (
                      <FieldLabel
                        key={method.value}
                        htmlFor={`login-method-${method.value}`}
                        className={cn(
                          "h-full transition-opacity",
                          !isChecked && "border-transparent opacity-60 hover:opacity-80"
                        )}
                      >
                        <Field orientation="horizontal" className="h-full items-center gap-2">
                          <div className="flex size-4 shrink-0 items-center justify-center text-muted">
                            {method.imageSrc ? (
                              <img
                                src={method.imageSrc}
                                alt=""
                                aria-hidden="true"
                                className="size-4 object-contain"
                              />
                            ) : (
                              MethodIcon && <MethodIcon className="size-4" />
                            )}
                          </div>
                          <FieldTitle className="h-4 text-sm leading-none">
                            {method.label}
                          </FieldTitle>
                          <Checkbox
                            id={`login-method-${method.value}`}
                            aria-label={method.label}
                            variant="project"
                            isChecked={isChecked}
                            onCheckedChange={(checked) => {
                              clearErrors("enabledLoginMethods");
                              field.onChange(
                                checked
                                  ? [...field.value, method.value]
                                  : field.value.filter((value) => value !== method.value)
                              );
                            }}
                          />
                        </Field>
                      </FieldLabel>
                    );
                  })}
                </div>
                <FieldDescription>
                  完成引导后，可在服务器控制台中配置 SAML、LDAP 和 OIDC。
                </FieldDescription>
                <FieldError>{errors.enabledLoginMethods?.message}</FieldError>
              </Field>
            )}
          />

          <AnimatedCollapse
            isOpen={values.signUpMode === SignUpMode.Anyone}
            contentClassName="-m-2 p-2"
          >
            <Controller
              control={control}
              name="allowedSignUpDomain"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="allowed-signup-domain" className="text-xs">
                    <span>
                      <span aria-hidden="true" className="mr-1 text-danger">
                        *
                      </span>
                      限制允许的邮箱域名{" "}
                      <span className="opacity-60">
                        （推荐，适用于所有注册方式）
                      </span>
                    </span>
                  </FieldLabel>
                  <Input
                    variant="outlined"
                    {...field}
                    id="allowed-signup-domain"
                    aria-describedby="allowed-signup-domain-feedback"
                    isError={Boolean(error)}
                    placeholder="acme.com, example.com"
                  />
                  <FieldFeedback
                    id="allowed-signup-domain-feedback"
                    description="留空则允许任何邮箱域名。"
                    error={error?.message}
                  />
                </Field>
              )}
            />
          </AnimatedCollapse>
        </FieldGroup>
      );
    }

    const enabledMethodLabels = loginMethods
      .filter(({ value }) => values.enabledLoginMethods.includes(value))
      .map(({ label }) => label)
      .join(", ");
    const allowedDomains = formatAllowedDomains(values.allowedSignUpDomain);
    let signUpSummary = "Anyone can sign up";
    if (values.signUpMode === SignUpMode.Disabled) {
      signUpSummary = "Invitation only";
    } else if (allowedDomains) {
      signUpSummary = `Signups limited to following domains: ${allowedDomains}`;
    }
    const reviewItems = [
      {
        step: SetupStep.Account,
        title: "超级管理员账户",
        description: [
          [values.firstName, values.lastName].filter(Boolean).join(" "),
          user.email ?? user.username
        ]
          .filter(Boolean)
          .join(" · ")
      },
      {
        step: SetupStep.Organization,
        title: "初始组织",
        description: `${values.organizationName} · ${values.organizationSlug}`
      },
      {
        step: SetupStep.Access,
        title: "用户访问权限",
        description: signUpSummary
      },
      {
        step: SetupStep.Access,
        title: "登录方式",
        description: enabledMethodLabels
      }
    ];

    return (
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {reviewItems.map((item, index) => (
          <button
            key={item.title}
            type="button"
            className={cn(
              "group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 p-4 text-left transition-colors hover:bg-container-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              index < reviewItems.length - 1 && "border-b border-border"
            )}
            onClick={() => setActiveStep(item.step)}
          >
            <Check className="mt-0.5 size-4 text-success" />
            <span>
              <span className="block text-sm font-medium text-foreground">{item.title}</span>
              <span className="block text-sm leading-relaxed text-muted">{item.description}</span>
            </span>
            <ChevronRight className="size-4 self-center text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
          </button>
        ))}
      </div>
    );
  };

  return (
    <OnboardingPageLayout
      variant="focused"
      currentStep={activeStepIndex + 1}
      totalSteps={steps.length}
      contentClassName="max-w-xl"
      showFooter={false}
      anchorBottomContent
      bottomContent={
        <div className="mx-auto flex w-full max-w-xl justify-between gap-3">
          {activeStepIndex > 0 && (
            <Button type="button" variant="outline" onClick={back}>
              <ChevronLeft />
              返回
            </Button>
          )}
          <Button
            type="submit"
            form={setupFormId}
            variant="project"
            isPending={isSubmitting || isCompleting}
            className={cn(activeStepIndex === 0 && "ml-auto")}
          >
            {activeStep === SetupStep.Review ? "完成设置" : "继续"}
          </Button>
        </div>
      }
    >
      <PageTitle title="配置您的实例" />
      <link rel="icon" href="/infisical.ico" />
      <AuthPagePanel>
        <form id={setupFormId} onSubmit={onSubmit}>
          <CardHeader className="mb-8 gap-2">
            <CardTitle className="font-alliance text-3xl leading-tight font-normal">
              {stepContent[activeStep].title}
            </CardTitle>
            <CardDescription className="font-sans text-base leading-relaxed">
              {stepContent[activeStep].description}
            </CardDescription>
          </CardHeader>

          <CardContent>{renderStep()}</CardContent>
        </form>
      </AuthPagePanel>
    </OnboardingPageLayout>
  );
};

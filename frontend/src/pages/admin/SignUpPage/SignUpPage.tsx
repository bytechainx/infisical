import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useRouter } from "@tanstack/react-router";
import axios from "axios";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { OnboardingPageLayout } from "@app/components/auth/OnboardingPageLayout";
import { PageTitle } from "@app/components/PageTitle";
import SecurityClient from "@app/components/utilities/SecurityClient";
import {
  Alert,
  AlertDescription,
  Button,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  Input
} from "@app/components/v3";
import { useCreateAdminUser, useSelectOrganization } from "@app/hooks/api";
import { SuperAdminErrorCode } from "@app/hooks/api/admin/types";
import { getBreachedPasswordMessage } from "@app/hooks/api/auth/errors";
import { GenericResourceNameSchema } from "@app/lib/schemas";

import { AdminSignUpFormData } from "./adminSignUpSchema";
import { AdminSignUpForm } from "./components/AdminSignUpForm";

enum BootstrapStep {
  Account,
  Organization
}

const organizationSchema = z.object({
  organizationName: GenericResourceNameSchema
});

type TOrganizationForm = z.infer<typeof organizationSchema>;

const stepContent = {
  [BootstrapStep.Account]: {
    title: "创建您的超级管理员账户",
    description: "使用此账户管理您的 Infisical 实例。"
  },
  [BootstrapStep.Organization]: {
    title: "创建您的组织",
    description: "为您的项目、密钥和团队设置首个工作空间。"
  }
} satisfies Record<BootstrapStep, { title: string; description: string }>;

export const SignUpPage = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(BootstrapStep.Account);
  const [accountData, setAccountData] = useState<AdminSignUpFormData>();
  const [formError, setFormError] = useState<string>();
  const [setupTokenError, setSetupTokenError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const { mutateAsync: createAdminUser, isPending } = useCreateAdminUser();
  const { mutateAsync: selectOrganization } = useSelectOrganization();
  const {
    formState: { errors },
    handleSubmit,
    register
  } = useForm<TOrganizationForm>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      organizationName: ""
    }
  });

  const handleAccountContinue = (values: AdminSignUpFormData) => {
    setAccountData(values);
    setFormError(undefined);
    setSetupTokenError(undefined);
    setPasswordError(undefined);
    setActiveStep(BootstrapStep.Organization);
  };

  const handleOrganizationSubmit = handleSubmit(async ({ organizationName }) => {
    if (!accountData) {
      setActiveStep(BootstrapStep.Account);
      return;
    }

    setFormError(undefined);

    try {
      const result = await createAdminUser({
        email: accountData.email,
        password: accountData.password,
        firstName: accountData.firstName,
        lastName: accountData.lastName || undefined,
        organizationName,
        setupToken: accountData.setupToken || undefined
      });

      SecurityClient.setToken(result.token);
      await selectOrganization({ organizationId: result.organization.id });
      localStorage.setItem("orgData.id", result.organization.id);
      await router.invalidate();
      await navigate({ to: "/admin/setup" });
    } catch (error) {
      const breachedPasswordMessage = getBreachedPasswordMessage(error);
      if (breachedPasswordMessage) {
        setPasswordError(breachedPasswordMessage);
        setActiveStep(BootstrapStep.Account);
        return;
      }
      const responseData = axios.isAxiosError<{ message?: string; error?: string }>(error)
        ? error.response?.data
        : undefined;

      if (responseData?.error === SuperAdminErrorCode.InvalidSetupToken) {
        setSetupTokenError(responseData.message || "The setup token is missing or incorrect.");
        setActiveStep(BootstrapStep.Account);
        return;
      }

      setFormError(responseData?.message || "Unable to create the instance. Please try again.");
    }
  });

  return (
    <OnboardingPageLayout currentStep={activeStep + 1} totalSteps={4}>
      <PageTitle title="设置您的实例" />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <AuthPagePanel>
        <CardHeader className="mb-6 gap-2">
          <CardTitle className="font-alliance text-2xl font-normal">
            {stepContent[activeStep].title}
          </CardTitle>
          <CardDescription className="font-sans text-base">
            {stepContent[activeStep].description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeStep === BootstrapStep.Account ? (
            <AdminSignUpForm
              defaultValues={accountData}
              setupTokenError={setupTokenError}
              passwordError={passwordError}
              onContinue={handleAccountContinue}
            />
          ) : (
            <form className="flex flex-col gap-6" noValidate onSubmit={handleOrganizationSubmit}>
              {formError && (
                <Alert variant="danger">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
              <Field data-invalid={Boolean(errors.organizationName)}>
                <Input
                  variant="outlined"
                  {...register("organizationName")}
                  id="admin-signup-organization"
                  aria-label="组织名称"
                  placeholder="组织名称"
                  autoComplete="organization"
                  autoFocus
                  isError={Boolean(errors.organizationName)}
                />
                {errors.organizationName ? (
                  <FieldError>{errors.organizationName.message}</FieldError>
                ) : null}
              </Field>
              <div className="flex justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveStep(BootstrapStep.Account)}
                >
                  <ChevronLeft />
                  返回
                </Button>
                <Button type="submit" variant="project" isPending={isPending}>
                  创建组织
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </AuthPagePanel>
    </OnboardingPageLayout>
  );
};

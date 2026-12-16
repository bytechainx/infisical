import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { useCreateOrg } from "@app/hooks/api";
import { submitSignupOnboarding, useSelectOrganization } from "@app/hooks/api/auth/queries";
import { GenericResourceNameSchema } from "@app/lib/schemas";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";

import styles from "../auth.module.css";

const formSchema = z.object({
  organizationName: GenericResourceNameSchema,
  attributionSource: z.string().trim().max(512).optional()
});

type OrgNameFormData = z.infer<typeof formSchema>;

type Props = {
  onComplete: (orgId: string) => void;
  callbackPort?: number;
  isPreview?: boolean;
};

export const OrgNameStep = ({ onComplete, callbackPort, isPreview }: Props) => {
  const navigate = useNavigate();
  const { mutateAsync: createOrg, isPending: isCreating } = useCreateOrg({ invalidate: false });
  const { mutateAsync: selectOrganization, isPending: isSelecting } = useSelectOrganization();
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<OrgNameFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { organizationName: "", attributionSource: "" }
  });

  const onSubmit = async ({ organizationName, attributionSource }: OrgNameFormData) => {
    if (isPreview) return;
    try {
      const organization = await createOrg({ name: organizationName });
      const { isMfaEnabled } = await selectOrganization({ organizationId: organization.id });
      if (isMfaEnabled) {
        navigate({
          to: v4Path("/login/select-organization"),
          search: { org_id: organization.id, callback_port: callbackPort }
        });
        return;
      }
      localStorage.setItem("orgData.id", organization.id);
      if (attributionSource) submitSignupOnboarding({ attributionSource }).catch(() => {});
      onComplete(organization.id);
    } catch {
      // The global mutation error handler reports the failure; stay on this step.
    }
  };

  return (
    <AuthPage
      pageTitle="Organization Setup"
      title="为您的组织命名"
      description="您可以随时重命名。"
      bottom={
        <span>
          注册即表示您同意我们的{" "}
          <a
            href="https://infisical.com/terms/cloud"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.link}
          >
            服务条款
          </a>{" "}
          和{" "}
          <a
            href="https://infisical.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.link}
          >
            隐私政策
          </a>
          .
        </span>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap={16}>
          <Field label="组织名称" error={errors.organizationName?.message}>
            <Input
              {...register("organizationName")}
              size="lg"
              maxLength={64}
              autoComplete="organization"
            />
          </Field>
          <Field label="您是从哪里了解到我们的？" optional>
            <Input
              {...register("attributionSource")}
              size="lg"
              autoComplete="off"
              placeholder="Hacker News、朋友推荐、GitHub"
              maxLength={512}
            />
          </Field>
          <Button
            type="submit"
            variant="accent"
            size="lg"
            className="w-full"
            loading={isCreating || isSelecting}
          >
            创建组织
          </Button>
        </Stack>
      </form>
    </AuthPage>
  );
};

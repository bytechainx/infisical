import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@infisical/cipher/ui/button";
import { Stack } from "@infisical/cipher/ui/layout";
import { Toaster, toast } from "@infisical/cipher/ui/sonner";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";

import { createPasswordSchema } from "@app/components/utilities/checks/password/passwordPolicy";
import { useServerConfig } from "@app/context";
import { TPasswordPolicy } from "@app/hooks/api/admin/types";
import { getBreachedPasswordMessage } from "@app/hooks/api/auth/errors";
import { useSetupPassword } from "@app/hooks/api/auth/queries";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";
import { NewPasswordFields } from "../components/NewPasswordFields";

const createSchema = (passwordPolicy: TPasswordPolicy) =>
  z
    .object({
      password: createPasswordSchema(passwordPolicy),
      confirmPassword: z.string().min(1, "请确认你的密码")
    })
    .refine(({ confirmPassword, password }) => confirmPassword === password, {
      message: "密码不匹配",
      path: ["confirmPassword"]
    });

type FormData = z.infer<ReturnType<typeof createSchema>>;

export const PasswordSetupPage = () => {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const { config } = useServerConfig();
  const {
    formState: { errors, isSubmitting, submitCount },
    handleSubmit,
    register,
    setError,
    watch
  } = useForm<FormData>({
    resolver: zodResolver(createSchema(config.passwordPolicy)),
    mode: "onChange",
    defaultValues: { password: "", confirmPassword: "" }
  });
  const search = useSearch({ from: "/v4/password-setup" });
  const navigate = useNavigate();
  const setupPassword = useSetupPassword();
  const password = watch("password");
  const confirmPassword = watch("confirmPassword");
  const email = search.to?.replace(" ", "+").trim();

  const handleSetPassword = async ({ password: nextPassword }: FormData) => {
    if (search.preview) return;
    try {
      await setupPassword.mutateAsync({ email, token: search.token, password: nextPassword });
      setIsRedirecting(true);
      toast.success("密码设置成功", { description: "正在重定向至登录..." });
      setTimeout(() => {
        window.location.href = v4Path("/login");
      }, 3000);
    } catch (error) {
      const breachedPasswordMessage = getBreachedPasswordMessage(error);
      if (breachedPasswordMessage) {
        setError("password", { type: "server", message: breachedPasswordMessage });
        return;
      }
      navigate({ to: "/personal-settings" });
    }
  };

  return (
    <>
      <AuthPage
        variant="focused"
        pageTitle="Set Password"
        title="设置密码"
        description="请将其妥善保存在安全的地方。"
      >
        <form onSubmit={handleSubmit(handleSetPassword)} noValidate>
          <Stack gap={16}>
            <NewPasswordFields
              register={register}
              errors={errors}
              password={password}
              confirmPassword={confirmPassword}
              policy={config.passwordPolicy}
              submitCount={submitCount}
            />
            <Button
              type="submit"
              variant="accent"
              size="lg"
              className="w-full"
              loading={isSubmitting || setupPassword.isPending || isRedirecting}
            >
              设置密码
            </Button>
          </Stack>
        </form>
      </AuthPage>
      <Toaster />
    </>
  );
};

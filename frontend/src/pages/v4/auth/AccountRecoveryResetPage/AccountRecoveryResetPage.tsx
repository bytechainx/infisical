import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { toast } from "@infisical/cipher/ui/sonner";
import { Text } from "@infisical/cipher/ui/text";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";

import { createPasswordSchema } from "@app/components/utilities/checks/password/passwordPolicy";
import { useServerConfig } from "@app/context";
import {
  useEnableEmailAuthAccountRecovery,
  useResetPasswordV2,
  useVerifyAccountRecoveryEmail
} from "@app/hooks/api";
import { TPasswordPolicy } from "@app/hooks/api/admin/types";
import { getBreachedPasswordMessage } from "@app/hooks/api/auth/errors";
import { UserEncryptionVersion } from "@app/hooks/api/auth/types";
import { AuthMethod } from "@app/hooks/api/users/types";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";
import { NewPasswordFields } from "../components/NewPasswordFields";
import { useAuthPreview } from "../preview";

import styles from "../auth.module.css";

enum Steps {
  ConfirmEmail = 1,
  SelectRecoveryMethod = 2,
  InputBackupKey = 3,
  EnterNewPassword = 4
}

enum RecoveryMethod {
  ChangePassword = "change-password",
  DomainOrSSOChange = "domain-or-sso-change"
}

const PREVIEW_STEPS: Record<string, Steps> = {
  confirm: Steps.ConfirmEmail,
  method: Steps.SelectRecoveryMethod,
  password: Steps.EnterNewPassword
};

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

const EnterPasswordStep = ({
  verificationToken,
  onComplete,
  onBack,
  isPreview
}: {
  verificationToken: string;
  onComplete: () => void;
  onBack: () => void;
  isPreview: boolean;
}) => {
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
  const password = watch("password");
  const confirmPassword = watch("confirmPassword");
  const { mutateAsync: resetPasswordV2, isPending } = useResetPasswordV2();

  const handlePasswordReset = async ({ password: nextPassword }: FormData) => {
    if (isPreview) return;
    try {
      await resetPasswordV2({ newPassword: nextPassword, verificationToken });
    } catch (error) {
      const breachedPasswordMessage = getBreachedPasswordMessage(error);
      if (!breachedPasswordMessage) throw error;
      setError("password", { type: "server", message: breachedPasswordMessage });
      return;
    }
    onComplete();
  };

  return (
    <AuthPage
      variant="focused"
      pageTitle="Account Recovery"
      title="输入新密码"
      titleAction={
        <Button type="button" variant="link" onClick={onBack}>
          返回
        </Button>
      }
    >
      <form onSubmit={handleSubmit(handlePasswordReset)} noValidate>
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
            loading={isSubmitting || isPending}
          >
            更改密码
          </Button>
        </Stack>
      </form>
    </AuthPage>
  );
};

export const AccountRecoveryResetPage = () => {
  const preview = useAuthPreview();
  const isPreview = Boolean(preview);
  const navigate = useNavigate();
  const { token, to } = useSearch({ from: "/v4/_v4-auth/account-recovery-reset" });
  const email = isPreview ? "ada@acme.dev" : to;
  const [userDetails, setUserDetails] = useState({
    verificationToken: "",
    hasEmailAuthEnabled: preview === "method",
    userEncryptionVersion: UserEncryptionVersion.V1
  });
  const [step, setStep] = useState<Steps>(
    (preview && PREVIEW_STEPS[preview]) || Steps.ConfirmEmail
  );
  const [isEnableEmailAuthOpen, setIsEnableEmailAuthOpen] = useState(false);
  const { mutateAsync: verifyRecoveryEmail, isPending: isVerifying } =
    useVerifyAccountRecoveryEmail();
  const enableEmailAuth = useEnableEmailAuthAccountRecovery();

  const handleRecoveryMethodSelect = (method: RecoveryMethod) => {
    if (method === RecoveryMethod.ChangePassword) {
      setStep(
        userDetails.userEncryptionVersion === UserEncryptionVersion.V2
          ? Steps.EnterNewPassword
          : Steps.InputBackupKey
      );
    } else {
      setIsEnableEmailAuthOpen(true);
    }
  };

  const handleEnableEmailAuth = async () => {
    await enableEmailAuth.mutateAsync(userDetails.verificationToken);
    setUserDetails((prev) => ({ ...prev, hasEmailAuthEnabled: true }));
    setIsEnableEmailAuthOpen(false);
    toast.success("已为您的账户启用邮箱认证。");
  };

  const handleConfirmEmail = async () => {
    if (isPreview) return;
    try {
      const response = await verifyRecoveryEmail({ email, code: token });
      setUserDetails((prev) => ({
        ...prev,
        verificationToken: response.token,
        userEncryptionVersion: response.userEncryptionVersion,
        hasEmailAuthEnabled: response.user.authMethods.includes(AuthMethod.EMAIL)
      }));
      setStep(Steps.SelectRecoveryMethod);
    } catch (err) {
      console.log("ERROR", err);
      navigate({ to: v4Path("/email-not-verified") });
    }
  };

  if (step === Steps.EnterNewPassword) {
    return (
      <EnterPasswordStep
        verificationToken={userDetails.verificationToken}
        onComplete={() => navigate({ to: v4Path("/login") })}
        onBack={() => setStep(Steps.SelectRecoveryMethod)}
        isPreview={isPreview}
      />
    );
  }

  if (step === Steps.ConfirmEmail) {
    return (
      <AuthPage
        variant="focused"
        pageTitle="Account Recovery"
        title="确认您的邮箱"
        description={
          <>
            为以下用户恢复账户： <span className={styles.recipient}>{email}</span>
          </>
        }
      >
        <Button
          type="button"
          variant="accent"
          size="lg"
          className="w-full"
          loading={isVerifying}
          onClick={handleConfirmEmail}
        >
          确认邮箱
        </Button>
      </AuthPage>
    );
  }

  const methods = [
    {
      method: RecoveryMethod.ChangePassword,
      label: "更改您的密码",
      description: "如果您通常使用邮箱和密码登录，请使用此方式。",
      disabledReason: userDetails.hasEmailAuthEnabled
        ? undefined
        : "You need email sign-in enabled to use this recovery method."
    },
    {
      method: RecoveryMethod.DomainOrSSOChange,
      label: "域名或 SSO 更改",
      description:
        "如果您之前仅通过 Google 或 SSO 登录，且在公司域名变更后失去了该账户，请使用此方式。",
      disabledReason: userDetails.hasEmailAuthEnabled
        ? "You already have email sign-in enabled."
        : undefined
    }
  ];

  return (
    <AuthPage
      variant="focused"
      pageTitle="Account Recovery"
      title="恢复您的账户"
      description={
        <>
          已验证邮箱： <span className={styles.recipient}>{email}</span>
        </>
      }
      wide
    >
      <List label="恢复方式">
        {methods.map(({ method, label, description, disabledReason }) => (
          <ListRow
            key={method}
            value={method}
            label={label}
            title={label}
            description={disabledReason ? `${description} ${disabledReason}` : description}
            media={<Icon name="key" size={18} />}
            disabled={Boolean(disabledReason)}
            onClick={() => handleRecoveryMethodSelect(method)}
            actions={<Icon name="chev-right" size={16} />}
          />
        ))}
      </List>
      <Text muted>
        如果贵公司更改了邮箱域名，且您之前使用 Google 登录，请选择“域名或 SSO 变更”为您的新邮箱设置密码。
      </Text>
      <AlertDialog open={isEnableEmailAuthOpen} onOpenChange={setIsEnableEmailAuthOpen}>
        <AlertDialogContent confirmText="启用" pending={enableEmailAuth.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>启用邮箱认证</AlertDialogTitle>
            <AlertDialogDescription>
              启用邮箱和密码登录： {email}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="accent"
              onClick={(event) => {
                event.preventDefault();
                handleEnableEmailAuth();
              }}
            >
              启用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AuthPage>
  );
};

import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  VerificationCodeForm
} from "@app/components/v3";
import { useUser } from "@app/context";
import {
  useRequestEmailChangeOTP,
  useUpdateUserEmail,
  useVerifyCurrentEmailOTP
} from "@app/hooks/api/users";
import { clearSession } from "@app/hooks/api/users/queries";
import { AuthMethod } from "@app/hooks/api/users/types";

const emailSchema = z
  .object({
    newEmail: z.string().email("请输入有效的电子邮件地址")
  })
  .required();

export type EmailFormData = z.infer<typeof emailSchema>;

type OtpStep = "currentEmail" | "newEmail";

export const ChangeEmailSection = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const hasEmailAuth = user?.authMethods?.includes(AuthMethod.EMAIL) ?? false;
  const [otpStep, setOtpStep] = useState<OtpStep | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [typedOTP, setTypedOTP] = useState("");
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    },
    []
  );

  const emailForm = useForm<EmailFormData>({
    defaultValues: { newEmail: "" },
    resolver: zodResolver(emailSchema)
  });

  const { mutateAsync: requestEmailChangeOTP, isPending: isRequestingOTP } =
    useRequestEmailChangeOTP();
  const { mutateAsync: verifyCurrentEmailOTP, isPending: isVerifyingCurrent } =
    useVerifyCurrentEmailOTP();
  const { mutateAsync: updateUserEmail, isPending: isUpdatingEmail } = useUpdateUserEmail();

  const watchedEmail = useWatch({
    control: emailForm.control,
    name: "newEmail",
    defaultValue: ""
  });

  const isEmailValid = (email: string): boolean => {
    try {
      emailSchema.parse({ newEmail: email });
      return true;
    } catch {
      return false;
    }
  };

  const closeOtpModal = () => {
    setOtpStep(null);
    setTypedOTP("");
  };

  const resetFlow = () => {
    closeOtpModal();
    setPendingEmail("");
    emailForm.reset();
  };

  const handleEmailSubmit = async ({ newEmail }: EmailFormData) => {
    if (newEmail.toLowerCase() === user?.email?.toLowerCase()) {
      createNotification({
        text: "新邮箱必须与当前邮箱不同",
        type: "error"
      });
      return;
    }

    await requestEmailChangeOTP({ newEmail });

    setPendingEmail(newEmail);
    setTypedOTP("");
    setOtpStep("currentEmail");

    createNotification({
      text: "验证码已发送至您当前的电子邮箱。",
      type: "success"
    });
  };

  const handleCurrentOtpSubmit = async () => {
    if (typedOTP.length !== 6) {
      createNotification({
        text: "请输入完整的 6 位验证码",
        type: "error"
      });
      return;
    }

    try {
      await verifyCurrentEmailOTP({ otpCode: typedOTP });
    } catch {
      // The OTP token is single-use (triesLeft = 1) — any failure consumes it server-side,
      // so the user must restart the flow to request a fresh code.
      resetFlow();
      return;
    }

    setTypedOTP("");
    setOtpStep("newEmail");

    createNotification({
      text: "已确认。请查看您新邮箱的收件箱以继续。",
      type: "success"
    });
  };

  const handleNewOtpSubmit = async () => {
    if (typedOTP.length !== 6) {
      createNotification({
        text: "请输入完整的 6 位验证码",
        type: "error"
      });
      return;
    }

    try {
      await updateUserEmail({ newEmail: pendingEmail, otpCode: typedOTP });
    } catch {
      resetFlow();
      return;
    }

    createNotification({
      text: "邮箱更新成功。即将为您重定向至登录页面。",
      type: "success"
    });

    resetFlow();
    clearSession();

    redirectTimer.current = setTimeout(() => {
      navigate({ to: "/login" });
    }, 2000);
  };

  const isOtpModalOpen = otpStep !== null;
  const otpRecipient = otpStep === "currentEmail" ? (user?.email ?? "") : pendingEmail;
  const otpDescription =
    otpStep === "currentEmail"
      ? "Enter the 6-digit code sent to your current email."
      : "Enter the 6-digit code sent to your new email.";
  const otpTitle =
    otpStep === "currentEmail" ? "Confirm from current email" : "Confirm from new email";
  const isOtpSubmitLoading = otpStep === "currentEmail" ? isVerifyingCurrent : isUpdatingEmail;
  const onOtpSubmit = otpStep === "currentEmail" ? handleCurrentOtpSubmit : handleNewOtpSubmit;

  return (
    <>
      <form onSubmit={emailForm.handleSubmit(handleEmailSubmit)}>
        <Card className="gap-0 overflow-hidden p-0">
          <CardHeader className="p-6">
            <CardTitle className="font-alliance">更改邮箱</CardTitle>
            <CardDescription>
              验证您当前和新的电子邮箱。更改成功后您将退出登录。
            </CardDescription>
          </CardHeader>
          <CardContent className="max-w-md px-6 pb-6">
            <Controller
              control={emailForm.control}
              name="newEmail"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="new-email-address">新电子邮件地址</FieldLabel>
                  <Input
                    id="new-email-address"
                    {...field}
                    placeholder="输入新电子邮箱地址"
                    type="email"
                    autoComplete="email"
                    aria-invalid={Boolean(error)}
                  />
                  <FieldDescription>
                    {hasEmailAuth
                      ? "更改后邮箱认证仍将保持启用状态。"
                      : "邮箱认证将自动启用。使用新邮箱登录后，您可以随时进行更改。"}
                  </FieldDescription>
                  <FieldError errors={[error]} />
                </Field>
              )}
            />
          </CardContent>
          <CardFooter className="min-h-8 justify-end border-t border-neutral/15 bg-neutral/5 p-4 pl-6">
            <Button
              type="submit"
              variant="neutral"
              size="sm"
              isPending={isRequestingOTP}
              isDisabled={!isEmailValid(watchedEmail) || isOtpModalOpen}
            >
              发送验证码
            </Button>
          </CardFooter>
        </Card>
      </form>

      <Dialog
        open={isOtpModalOpen}
        onOpenChange={(open) => {
          if (!open && !isOtpSubmitLoading) closeOtpModal();
        }}
      >
        <DialogContent
          className="sm:max-w-md"
          onEscapeKeyDown={(event) => isOtpSubmitLoading && event.preventDefault()}
          onInteractOutside={(event) => isOtpSubmitLoading && event.preventDefault()}
          showCloseButton={!isOtpSubmitLoading}
        >
          <DialogHeader>
            <DialogTitle>{otpTitle}</DialogTitle>
            <DialogDescription>
              {otpDescription} <span className="font-medium text-foreground">{otpRecipient}</span>
            </DialogDescription>
          </DialogHeader>
          <VerificationCodeForm
            key={otpStep ?? "closed"}
            name="email-change-verification-code"
            value={typedOTP}
            onChange={setTypedOTP}
            onSubmit={onOtpSubmit}
            submitVariant="neutral"
            isPending={isOtpSubmitLoading}
          >
            {otpStep === "newEmail" && (
              <p className="text-center text-xs text-muted">
                未收到验证码？如果新地址已属于另一个 Infisical 账户，我们已向该地址发送邮件说明无法完成更改的原因。
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeOtpModal}
                isDisabled={isOtpSubmitLoading}
              >
                取消
              </Button>
            </DialogFooter>
          </VerificationCodeForm>
        </DialogContent>
      </Dialog>
    </>
  );
};

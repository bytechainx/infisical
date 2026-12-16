import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { PasswordField } from "@app/components/auth/PasswordField";
import { createNotification } from "@app/components/notifications";
import { createPasswordSchema } from "@app/components/utilities/checks/password/passwordPolicy";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useServerConfig, useUser } from "@app/context";
import { TPasswordPolicy } from "@app/hooks/api/admin/types";
import { getBreachedPasswordMessage } from "@app/hooks/api/auth/errors";
import { useResetUserPasswordV2, useSendPasswordSetupEmail } from "@app/hooks/api/auth/queries";
import { UserEncryptionVersion } from "@app/hooks/api/auth/types";
import { clearSession } from "@app/hooks/api/users/queries";

const createSchema = (passwordPolicy: TPasswordPolicy) =>
  z.object({
    oldPassword: z.string().min(1, "必须填写当前密码"),
    newPassword: createPasswordSchema(passwordPolicy)
  });

export type FormData = z.infer<ReturnType<typeof createSchema>>;

export const ChangePasswordSection = () => {
  const navigate = useNavigate();

  const { user } = useUser();
  const { config } = useServerConfig();
  const {
    reset,
    control,
    handleSubmit,
    register,
    setError,
    watch,
    formState: { errors, isSubmitting, submitCount }
  } = useForm<FormData>({
    defaultValues: {
      oldPassword: "",
      newPassword: ""
    },
    resolver: zodResolver(createSchema(config.passwordPolicy)),
    mode: "onChange"
  });
  const newPassword = watch("newPassword");
  const sendSetupPasswordEmail = useSendPasswordSetupEmail();
  const { mutateAsync: resetPasswordV2 } = useResetUserPasswordV2();

  const onFormSubmit = async ({ oldPassword, newPassword: submittedPassword }: FormData) => {
    try {
      if (user.encryptionVersion !== UserEncryptionVersion.V2) {
        createNotification({
          text: "旧版加密方案不支持更改密码，请联系技术支持。",
          type: "error"
        });

        return;
      }

      await resetPasswordV2({
        oldPassword,
        newPassword: submittedPassword
      });
      clearSession();

      createNotification({
        text: "密码已更改。",
        type: "success"
      });

      reset();
      navigate({ to: "/login" });
    } catch (error) {
      const breachedPasswordMessage = getBreachedPasswordMessage(error);
      if (breachedPasswordMessage) {
        setError("newPassword", { type: "server", message: breachedPasswordMessage });
        return;
      }
      createNotification({
        text: "更改密码失败。",
        type: "error"
      });
    }
  };

  const onSetupPassword = async () => {
    try {
      await sendSetupPasswordEmail.mutateAsync();
      createNotification({
        title: "密码设置邮件已发送",
        text: "请查收邮件以继续设置密码。",
        type: "info"
      });
    } catch {
      createNotification({
        text: "发送密码设置邮件失败。",
        type: "error"
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)}>
      <Card className="gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">更改密码</CardTitle>
          <CardDescription>
            更改密码将在更新成功后退出当前会话。
          </CardDescription>
        </CardHeader>
        <CardContent className="max-w-md px-6 pb-6">
          <FieldGroup>
            <Controller
              defaultValue=""
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="change-password-current-password">
                    当前密码
                  </FieldLabel>
                  <Input
                    id="change-password-current-password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={Boolean(error)}
                    {...field}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )}
              control={control}
              name="oldPassword"
            />
            <PasswordField
              id="change-password-new-password"
              label="新密码"
              value={newPassword}
              policy={config.passwordPolicy}
              registration={register("newPassword")}
              error={errors.newPassword}
              submitCount={submitCount}
            />
          </FieldGroup>
        </CardContent>
        <CardFooter className="min-h-8 flex-wrap justify-end gap-2 border-t border-neutral/15 bg-neutral/5 p-4 pl-6">
          <Button type="submit" variant="neutral" size="sm" isPending={isSubmitting}>
            更改密码
          </Button>
          <Button
            onClick={onSetupPassword}
            type="button"
            variant="outline"
            size="sm"
            isPending={sendSetupPasswordEmail.isPending}
          >
            邮箱设置链接
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};

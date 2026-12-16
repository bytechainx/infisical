import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { toast } from "@infisical/cipher/ui/sonner";
import { Switch } from "@infisical/cipher/ui/switch";
import { Text } from "@infisical/cipher/ui/text";
import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { z } from "zod";

import { createPasswordSchema } from "@app/components/utilities/checks/password/passwordPolicy";
import { LoginMethod } from "@app/hooks/api/admin/types";
import { getBreachedPasswordMessage } from "@app/hooks/api/auth/errors";
import { UserEncryptionVersion } from "@app/hooks/api/auth/types";
import { AuthMethod } from "@app/hooks/api/users/types";

import { failed } from "../../access/toast";
import { CodeForm } from "../../auth/components/CodeForm";
import { PasswordField } from "../../auth/components/PasswordField";
import { PasswordInput } from "../../auth/components/PasswordInput";
import { ProviderMark } from "../../auth/components/ProviderButton";
import { type PersonalUser, usePersonalSettings } from "../../data/personal/contract";
import { orgHref, v4Path } from "../../links";
import { resolveV4Href } from "../../resolveV4Href";
import { TwoFactorCard } from "./TwoFactorCard";

const authMethodOptions = [
  { label: "邮箱", value: AuthMethod.EMAIL, loginMethod: LoginMethod.EMAIL },
  { label: "Google", value: AuthMethod.GOOGLE, loginMethod: LoginMethod.GOOGLE },
  { label: "GitHub", value: AuthMethod.GITHUB, loginMethod: LoginMethod.GITHUB },
  { label: "GitLab", value: AuthMethod.GITLAB, loginMethod: LoginMethod.GITLAB }
];

const useLoginHref = () => {
  const { v4Mode } = useRouteContext({ from: "/v4/personal-settings" });
  return v4Mode === "demo" ? orgHref("demo", "/projects") : resolveV4Href(v4Path("/login"), v4Mode);
};

const AuthMethods = ({ user }: { user: PersonalUser }) => {
  const personal = usePersonalSettings();
  const { enabledLoginMethods } = personal.useServerConfig();
  const updateAuthMethods = personal.useUpdateAuthMethods();
  const [authMethods, setAuthMethods] = useState(user.authMethods);
  const [pending, setPending] = useState(false);
  const currentAuthMethod = personal.getCurrentAuthMethod();

  useEffect(() => setAuthMethods(user.authMethods), [user.authMethods]);

  const toggle = async (method: (typeof authMethodOptions)[number], enabled: boolean) => {
    setPending(true);
    try {
      const updated = await updateAuthMethods.mutateAsync({
        authMethods: enabled
          ? [...authMethods, method.value]
          : authMethods.filter((entry) => entry !== method.value)
      });
      setAuthMethods(updated.authMethods);
      toast.success(`${method.label} 身份验证 ${enabled ? "enabled" : "disabled"}`);
    } catch (cause) {
      failed(`Failed to update ${method.label} authentication`, cause);
    } finally {
      setPending(false);
    }
  };

  return (
    <SettingsCard
      flush
      title="身份验证方式"
      description="可使用相同电子邮件地址登录您账户的提供商。"
    >
      <List label="身份验证方式">
        {authMethodOptions
          .filter(
            (option) => !enabledLoginMethods || enabledLoginMethods.includes(option.loginMethod)
          )
          .map((option) => {
            const enabled = authMethods.includes(option.value);
            const onlyMethod = enabled && authMethods.length === 1;
            return (
              <ListRow
                key={option.value}
                value={option.value}
                label={option.label}
                title={option.label}
                media={<ProviderMark provider={option.value} />}
                badge={
                  currentAuthMethod === option.value && <Badge tone="soft">当前会话</Badge>
                }
                description={
                  onlyMethod ? "请至少保留一种身份验证方法处于启用状态。" : undefined
                }
                actions={
                  <Switch
                    aria-label={`允许使用 ${option.label} 登录`}
                    checked={enabled}
                    disabled={pending || onlyMethod}
                    onChange={(checked) => toggle(option, checked)}
                  />
                }
              />
            );
          })}
      </List>
    </SettingsCard>
  );
};

const ChangePassword = ({ user }: { user: PersonalUser }) => {
  const navigate = useNavigate();
  const personal = usePersonalSettings();
  const loginHref = useLoginHref();
  const { passwordPolicy } = personal.useServerConfig();
  const changePassword = personal.useChangePassword();
  const sendSetupEmail = personal.useSendPasswordSetupEmail();
  const [sending, setSending] = useState(false);
  const form = useForm({
    defaultValues: { oldPassword: "", newPassword: "" },
    resolver: zodResolver(
      z.object({
        oldPassword: z.string().min(1, "必须填写当前密码"),
        newPassword: createPasswordSchema(passwordPolicy)
      })
    ),
    mode: "onChange"
  });
  const oldPassword = form.watch("oldPassword");
  const newPassword = form.watch("newPassword");
  const { errors, submitCount } = form.formState;

  const save = async () => {
    const valid = await form.trigger();
    if (!valid) {
      failed("Fix the highlighted fields, then try again.");
      return;
    }
    if (user.encryptionVersion !== UserEncryptionVersion.V2) {
      failed("Legacy encryption scheme not supported for changing password. Contact support.");
      return;
    }
    try {
      await changePassword.mutateAsync({ oldPassword, newPassword });
    } catch (cause) {
      const breachedPasswordMessage = getBreachedPasswordMessage(cause);
      if (breachedPasswordMessage) {
        form.setError("newPassword", { type: "server", message: breachedPasswordMessage });
        return;
      }
      failed("Failed to change password", cause);
      return;
    }
    toast.success("密码已更改");
    form.reset();
    personal.endSession();
    navigate({ href: loginHref });
  };

  const emailSetupLink = async () => {
    setSending(true);
    try {
      await sendSetupEmail.mutateAsync();
      toast.info("密码设置邮件已发送", {
        description: "请查收邮件以继续设置密码。"
      });
    } catch (cause) {
      failed("Failed to send password setup email", cause);
    } finally {
      setSending(false);
    }
  };

  return (
    <SettingsCard
      title="更改密码"
      description="更改密码将退出当前会话。"
      action={
        <Button variant="outline" size="xs" loading={sending} onClick={emailSetupLink}>
          邮箱设置链接
        </Button>
      }
      saveLabel="Change password"
      dirty={Boolean(oldPassword || newPassword)}
      onDiscard={() => form.reset()}
      onSave={save}
    >
      <Stack gap={16}>
        <Field label="当前密码" error={errors.oldPassword?.message}>
          <PasswordInput
            {...form.register("oldPassword")}
            placeholder=""
            autoComplete="current-password"
            invalid={Boolean(errors.oldPassword)}
          />
        </Field>
        <PasswordField
          label="新密码"
          value={newPassword}
          policy={passwordPolicy}
          serverError={
            errors.newPassword?.type === "server" ? errors.newPassword.message : undefined
          }
          registration={form.register("newPassword")}
          error={errors.newPassword?.message}
          submitCount={submitCount}
        />
      </Stack>
    </SettingsCard>
  );
};

type OtpStep = "currentEmail" | "newEmail";

const emailSchema = z.string().email("输入有效的电子邮箱地址。");

const ChangeEmail = ({ user }: { user: PersonalUser }) => {
  const navigate = useNavigate();
  const personal = usePersonalSettings();
  const loginHref = useLoginHref();
  const requestChange = personal.useRequestEmailChange();
  const verifyCurrent = personal.useVerifyCurrentEmail();
  const updateEmail = personal.useUpdateEmail();
  const [newEmail, setNewEmail] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [step, setStep] = useState<OtpStep | null>(null);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hasEmailAuth = user.authMethods.includes(AuthMethod.EMAIL);

  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  const resetFlow = () => {
    setStep(null);
    setCode("");
    setPendingEmail("");
    setNewEmail("");
  };

  const sendCode = async () => {
    const parsed = emailSchema.safeParse(newEmail.trim());
    if (!parsed.success) {
      failed(parsed.error.issues[0].message);
      return;
    }
    if (parsed.data.toLowerCase() === user.email?.toLowerCase()) {
      failed("New email must be different from current email.");
      return;
    }
    try {
      await requestChange.mutateAsync({ newEmail: parsed.data });
    } catch (cause) {
      failed("Failed to send the verification code", cause);
      return;
    }
    setPendingEmail(parsed.data);
    setCode("");
    setStep("currentEmail");
    toast.success("验证码已发送至您当前的电子邮箱");
  };

  const submitCode = async () => {
    setVerifying(true);
    try {
      if (step === "currentEmail") {
        await verifyCurrent.mutateAsync({ otpCode: code });
        setCode("");
        setStep("newEmail");
        toast.success("已确认。请查看您新邮箱的收件箱以继续。");
        return;
      }
      await updateEmail.mutateAsync({ newEmail: pendingEmail, otpCode: code });
      toast.success("邮箱已更新。即将为您重定向至登录页面。");
      resetFlow();
      personal.endSession();
      redirectTimer.current = setTimeout(() => navigate({ href: loginHref }), 2000);
    } catch (cause) {
      failed("Verification failed. Request a new code to try again.", cause);
      resetFlow();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <>
      <SettingsCard
        title="更改邮箱"
        description="验证您当前和新的电子邮箱。更改成功后您将退出登录。"
        saveLabel="Send verification code"
        dirty={emailSchema.safeParse(newEmail.trim()).success && step === null}
        onDiscard={() => setNewEmail("")}
        onSave={sendCode}
      >
        <Field
          label="新电子邮件地址"
          description={
            hasEmailAuth
              ? "更改后邮箱认证仍将保持启用状态。"
              : "邮箱认证将自动启用。使用新邮箱登录后，您可以随时进行更改。"
          }
        >
          <Input
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
          />
        </Field>
      </SettingsCard>
      <Dialog open={step !== null} onOpenChange={(open) => !open && !verifying && setStep(null)}>
        <DialogContent pending={verifying}>
          <DialogHeader>
            <DialogTitle>
              {step === "currentEmail" ? "从当前邮箱确认" : "从新邮箱确认"}
            </DialogTitle>
            <DialogDescription>
              输入发送至以下地址的 6 位验证码：{" "}
              {step === "currentEmail" ? (user.email ?? "您当前的邮箱") : pendingEmail}.
            </DialogDescription>
          </DialogHeader>
          <CodeForm
            key={step ?? "closed"}
            label="验证码"
            value={code}
            onChange={setCode}
            onSubmit={submitCode}
            isPending={verifying}
          >
            {step === "newEmail" && (
              <Text muted>
                未收到验证码？如果新地址已属于另一个 Infisical 账户，我们已向该地址发送邮件说明无法完成更改的原因。
              </Text>
            )}
          </CodeForm>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const AuthenticationTab = () => {
  const personal = usePersonalSettings();
  const { data: user, isPending, error, refetch } = personal.useUser();

  if (error)
    return (
      <Alert
        tone="bad"
        title="无法加载认证设置"
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            重试
          </Button>
        }
      >
        请检查您的连接并重试。
      </Alert>
    );

  if (isPending || !user)
    return (
      <Stack gap={24}>
        <SettingsCard title="双因素认证" loading />
        <SettingsCard title="身份验证方式" loading />
      </Stack>
    );

  const isLdap = user.authMethods.includes(AuthMethod.LDAP);

  return (
    <Stack gap={24}>
      {!isLdap && <TwoFactorCard user={user} />}
      {!isLdap && <AuthMethods user={user} />}
      <ChangePassword user={user} />
      {!isLdap && <ChangeEmail user={user} />}
    </Stack>
  );
};

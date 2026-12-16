import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { Button, CardContent, CardHeader, CardTitle, IconButton, Input } from "@app/components/v3";
import { useServerConfig } from "@app/context";
import { LoginMethod } from "@app/hooks/api/admin/types";
import { loginLDAPRedirect } from "@app/hooks/api/auth/queries";
import { getLastLoginOrganizationSlug, useLastLogin } from "@app/hooks/useLastLogin";

export const LoginLdapPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { config } = useServerConfig();
  const { lastLogin, saveLastLogin } = useLastLogin();
  const {
    callback_port: callbackPort,
    is_admin_login: isAdminLogin,
    organizationSlug: passedOrgSlug,
    username: passedUsername
  } = useSearch({ from: "/_restrict-login-signup/login/ldap" });

  const lastLoginSlug = getLastLoginOrganizationSlug(lastLogin) || "";

  const [organizationSlug, setOrganizationSlug] = useState(
    config.defaultAuthOrgSlug || passedOrgSlug || lastLoginSlug
  );
  const [username, setUsername] = useState(passedUsername || "");
  const [password, setPassword] = useState("");
  const isFormValid = Boolean(organizationSlug.trim() && username.trim() && password);

  const handleBackToLogin = () => navigate({ to: isAdminLogin ? "/login/admin" : "/login" });

  const handleSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { nextUrl } = await loginLDAPRedirect({
        organizationSlug,
        username,
        password,
        callbackPort
      });

      if (!nextUrl) {
        createNotification({
          text: "登录失败，请核对凭据后重试。",
          type: "error"
        });

        return;
      }

      saveLastLogin({ method: LoginMethod.LDAP, organizationSlug });

      createNotification({
        text: "登录成功",
        type: "success"
      });

      window.open(nextUrl);
      window.close();
    } catch {
      createNotification({
        text: "登录失败，请核对凭据后重试。",
        type: "error"
      });
    }
  };

  return (
    <AuthPageLayout variant="focused">
      <PageTitle title={t("login.title")} />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <meta property="og:title" content={t("login.og-title") ?? ""} />
      <meta name="og:description" content={t("login.og-description") ?? ""} />
      <form onSubmit={handleSubmission} className="mx-auto w-full max-w-sm">
        <AuthPagePanel>
          <CardHeader className="mb-4 gap-4">
            <div className="flex items-center gap-1.5">
              <IconButton
                aria-label="返回登录"
                variant="ghost-muted"
                size="xs"
                className="-ml-2"
                onClick={handleBackToLogin}
              >
                <ChevronLeft />
              </IconButton>
              <CardTitle className="ml-0.5 bg-linear-to-b from-foreground-inverse to-foreground-soft bg-clip-text font-alliance text-2xl font-normal text-transparent">
                LDAP 登录
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!config.defaultAuthOrgSlug && !passedOrgSlug && (
              <Input
                variant="outlined"
                value={organizationSlug}
                onChange={(e) => setOrganizationSlug(e.target.value)}
                type="text"
                placeholder="输入您的组织 Slug..."
                required
                className="h-10"
              />
            )}
            <Input
              variant="outlined"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              type="text"
              autoComplete="username"
              placeholder="输入您的 LDAP 用户名..."
              required
              disabled={passedUsername !== undefined}
              className="h-10"
            />
            <Input
              variant="outlined"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="输入您的 LDAP 密码..."
              required
              autoComplete="current-password"
              className="h-10"
            />
            <Button type="submit" variant="project" size="lg" isFullWidth isDisabled={!isFormValid}>
              使用 LDAP 继续
            </Button>
          </CardContent>
        </AuthPagePanel>
      </form>
    </AuthPageLayout>
  );
};

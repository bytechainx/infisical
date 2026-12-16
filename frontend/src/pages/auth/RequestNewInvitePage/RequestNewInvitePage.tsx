import { Link, useSearch } from "@tanstack/react-router";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { PageTitle } from "@app/components/PageTitle";
import { Button, CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";

/**
 * This is the page that shows up when a user's invitation
 * to join a project/organization on Infisical has expired
 * or when the user is already a member of the organization
 */
export const RequestNewInvitePage = () => {
  const { reason } = useSearch({ from: "/_restrict-login-signup/requestnewinvite" });
  const isAlreadyMember = reason === "already_member";

  return (
    <AuthPageLayout variant="focused">
      <PageTitle title={isAlreadyMember ? "已是成员" : "请求新邀请"} />
      <link rel="icon" href="/infisical.ico" />
      <AuthPagePanel>
        <CardHeader className="mb-6 gap-2 text-center">
          <CardTitle>
            {isAlreadyMember ? "邀请已被接受" : "您的邀请已过期"}
          </CardTitle>
          <CardDescription>
            {isAlreadyMember
              ? "您已是此组织的成员。"
              : "请联系您的管理员向您发送新的邀请。"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="project" size="lg" isFullWidth>
            <Link to="/login">前往登录</Link>
          </Button>
        </CardContent>
      </AuthPagePanel>
    </AuthPageLayout>
  );
};

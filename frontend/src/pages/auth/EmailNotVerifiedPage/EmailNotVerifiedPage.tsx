import { Link } from "@tanstack/react-router";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { PageTitle } from "@app/components/PageTitle";
import { Button, CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";

export const EmailNotVerifiedPage = () => {
  return (
    <AuthPageLayout variant="focused">
      <PageTitle title="邮箱未验证" />
      <link rel="icon" href="/infisical.ico" />
      <AuthPagePanel>
        <CardHeader className="mb-6 gap-2 text-center">
          <CardTitle>您的邮箱尚未验证</CardTitle>
          <CardDescription>
            请重试。如果问题持续存在，请联系 support@infisical.com。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="project" size="lg" isFullWidth>
            <Link to="/login">返回登录</Link>
          </Button>
        </CardContent>
      </AuthPagePanel>
    </AuthPageLayout>
  );
};

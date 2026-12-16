import { Button } from "@infisical/cipher/ui/button";
import { Link } from "@tanstack/react-router";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";

export const EmailNotVerifiedPage = () => (
  <AuthPage
    variant="focused"
    pageTitle="Email Not Verified"
    title="您的邮箱尚未验证"
    description="请重试。如果问题持续存在，请联系 support@infisical.com。"
  >
    <Button asChild variant="accent" size="lg" className="w-full">
      <Link to={v4Path("/login")}>返回登录</Link>
    </Button>
  </AuthPage>
);

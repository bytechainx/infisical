import { Button } from "@infisical/cipher/ui/button";
import { Link } from "@tanstack/react-router";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";

export const ProviderErrorPage = () => (
  <AuthPage
    variant="focused"
    pageTitle="Login Failed"
    title="无法为您登录"
    description="您的登录提供商未完成登录流程。请返回重试。"
  >
    <Button asChild variant="accent" size="lg" className="w-full">
      <Link to={v4Path("/login")}>返回登录</Link>
    </Button>
  </AuthPage>
);

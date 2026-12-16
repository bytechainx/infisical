import { Button } from "@infisical/cipher/ui/button";
import { Link, useSearch } from "@tanstack/react-router";

import { v4Path } from "../../links";
import { AuthPage } from "../components/AuthPage";

export const RequestNewInvitePage = () => {
  const { reason } = useSearch({ from: "/v4/_v4-auth/requestnewinvite" });
  const isAlreadyMember = reason === "already_member";
  return (
    <AuthPage
      variant="focused"
      pageTitle={isAlreadyMember ? "Already a Member" : "Request a New Invite"}
      title={isAlreadyMember ? "邀请已被接受" : "您的邀请已过期"}
      description={
        isAlreadyMember
          ? "您已是此组织的成员。"
          : "请联系您的管理员向您发送新的邀请。"
      }
    >
      <Button asChild variant="accent" size="lg" className="w-full">
        <Link to={v4Path("/login")}>前往登录</Link>
      </Button>
    </AuthPage>
  );
};

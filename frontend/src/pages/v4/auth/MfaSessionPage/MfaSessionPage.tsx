import { useEffect } from "react";
import { Loader } from "@infisical/cipher/ui/loader";
import { Toaster, toast } from "@infisical/cipher/ui/sonner";
import { useParams } from "@tanstack/react-router";

import { stashMfaLockoutError } from "@app/helpers/mfaSession";
import { MfaSessionStatus, useMfaSessionStatus } from "@app/hooks/api/mfaSession";

import { AuthPage } from "../components/AuthPage";
import { MFA_CHALLENGE_PROMPTS, MfaSessionChallenge } from "../components/MfaSessionChallenge";

const notifyAndClose = () => {
  toast.success("MFA 验证成功！正在关闭窗口...");
  setTimeout(() => window.close(), 1000);
};

const Page = ({
  title,
  description,
  children
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) => (
  <>
    <AuthPage
      variant="focused"
      pageTitle="Two-Factor Authentication"
      title={title}
      description={description}
    >
      {children}
    </AuthPage>
    <Toaster />
  </>
);

export const MfaSessionPage = () => {
  const { mfaSessionId } = useParams({ from: "/v4/mfa-session/$mfaSessionId" });
  const { data: sessionStatus, isError } = useMfaSessionStatus(mfaSessionId);

  useEffect(() => {
    if (sessionStatus?.status === MfaSessionStatus.ACTIVE) notifyAndClose();
  }, [sessionStatus?.status]);

  if (isError) {
    return (
      <Page
        title="会话已过期"
        description="此 MFA 会话已过期或无效。请重试您的操作。"
      />
    );
  }

  if (!sessionStatus) return <Loader size="page" label="正在加载验证" className="flex-1" />;

  if (sessionStatus.status === MfaSessionStatus.ACTIVE) {
    return <Page title="验证完成" description="此窗口将自动关闭。" />;
  }

  return (
    <Page
      title="双因素认证"
      description={MFA_CHALLENGE_PROMPTS[sessionStatus.mfaMethod]}
    >
      <MfaSessionChallenge
        mfaSessionId={mfaSessionId}
        mfaMethod={sessionStatus.mfaMethod}
        onVerified={notifyAndClose}
        onLockout={(message) => {
          stashMfaLockoutError(mfaSessionId, message);
          window.close();
        }}
      />
    </Page>
  );
};

import { ReactNode, useEffect } from "react";
import { useParams } from "@tanstack/react-router";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import {
  MFA_CHALLENGE_PROMPTS,
  MfaSessionChallenge
} from "@app/components/mfa/MfaSessionChallenge";
import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { CardContent, VerificationCodeHeader } from "@app/components/v3";
import { stashMfaLockoutError } from "@app/helpers/mfaSession";
import { MfaSessionStatus, useMfaSessionStatus } from "@app/hooks/api/mfaSession";

const MfaAuthPage = ({ children }: { children: ReactNode }) => (
  <AuthPageLayout variant="focused" showFooter={false}>
    <PageTitle title="双因素认证" />
    <AuthPagePanel>{children}</AuthPagePanel>
  </AuthPageLayout>
);

const notifyAndClose = () => {
  createNotification({
    text: "MFA 验证成功！正在关闭窗口...",
    type: "success"
  });

  setTimeout(() => {
    window.close();
  }, 1000);
};

export const MfaSessionPage = () => {
  const { mfaSessionId } = useParams({ strict: false }) as { mfaSessionId: string };

  const { data: sessionStatus, isError: isStatusError } = useMfaSessionStatus(mfaSessionId);

  useEffect(() => {
    if (sessionStatus?.status === MfaSessionStatus.ACTIVE) {
      notifyAndClose();
    }
  }, [sessionStatus?.status]);

  if (isStatusError) {
    return (
      <MfaAuthPage>
        <VerificationCodeHeader
          title={<span className="text-danger">会话已过期</span>}
          description="此 MFA 会话已过期或无效。请重试您的操作。"
        />
      </MfaAuthPage>
    );
  }

  if (!sessionStatus) {
    return (
      <MfaAuthPage>
        <VerificationCodeHeader title="正在加载验证…" />
      </MfaAuthPage>
    );
  }

  if (sessionStatus.status === MfaSessionStatus.ACTIVE) {
    return (
      <MfaAuthPage>
        <VerificationCodeHeader
          title="验证完成"
          description="此窗口将自动关闭…"
        />
      </MfaAuthPage>
    );
  }

  return (
    <MfaAuthPage>
      <VerificationCodeHeader
        title="双因素认证"
        description={MFA_CHALLENGE_PROMPTS[sessionStatus.mfaMethod]}
      />

      <CardContent className="flex flex-col gap-5">
        <MfaSessionChallenge
          mfaSessionId={mfaSessionId}
          mfaMethod={sessionStatus.mfaMethod}
          onVerified={notifyAndClose}
          onLockout={(message) => {
            stashMfaLockoutError(mfaSessionId, message);
            window.close();
          }}
        />
      </CardContent>
    </MfaAuthPage>
  );
};

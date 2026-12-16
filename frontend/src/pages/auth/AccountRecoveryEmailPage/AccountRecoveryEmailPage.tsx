import { FormEvent, useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { Link } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { EmailServiceSetupModal } from "@app/components/auth/EmailServiceSetupModal";
import { PageTitle } from "@app/components/PageTitle";
import { Button, CardContent, CardHeader, CardTitle, Input } from "@app/components/v3";
import { envConfig } from "@app/config/env";
import { usePopUp } from "@app/hooks";
import { useSendAccountRecoveryEmail } from "@app/hooks/api";
import { useFetchServerStatus } from "@app/hooks/api/serverDetails";

export const AccountRecoveryEmailPage = () => {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState(1);
  const { data: serverDetails } = useFetchServerStatus();
  const { handlePopUpToggle, popUp, handlePopUpOpen } = usePopUp(["setUpEmail"] as const);

  const { mutateAsync } = useSendAccountRecoveryEmail();
  const [captchaToken, setCaptchaToken] = useState("");
  const captchaRef = useRef<HCaptcha>(null);

  const requiresCaptcha = Boolean(envConfig.CAPTCHA_SITE_KEY);

  const sendRecoveryEmail = async () => {
    if (email) {
      try {
        await mutateAsync({ email, captchaToken: requiresCaptcha ? captchaToken : undefined });
        setStep(2);
      } catch {
        setLoading(false);
      } finally {
        if (requiresCaptcha) {
          captchaRef.current?.resetCaptcha();
          setCaptchaToken("");
        }
      }
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    if (serverDetails?.emailConfigured) {
      sendRecoveryEmail();
    } else {
      handlePopUpOpen("setUpEmail");
      setLoading(false);
    }
  };

  return (
    <AuthPageLayout variant="focused">
      <PageTitle title="账户恢复" />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <meta property="og:title" content="Account Recovery in Infisical" />
      <meta
        name="og:description"
        content="Infisical a simple end-to-end encrypted platform that enables teams to sync and manage their .env files."
      />
      <div className="flex flex-col items-center">
        {step === 1 && (
          <form onSubmit={onSubmit} className="w-full">
            <AuthPagePanel>
              <CardHeader className="mb-6 gap-2">
                <CardTitle className="font-alliance text-2xl font-normal">
                  恢复您的账户
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm text-label">
                  输入您的邮箱以接收恢复说明。
                </p>
                <Input
                  variant="outlined"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="输入您的邮箱..."
                  required
                  autoComplete="username"
                  className="h-10"
                />
                {envConfig.CAPTCHA_SITE_KEY && (
                  <div className="flex justify-center [&>div]:!w-full">
                    <HCaptcha
                      theme="dark"
                      sitekey={envConfig.CAPTCHA_SITE_KEY}
                      onVerify={(token) => setCaptchaToken(token)}
                      onExpire={() => setCaptchaToken("")}
                      ref={captchaRef}
                    />
                  </div>
                )}
                <Button
                  type="submit"
                  variant="project"
                  size="lg"
                  isFullWidth
                  isPending={loading}
                  isDisabled={requiresCaptcha && !captchaToken}
                >
                  继续
                </Button>
                <Link
                  to="/login"
                  className="self-center text-sm text-foreground/95 underline decoration-project/60 underline-offset-2 transition-colors duration-200 hover:decoration-project"
                >
                  返回登录
                </Link>
              </CardContent>
            </AuthPagePanel>
          </form>
        )}
        {step === 2 && (
          <AuthPagePanel className="text-center">
            <CardHeader className="mb-6 items-center gap-2 text-center">
              <div
                aria-hidden="true"
                className="mb-4 flex size-12 items-center justify-center justify-self-center rounded-lg bg-card text-foreground/80"
              >
                <MailCheck className="size-5" strokeWidth={1.75} />
              </div>
              <CardTitle className="justify-center text-center font-alliance text-2xl font-normal">
                请检查您的收件箱
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              <p className="text-sm text-label">
                如果存在对应账户{" "}
                <span className="font-medium text-foreground">{email}</span>，您很快就会收到恢复说明。
              </p>
              <Link
                to="/login"
                className="self-center text-sm text-foreground/95 underline decoration-project/60 underline-offset-2 transition-colors duration-200 hover:decoration-project"
              >
                返回登录
              </Link>
            </CardContent>
          </AuthPagePanel>
        )}
      </div>
      <EmailServiceSetupModal
        isOpen={popUp.setUpEmail?.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("setUpEmail", isOpen)}
      />
    </AuthPageLayout>
  );
};

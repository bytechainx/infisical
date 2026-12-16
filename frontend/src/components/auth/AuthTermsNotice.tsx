const linkClassName =
  "underline underline-offset-2 transition-colors duration-200 hover:text-foreground hover:decoration-project/45";

interface AuthTermsNoticeProps {
  showCaptchaNotice?: boolean;
}

export const AuthTermsNotice = ({ showCaptchaNotice = false }: AuthTermsNoticeProps) => (
  <div className="flex flex-col gap-1 text-xs text-pretty text-label">
    <p>
      注册即表示您同意我们的{" "}
      <a
        href="https://infisical.com/terms/cloud"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        服务条款
      </a>{" "}
      和{" "}
      <a
        href="https://infisical.com/privacy"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        隐私政策
      </a>
      .
    </p>
    {showCaptchaNotice && (
      <p>
        本站点受 hCaptcha 保护，适用其{" "}
        <a
          href="https://www.hcaptcha.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          隐私政策
        </a>{" "}
        和{" "}
        <a
          href="https://www.hcaptcha.com/terms"
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          服务条款
        </a>{" "}
        生效。
      </p>
    )}
  </div>
);

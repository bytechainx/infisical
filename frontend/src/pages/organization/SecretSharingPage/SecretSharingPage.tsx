import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { ProjectType } from "@app/hooks/api/projects/types";

import { ShareSecretSection } from "./ShareSecretSection";

export const SecretSharingPage = () => {
  return (
    <>
      <PageTitle title="密钥共享" />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <meta property="og:title" content="Secret Sharing" />
      <meta
        name="og:description"
        content="Share sensitive information through secure, expiring links."
      />
      <div>
        <div className="mx-auto flex w-full max-w-8xl flex-col bg-page text-foreground-inverse">
          <PageHeader
            scope={ProjectType.SecretManager}
            title="密钥共享"
            description="通过安全且带有效期的链接发送和请求敏感信息。"
          />
          <ShareSecretSection />
        </div>
      </div>
    </>
  );
};

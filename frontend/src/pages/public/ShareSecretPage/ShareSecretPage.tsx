import { LockKeyhole } from "lucide-react";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { PageTitle } from "@app/components/PageTitle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";

import { ShareSecretForm } from "./components";

export const ShareSecretPage = () => {
  return (
    <>
      <PageTitle title="安全共享密钥" />
      <link rel="icon" href="/infisical.ico" />
      <meta property="og:image" content="/images/message.png" />
      <meta property="og:title" content="Securely Share Secrets" />
      <meta
        name="og:description"
        content="Create an encrypted, expiring link for sensitive information."
      />
      <AuthPageLayout variant="focused" contentClassName="max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>
              <LockKeyhole className="size-4" />
              共享密钥
            </CardTitle>
            <CardDescription>
              创建按您设定条件过期的加密链接。密钥默认保持掩码隐藏。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-y-4">
            <ShareSecretForm isPublic />
          </CardContent>
        </Card>
      </AuthPageLayout>
    </>
  );
};

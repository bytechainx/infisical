import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Toaster, toast } from "@infisical/cipher/ui/sonner";
import { Link, useSearch } from "@tanstack/react-router";

import { copyText } from "../../clipboard";
import { orgHref } from "../../links";
import { canPreviewV4States } from "../../mode";
import { resolveV4Href } from "../../resolveV4Href";
import { AuthPage } from "../components/AuthPage";
import { clearCliToken, readCliToken } from "./cli-token";

const PREVIEW_TOKEN = "preview-cli-token-".repeat(12);

export const CliRedirectPage = () => {
  const { org_id: orgId, preview } = useSearch({ from: "/v4/cli-redirect" });
  const isPreview = Boolean(preview) && canPreviewV4States();
  const [cliToken, setCliToken] = useState(() => {
    if (isPreview) return preview === "token" ? PREVIEW_TOKEN : undefined;
    return readCliToken();
  });

  const handleCopy = async () => {
    if (!cliToken) return;
    if (!(await copyText(cliToken, "Failed to copy the token. Select it and copy it manually."))) {
      return;
    }
    toast.success("已复制令牌");
    if (!isPreview) clearCliToken();
    setCliToken(undefined);
  };

  if (cliToken) {
    return (
      <>
        <AuthPage
          variant="focused"
          pageTitle="CLI Login Successful"
          title="无法连接至 CLI"
          description="您已登录，但 Infisical 无法将登录令牌发送至 CLI。请复制该令牌并粘贴到终端中。"
        >
          <Stack gap={16}>
            <SecretInput
              aria-label="CLI 登录令牌"
              readOnly
              value={cliToken}
              onChange={() => undefined}
            />
            <Button variant="accent" size="lg" icon="copy" className="w-full" onClick={handleCopy}>
              复制令牌
            </Button>
          </Stack>
        </AuthPage>
        <Toaster />
      </>
    );
  }

  return (
    <>
      <AuthPage
        variant="focused"
        pageTitle="CLI Login Successful"
        title="返回您的终端"
        description="您已登录 Infisical CLI。"
      >
        {orgId && (
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link to={resolveV4Href(orgHref(orgId, "/projects"), "live") as never}>
              打开 Infisical 控制台
            </Link>
          </Button>
        )}
      </AuthPage>
      <Toaster />
    </>
  );
};

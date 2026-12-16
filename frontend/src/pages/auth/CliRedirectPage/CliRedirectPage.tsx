import { useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, KeyRoundIcon, TerminalIcon } from "lucide-react";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { copyToClipboardOrNotify } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
  CardContent,
  CardHeader,
  CardTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupButton
} from "@app/components/v3";
import { SecretInput } from "@app/components/v3/platform";
import { SessionStorageKeys } from "@app/const";
import { useTimedReset } from "@app/hooks";

const getTerminalCliToken = () => {
  const cliTerminalTokenInfo = sessionStorage.getItem(SessionStorageKeys.CLI_TERMINAL_TOKEN);
  if (!cliTerminalTokenInfo) return;

  const { expiry, data } = JSON.parse(cliTerminalTokenInfo);
  if (new Date() > new Date(expiry)) {
    sessionStorage.removeItem(SessionStorageKeys.CLI_TERMINAL_TOKEN);
    return;
  }

  // eslint-disable-next-line
  return data as string;
};

export const CliRedirectPage = () => {
  const [isUrlCopied, , setIsUrlCopied] = useTimedReset<boolean>({
    initialState: false
  });
  const [isTokenVisible, setIsTokenVisible] = useState(false);
  const cliToken = getTerminalCliToken();
  const { org_id: dashboardOrgId } = useSearch({ from: "/cli-redirect" });

  const copyUrlToClipboard = async () => {
    if (cliToken) {
      if (!(await copyToClipboardOrNotify(cliToken))) return;
      setIsUrlCopied(true);
      sessionStorage.removeItem(SessionStorageKeys.CLI_TERMINAL_TOKEN);
    }
  };

  return (
    <AuthPageLayout variant="focused">
      <PageTitle title="CLI 登录成功" />
      <link rel="icon" href="/infisical.ico" />
      {cliToken ? (
        <AuthPagePanel className="text-center">
          <CardHeader className="mb-6 items-center gap-2 text-center">
            <div
              aria-hidden="true"
              className="mb-4 flex size-12 items-center justify-center justify-self-center rounded-lg bg-card text-foreground/80"
            >
              <KeyRoundIcon className="size-5" strokeWidth={1.75} />
            </div>
            <CardTitle className="justify-center text-center font-alliance text-2xl font-normal">
              无法连接至 CLI
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-label">
              您已成功登录，但 Infisical 无法自动将登录令牌推送至 CLI。请复制下方令牌并手动提供给您的 CLI。
            </p>
            <InputGroup>
              <SecretInput
                aria-label="CLI 登录令牌"
                readOnly
                variant="plain"
                value={cliToken as string}
                isVisible={isTokenVisible}
                data-slot="input-group-control"
                containerClassName="px-2.5 py-2 font-mono text-left"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  aria-label={isTokenVisible ? "隐藏令牌" : "显示令牌"}
                  onClick={() => setIsTokenVisible((current) => !current)}
                >
                  {isTokenVisible ? <EyeOffIcon /> : <EyeIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <Button variant="project" size="lg" isFullWidth onClick={copyUrlToClipboard}>
              {isUrlCopied ? <CheckIcon /> : <CopyIcon />}
              复制到剪贴板
            </Button>
          </CardContent>
        </AuthPagePanel>
      ) : (
        <AuthPagePanel className="text-center">
          <CardHeader className="mb-6 items-center gap-2 text-center">
            <div
              aria-hidden="true"
              className="mb-4 flex size-12 items-center justify-center justify-self-center rounded-lg bg-card text-foreground/80"
            >
              <TerminalIcon className="size-5" strokeWidth={1.75} />
            </div>
            <CardTitle className="justify-center text-center font-alliance text-2xl font-normal">
              返回您的终端
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-label">
              您已成功登录 Infisical CLI
            </p>
            {dashboardOrgId && (
              <Button asChild variant="outline" className="self-center">
                <Link to="/organizations/$orgId/projects" params={{ orgId: dashboardOrgId }}>
                  打开 Infisical 控制台
                </Link>
              </Button>
            )}
          </CardContent>
        </AuthPagePanel>
      )}
    </AuthPageLayout>
  );
};

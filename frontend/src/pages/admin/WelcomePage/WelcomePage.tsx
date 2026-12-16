import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Building2, KeyRound, ServerCog } from "lucide-react";

import { AuthPageLayout } from "@app/components/auth/AuthPageLayout";
import { AuthPagePanel } from "@app/components/auth/AuthPagePanel";
import { PageTitle } from "@app/components/PageTitle";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@app/components/v3";

type Props = {
  organizationId: string;
};

export const WelcomePage = ({ organizationId }: Props) => {
  const navigate = useNavigate();

  return (
    <AuthPageLayout variant="focused" contentClassName="max-w-xl">
      <PageTitle title="实例就绪" />
      <link rel="icon" href="/infisical.ico" />
      <AuthPagePanel>
        <CardHeader className="gap-0">
          <div className="relative mb-8 flex size-10 items-center justify-center bg-project text-black">
            <KeyRound className="size-5" />
            <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 size-2 bg-project" />
          </div>
          <CardTitle className="font-alliance text-3xl leading-tight font-normal">
            您的实例已就绪。
          </CardTitle>
          <CardDescription className="mt-2 max-w-lg font-sans text-base leading-relaxed">
            选择您下一步想要前往的位置：
          </CardDescription>
        </CardHeader>

        <CardContent className="mt-8 space-y-8">
          <div className="grid gap-3">
            <button
              type="button"
              className="group grid min-h-18 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center rounded-md border border-project/30 bg-project/25 p-4 text-left text-foreground transition-all select-none hover:border-project/35 hover:bg-project/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-0 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50"
              onClick={() =>
                navigate({
                  to: "/organizations/$orgId/projects",
                  params: { orgId: organizationId }
                })
              }
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex items-start gap-2">
                  <Building2 className="size-5 text-foreground" />
                  <span className="font-sans text-base font-medium text-foreground">
                    前往仪表板
                  </span>
                </span>
                <span className="block text-sm leading-relaxed text-foreground/70">
                  创建项目、管理密钥并邀请您的团队。
                </span>
              </span>
              <ArrowRight className="size-4 text-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </button>

            <button
              type="button"
              className="group grid min-h-18 grid-cols-[minmax(0,1fr)_auto] items-center rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-foreground/20 hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
              onClick={() => navigate({ to: "/admin" })}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex items-start gap-2">
                  <ServerCog className="size-5 text-foreground" />
                  <span className="font-sans text-base font-medium text-foreground">
                    访问服务器控制台
                  </span>
                </span>
                <span className="block text-sm leading-relaxed text-label">
                  对实例配置进行精细调整。
                </span>
              </span>
              <ArrowRight className="size-4 text-label transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </button>
          </div>

          <p className="border-t border-border pt-6 text-xs leading-relaxed text-label">
            您可以随时从应用导航栏访问服务器控制台。
          </p>
        </CardContent>
      </AuthPagePanel>
    </AuthPageLayout>
  );
};

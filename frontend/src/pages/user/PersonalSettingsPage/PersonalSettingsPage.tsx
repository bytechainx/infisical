import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import { WishForm } from "@app/components/features/WishForm";
import { PageTitle } from "@app/components/PageTitle";

import { PersonalTabGroup } from "./components/PersonalTabGroup";

export const PersonalSettingsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate({ from: "/personal-settings/" });
  const { selectedTab } = useSearch({
    from: "/_authenticate/personal-settings/_layout/"
  });

  return (
    <div className="mx-auto w-full max-w-5xl p-4 lg:p-8">
      <PageTitle title={t("settings.personal.title")} />
      <link rel="icon" href="/infisical.ico" />
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 rounded-sm text-sm text-muted transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeftIcon className="size-4" />
        返回组织
      </Link>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid gap-1">
          <h1 className="font-alliance text-2xl font-normal text-foreground">个人设置</h1>
          <p className="text-sm text-muted">
            管理您的个人资料、身份验证和活动会话。
          </p>
        </div>
        {!window.location.origin.includes("https://app.infisical.com") &&
          !window.location.origin.includes("https://gamma.infisical.com") && <WishForm />}
      </header>
      <PersonalTabGroup
        selectedTab={selectedTab}
        onTabChange={(nextTab) =>
          navigate({
            search: (previous) => ({ ...previous, selectedTab: nextTab })
          })
        }
      />
    </div>
  );
};

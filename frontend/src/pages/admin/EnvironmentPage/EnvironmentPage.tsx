import { useTranslation } from "react-i18next";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";

import { EnvironmentPageForm } from "./components";

export const EnvironmentPage = () => {
  const { t } = useTranslation();

  return (
    <div className="text-foreground">
      <PageTitle title={t("page-titles.environment-variables")} />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="环境变量"
            description="管理您的 Infisical 实例的环境变量。"
          />
          <EnvironmentPageForm />
        </div>
      </div>
    </div>
  );
};

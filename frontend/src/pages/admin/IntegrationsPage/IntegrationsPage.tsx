import { useTranslation } from "react-i18next";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";

import { IntegrationsPageForm } from "./components";

export const IntegrationsPage = () => {
  const { t } = useTranslation();

  return (
    <div className="h-full text-foreground">
      <PageTitle title={t("page-titles.integrations")} />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="集成"
            description="管理您的 Infisical 实例的集成。"
          />
          <IntegrationsPageForm />
        </div>
      </div>
    </div>
  );
};

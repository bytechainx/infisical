import { useTranslation } from "react-i18next";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";
import { useGetServerConfig } from "@app/hooks/api/admin";

import { GeneralPageForm, UsageReportSection } from "./components";

export const GeneralPage = () => {
  const { t } = useTranslation();
  const { data: serverConfig } = useGetServerConfig();

  return (
    <div className="h-full text-foreground">
      <PageTitle title={t("page-titles.server-settings")} />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="常规"
            description="管理您的 Infisical 实例的常规设置。"
          />
          <div className="space-y-6">
            <GeneralPageForm />
            {serverConfig?.isOfflineUsageReportsEnabled && <UsageReportSection />}
          </div>
        </div>
      </div>
    </div>
  );
};

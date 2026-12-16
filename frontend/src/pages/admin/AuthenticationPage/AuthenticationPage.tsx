import { useTranslation } from "react-i18next";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";

import { AuthenticationPageForm } from "./components";

export const AuthenticationPage = () => {
  const { t } = useTranslation();

  return (
    <div className="h-full text-foreground">
      <PageTitle title={t("page-titles.authentication")} />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="认证"
            description="管理您的 Infisical 实例的身份验证设置。"
          />
          <AuthenticationPageForm />
        </div>
      </div>
    </div>
  );
};

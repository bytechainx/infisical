import { useTranslation } from "react-i18next";

import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3";

import { EncryptionKeyRotationSection, EncryptionPageForm } from "./components";

export const EncryptionPage = () => {
  const { t } = useTranslation();

  return (
    <div className="h-full text-foreground">
      <PageTitle title={t("page-titles.encryption")} />
      <div className="mx-auto flex flex-col justify-between">
        <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
          <PageHeader
            scope="instance"
            title="加密"
            description="管理您的 Infisical 实例的加密设置。"
          />
          <div>
            <EncryptionPageForm />
            <EncryptionKeyRotationSection />
          </div>
        </div>
      </div>
    </div>
  );
};

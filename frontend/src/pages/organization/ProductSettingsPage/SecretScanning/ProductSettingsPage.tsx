import { PageTitle } from "@app/components/PageTitle";
import { PageHeader } from "@app/components/v3/platform";
import { ProjectType } from "@app/hooks/api/projects/types";

import { LegacyProjectsSection } from "./LegacyProjectsSection";

export const ProductSettingsPage = () => (
  <>
    <PageTitle title="产品设置" />
    <div className="mx-auto w-full max-w-8xl bg-page text-foreground-inverse">
      <PageHeader
        scope={ProjectType.SecretScanning}
        title="产品设置"
        description="查看您组织中的密钥扫描项目。"
      />
      <div className="flex flex-col gap-4 pb-8">
        <LegacyProjectsSection />
      </div>
    </div>
  </>
);
